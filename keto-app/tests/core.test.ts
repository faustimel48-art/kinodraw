import { describe, expect, it } from 'vitest';
import { RECIPES } from '../src/data/recipes';
import { defaultState } from '../src/lib/defaults';
import { addDays, mondayOf, parseNum, weekDays } from '../src/lib/format';
import { generateRecipe } from '../src/lib/generator';
import { checkHealth, getGoals } from '../src/lib/health';
import { INGREDIENTS, recipeAllergens, recipeAnimals, recipeNutrition } from '../src/lib/nutrition';
import { isAllowed, planDay } from '../src/lib/planner';
import { shoppingList } from '../src/lib/shopping';
import type { AppState, Slot } from '../src/types';

const byId = new Map(RECIPES.map((r) => [r.id, r]));
const MON = '2026-12-21';

function planWeek(s: AppState) {
  for (const d of weekDays(MON)) s.plans[d] = planDay(d, { profile: s.profile, custom: [], plans: s.plans });
  return s;
}
const dayTotals = (s: AppState, d: string) => s.plans[d].reduce((a, m) => {
  const n = recipeNutrition(byId.get(m.recipeId)!);
  return { kcal: a.kcal + n.kcal * m.factor, carbs: a.carbs + n.carbs * m.factor };
}, { kcal: 0, carbs: 0 });

describe('Rezeptdatenbank', () => {
  it('hat mindestens 50 eindeutige, vollständige Rezepte', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    expect(new Set(RECIPES.map((r) => r.name)).size).toBe(RECIPES.length);
    for (const r of RECIPES) {
      expect(r.slots.length && r.slots.every(Boolean), r.id).toBeTruthy();
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.items.every((i) => INGREDIENTS[i.id] && i.g > 0), r.id).toBe(true);
    }
  });
  it('ist konsequent ketogen', () => {
    for (const r of RECIPES) {
      const n = recipeNutrition(r);
      expect(n.carbs, `${r.name} KH`).toBeLessThanOrEqual(13);
      expect((n.carbs * 4) / n.kcal, `${r.name} KH-Anteil`).toBeLessThanOrEqual(0.16);
      expect((n.fat * 9) / n.kcal, `${r.name} Fettanteil`).toBeGreaterThanOrEqual(0.4);
    }
  });
  it('bietet für jeden Filter Auswahl', () => {
    const k = RECIPES.map((r) => recipeNutrition(r).kcal);
    expect(k.filter((x) => x < 300).length).toBeGreaterThanOrEqual(6);
    expect(k.filter((x) => x < 400).length).toBeGreaterThanOrEqual(12);
  });
});

describe('Planung', () => {
  it('trifft Kalorienziel und Kohlenhydratlimit', () => {
    for (const goal of [1500, 1800, 2400]) {
      const s = defaultState(); s.profile.kcalGoal = goal;
      planWeek(s);
      for (const d of weekDays(MON)) {
        const t = dayTotals(s, d);
        expect(Math.abs(t.kcal - goal) / goal).toBeLessThan(0.12);
        expect(t.carbs).toBeLessThanOrEqual(s.profile.carbLimit + 3);
      }
    }
  });
  it('wiederholt in einer Woche kaum Gerichte', () => {
    const s = planWeek(defaultState());
    const mains = weekDays(MON).flatMap((d) => s.plans[d]).filter((m) => m.slot !== 'snack').map((m) => m.recipeId);
    expect(new Set(mains).size).toBeGreaterThanOrEqual(mains.length - 3);
  });
  it('beachtet Allergien, Ernährungsform, Abneigungen und Zeit', () => {
    const s = defaultState();
    Object.assign(s.profile, { diet: 'pescetarisch', allergies: ['nuss', 'krebstiere'], dislikes: ['avocado'], maxMinutes: 25 });
    planWeek(s);
    for (const m of weekDays(MON).flatMap((d) => s.plans[d])) {
      const r = byId.get(m.recipeId)!;
      expect(recipeAllergens(r)).not.toContain('nuss');
      expect(recipeAnimals(r).every((a) => a === 'fisch')).toBe(true);
      expect(r.items.some((i) => i.id === 'avocado')).toBe(false);
      expect(r.minutes).toBeLessThanOrEqual(25);
    }
  });
  it('lässt gegessene Mahlzeiten beim Neuplanen stehen', () => {
    const s = planWeek(defaultState());
    const keep = [s.plans[MON][1]];
    const next = planDay(MON, { profile: s.profile, custom: [], plans: s.plans, keep });
    expect(next).toContainEqual(keep[0]);
    expect(next.length).toBe(s.plans[MON].length);
  });
});

describe('Einkaufsliste', () => {
  const s = defaultState();
  s.plans[MON] = [
    { id: 'a', slot: 'lunch', recipeId: 'lachs-brokkoli', factor: 1 },
    { id: 'b', slot: 'dinner', recipeId: 'kokos-curry-haehnchen', factor: 1.5 },
  ];
  const get = (id: string) => shoppingList(s, MON, byId).lines.find((l) => l.id === id);
  it('addiert gleiche Zutaten über Rezepte', () => expect(get('broccoli')!.grams).toBe(200 + 180));
  it('öffnet Abgehaktes wieder, wenn mehr gebraucht wird', () => {
    s.shop[MON] = { checked: { broccoli: 200 }, removed: [], custom: [] };
    expect(get('broccoli')).toMatchObject({ checked: false, extra: 'noch 180 g' });
  });
  it('folgt dem Plan, wenn ein Rezept entfernt wird', () => {
    s.plans[MON].pop();
    expect(get('thigh')).toBeUndefined();
    expect(get('broccoli')).toMatchObject({ grams: 200, checked: true });
  });
});

describe('Gesundheit', () => {
  it('blockiert sehr niedrige Ziele ohne ärztliche Vorgabe', () => {
    const { profile } = defaultState();
    expect(profile.kcalGoal).toBeNull();
    profile.kcalGoal = 900;
    expect(checkHealth(profile).some((w) => w.level === 'block')).toBe(true);
    profile.medical = { ...profile.medical, active: true, kcal: 900, doctor: 'Praxis' };
    expect(checkHealth(profile).some((w) => w.level === 'block')).toBe(false);
    expect(checkHealth(profile).some((w) => w.level === 'danger')).toBe(true);
    expect(getGoals(profile).kcal).toBe(900);
  });
});

describe('Generator & Helfer', () => {
  it('erzeugt profilkonforme Rezepte', () => {
    const { profile } = defaultState();
    Object.assign(profile, { diet: 'vegetarisch', allergies: ['nuss'] });
    for (const slot of ['breakfast', 'lunch', 'dinner', 'snack'] as Slot[]) for (let i = 0; i < 30; i++) {
      const r = generateRecipe(slot, profile)!;
      expect(r && isAllowed(r, profile) && r.slots.includes(slot)).toBe(true);
    }
  });
  it('rechnet Daten und Zahlen korrekt', () => {
    expect(mondayOf('2026-12-27')).toBe(MON);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(parseNum('72,5')).toBe(72.5);
    expect(parseNum('-3')).toBeNull();
  });
});
