import { RECIPES } from '../data/recipes';
import type { PlannedMeal, Profile, Recipe, Slot } from '../types';
import { addDays, uid } from './format';
import { getGoals, REFERENCE_KCAL } from './health';
import { recipeAllergens, recipeAnimals, recipeCost, recipeNutrition } from './nutrition';

export const SLOTS_BY_COUNT: Record<Profile['mealsPerDay'], [Slot, number][]> = {
  2: [['lunch', 0.5], ['dinner', 0.5]],
  3: [['breakfast', 0.28], ['lunch', 0.35], ['dinner', 0.37]],
  4: [['breakfast', 0.25], ['lunch', 0.31], ['dinner', 0.33], ['snack', 0.11]],
  5: [['breakfast', 0.23], ['lunch', 0.28], ['dinner', 0.29], ['snack', 0.1], ['snack', 0.1]],
};

const BLOCKED: Record<Profile['diet'], string[]> = {
  alles: [],
  vegetarisch: ['gefluegel', 'rind', 'schwein', 'lamm', 'fisch', 'krebs'],
  pescetarisch: ['gefluegel', 'rind', 'schwein', 'lamm'],
  'kein-schwein': ['schwein'],
  'kein-rind': ['rind'],
};

/** Harte Kriterien: Ernährungsform, Allergien, Abneigungen. */
export function isAllowed(r: Recipe, p: Profile): boolean {
  if (recipeAnimals(r).some((a) => BLOCKED[p.diet].includes(a))) return false;
  if (recipeAllergens(r).some((a) => p.allergies.includes(a))) return false;
  return !r.items.some((i) => p.dislikes.includes(i.id));
}
/** Zusätzlich die Zeitvorgabe. */
export const fitsProfile = (r: Recipe, p: Profile) => isAllowed(r, p) && (p.maxMinutes == null || r.minutes <= p.maxMinutes);

export const allRecipes = (custom: Recipe[]) => [...RECIPES, ...custom];
export const candidates = (p: Profile, custom: Recipe[], slot: Slot) =>
  allRecipes(custom).filter((r) => r.slots.includes(slot) && fitsProfile(r, p));

export const FACTORS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
export const factorFor = (r: Recipe, kcal: number) => {
  const want = kcal / recipeNutrition(r).kcal;
  return FACTORS.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
};

const mainOf = (r: Recipe) => recipeAnimals(r)[0] ?? 'veg';
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export interface PlanContext {
  profile: Profile;
  custom: Recipe[];
  plans: Record<string, PlannedMeal[]>;
  /** Bereits gegessene Mahlzeiten bleiben unverändert. */
  keep?: PlannedMeal[];
}

/** Zufallssuche über viele Kombinationen, bewertet nach Kalorien, Kohlenhydraten, Abwechslung und Budget. */
export function planDay(date: string, ctx: PlanContext): PlannedMeal[] {
  const { profile, custom, plans } = ctx;
  const goals = getGoals(profile);
  const kcalTarget = goals.kcal ?? REFERENCE_KCAL;
  const byId = new Map(allRecipes(custom).map((r) => [r.id, r]));
  const keep = [...(ctx.keep ?? [])];
  const kept: PlannedMeal[] = [];
  const open: { slot: Slot; share: number }[] = [];
  for (const [slot, share] of SLOTS_BY_COUNT[profile.mealsPerDay]) {
    const k = keep.findIndex((m) => m.slot === slot);
    if (k >= 0) kept.push(...keep.splice(k, 1));
    else open.push({ slot, share });
  }
  kept.push(...keep);

  // Tage seit letzter Verwendung (auch künftige Tage zählen für die Abwechslung)
  const near = new Map<string, number>();
  for (let d = -7; d <= 7; d++) {
    if (d === 0) continue;
    for (const m of plans[addDays(date, d)] ?? []) near.set(m.recipeId, Math.min(near.get(m.recipeId) ?? 99, Math.abs(d)));
  }
  const pools = open.map((o) => candidates(profile, custom, o.slot));
  const dayBudget = profile.weeklyBudget != null ? profile.weeklyBudget / 7 : null;

  let best: PlannedMeal[] = [];
  let bestScore = Infinity;
  const tries = open.length ? 500 : 1;
  for (let t = 0; t < tries; t++) {
    const meals: PlannedMeal[] = [...kept];
    open.forEach((o, i) => {
      if (!pools[i].length) return;
      const r = pick(pools[i]);
      meals.push({ id: '', slot: o.slot, recipeId: r.id, factor: factorFor(r, kcalTarget * o.share) });
    });
    let kcal = 0, carbs = 0, protein = 0, fat = 0, cost = 0, repeat = 0;
    const seen = new Set<string>(), mains = new Set<string>();
    for (const m of meals) {
      const r = byId.get(m.recipeId);
      if (!r) continue;
      const n = recipeNutrition(r);
      kcal += n.kcal * m.factor; carbs += n.carbs * m.factor; protein += n.protein * m.factor; fat += n.fat * m.factor;
      cost += recipeCost(r) * m.factor;
      if (seen.has(r.id)) repeat += 10;
      seen.add(r.id);
      if (m.slot !== 'snack' && m.slot !== 'breakfast') { if (mains.has(mainOf(r))) repeat += 1; mains.add(mainOf(r)); }
      const gap = near.get(r.id);
      if (gap) repeat += (8 - gap) * 0.7;
    }
    let score = (Math.abs(kcal - kcalTarget) / kcalTarget) * 25 + Math.max(0, carbs - goals.carbs) * 1.5 + repeat;
    if (goals.protein) score += (Math.abs(protein - goals.protein) / goals.protein) * 6;
    if (goals.fat) score += (Math.abs(fat - goals.fat) / goals.fat) * 4;
    if (dayBudget) score += (Math.max(0, cost - dayBudget) / dayBudget) * 15;
    if (score < bestScore) { bestScore = score; best = meals; }
  }
  return sortMeals(best.map((m) => (m.id ? m : { ...m, id: uid() })));
}

const ORDER: Record<Slot, number> = { breakfast: 0, lunch: 1, dinner: 2, snack: 3 };
export const sortMeals = (m: PlannedMeal[]) => [...m].sort((a, b) => ORDER[a.slot] - ORDER[b.slot]);

/** Vorschläge zum Austausch, die besten zuerst; Portionsgröße an die ersetzte Mahlzeit angepasst. */
export function suggestions(meal: PlannedMeal, day: PlannedMeal[], ctx: PlanContext): { recipe: Recipe; factor: number }[] {
  const all = allRecipes(ctx.custom);
  const cur = all.find((r) => r.id === meal.recipeId);
  const shares = SLOTS_BY_COUNT[ctx.profile.mealsPerDay];
  const share = shares.find(([s]) => s === meal.slot)?.[1] ?? 0.1;
  const target = cur ? recipeNutrition(cur).kcal * meal.factor : (getGoals(ctx.profile).kcal ?? REFERENCE_KCAL) * share;
  const used = new Set(day.map((m) => m.recipeId));
  return candidates(ctx.profile, ctx.custom, meal.slot)
    .filter((r) => !used.has(r.id))
    .map((recipe) => {
      const factor = factorFor(recipe, target);
      const n = recipeNutrition(recipe);
      return { recipe, factor, s: Math.abs(n.kcal * factor - target) / target + (n.carbs * factor) / 25 };
    })
    .sort((a, b) => a.s - b.s)
    .map(({ recipe, factor }) => ({ recipe, factor }));
}
