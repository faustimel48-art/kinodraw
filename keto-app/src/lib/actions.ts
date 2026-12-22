import type { AppState, LogEntry, PlannedMeal, Profile, Recipe, ShopWeek, Slot } from '../types';
import { toast } from '../components/Toast';
import { addDays, today, uid, weekDays } from './format';
import { recipeNutrition, scale } from './nutrition';
import { allRecipes, factorFor, fitsProfile, isAllowed, planDay, sortMeals, suggestions } from './planner';
import { getState, update } from './store';

export const recipeMap = (s: AppState) => new Map(allRecipes(s.customRecipes).map((r) => [r.id, r]));
export const isEaten = (s: AppState, date: string, m: PlannedMeal) => !!s.log[date]?.some((e) => e.mealId === m.id);
const ctx = (s: AppState) => ({ profile: s.profile, custom: s.customRecipes, plans: s.plans });

function replan(s: AppState, date: string) {
  const keep = (s.plans[date] ?? []).filter((m) => isEaten(s, date, m));
  s.plans[date] = planDay(date, { ...ctx(s), keep });
}

/** Plant alle noch nicht geplanten Tage ab heute. Bewusst geleerte Tage bleiben leer. */
export function ensureWeek(monday: string) {
  const s = getState();
  const missing = weekDays(monday).filter((d) => d >= today() && !s.plans[d]);
  if (missing.length) update((d) => missing.forEach((k) => replan(d, k)));
}
export function replanDay(date: string) { toast('Tag neu geplant', update((s) => replan(s, date))); }
export function replanWeek(monday: string) {
  toast('Woche neu geplant', update((s) => {
    const days = weekDays(monday).filter((d) => d >= today());
    for (const d of days) s.plans[d] = (s.plans[d] ?? []).filter((m) => isEaten(s, d, m));
    days.forEach((d) => replan(s, d));
  }));
}

export function swapMeal(date: string, mealId: string, recipe: Recipe, factor: number) {
  toast(`Ausgetauscht: ${recipe.name}`, update((s) => {
    if (recipe.generated && !s.customRecipes.some((r) => r.id === recipe.id)) s.customRecipes.push(recipe);
    const m = s.plans[date].find((x) => x.id === mealId);
    if (m) { m.recipeId = recipe.id; m.factor = factor; }
  }));
}
export function setMealFactor(date: string, mealId: string, factor: number) {
  update((s) => { const m = s.plans[date].find((x) => x.id === mealId); if (m) m.factor = factor; });
}
export function removeMeal(date: string, mealId: string) {
  toast('Mahlzeit entfernt', update((s) => { s.plans[date] = s.plans[date].filter((m) => m.id !== mealId); }));
}
export function addMeal(date: string, slot: Slot, recipe: Recipe, factor = 1) {
  toast('Zum Plan hinzugefügt', update((s) => {
    if (recipe.generated && !s.customRecipes.some((r) => r.id === recipe.id)) s.customRecipes.push(recipe);
    s.plans[date] = sortMeals([...(s.plans[date] ?? []), { id: uid(), slot, recipeId: recipe.id, factor }]);
  }));
}
/** Verschiebt eine Mahlzeit; steht am Ziel schon eine offene, tauschen beide den Platz. */
export function moveMeal(from: string, mealId: string, to: string, slot: Slot, targetId?: string) {
  const s0 = getState();
  const src = s0.plans[from]?.find((m) => m.id === mealId);
  if (!src || (from === to && src.slot === slot)) return;
  const other = (s0.plans[to] ?? []).find((m) => (targetId ? m.id === targetId : m.slot === slot) && m.id !== mealId && !isEaten(s0, to, m));
  toast(other ? 'Mahlzeiten getauscht' : 'Mahlzeit verschoben', update((s) => {
    s.plans[from] = s.plans[from].filter((m) => m.id !== mealId);
    s.plans[to] = (s.plans[to] ?? []).filter((m) => m.id !== other?.id);
    s.plans[to] = sortMeals([...s.plans[to], { ...src, slot }]);
    if (other) s.plans[from] = sortMeals([...s.plans[from], { ...other, slot: src.slot }]);
  }));
}

export function toggleEaten(date: string, m: PlannedMeal) {
  const s0 = getState();
  if (isEaten(s0, date, m)) {
    toast('Aus dem Tagebuch entfernt', update((s) => { s.log[date] = s.log[date].filter((e) => e.mealId !== m.id); }));
    return;
  }
  const r = recipeMap(s0).get(m.recipeId);
  if (!r) return;
  addLog(date, { ...scale(recipeNutrition(r), m.factor), slot: m.slot, name: r.name, recipeId: r.id, mealId: m.id });
}
export function addLog(date: string, e: Omit<LogEntry, 'id'>) {
  toast(`Erfasst: ${e.name}`, update((s) => { (s.log[date] ??= []).push({ ...e, id: uid() }); }));
}
export function removeLog(date: string, id: string) {
  toast('Eintrag gelöscht', update((s) => { s.log[date] = s.log[date].filter((e) => e.id !== id); }));
}

export function editShop(monday: string, fn: (w: ShopWeek, s: AppState) => void) {
  return update((s) => fn((s.shop[monday] ??= { checked: {}, removed: [], custom: [] }), s));
}

const PLAN_KEYS = ['mealsPerDay', 'kcalGoal', 'carbLimit', 'proteinGoal', 'fatGoal', 'weeklyBudget'] as const;
/** Speichert das Profil und passt den Plan ab heute an. */
export function saveProfile(p: Profile) {
  const old = getState().profile;
  const full = PLAN_KEYS.some((k) => old[k] !== p[k]) || JSON.stringify(old.medical) !== JSON.stringify(p.medical);
  let changed = 0;
  update((s) => {
    s.profile = p;
    if (p.weightKg && p.weightKg !== old.weightKg) s.weights[today()] = p.weightKg;
    const byId = recipeMap(s);
    for (const d of Object.keys(s.plans).filter((k) => k >= today()).sort()) {
      if (full) { if (s.plans[d].length) { replan(s, d); changed++; } continue; }
      for (const m of s.plans[d]) {
        const r = byId.get(m.recipeId);
        if (isEaten(s, d, m) || (r && fitsProfile(r, p))) continue;
        const pick = suggestions(m, s.plans[d], ctx(s)).filter((x) => !Object.keys(s.plans).some((k) => Math.abs(+new Date(k) - +new Date(d)) < 3 * 864e5 && s.plans[k].some((y) => y.recipeId === x.recipe.id)))[0]
          ?? suggestions(m, s.plans[d], ctx(s))[0];
        if (pick) { m.recipeId = pick.recipe.id; m.factor = pick.factor; } else s.plans[d] = s.plans[d].filter((x) => x.id !== m.id);
        changed++;
      }
    }
  });
  toast(!changed ? 'Profil gespeichert' : full ? 'Gespeichert. Dein Plan ab heute wurde neu erstellt.' : `Gespeichert. ${changed} ${changed === 1 ? 'Mahlzeit wurde' : 'Mahlzeiten wurden'} ersetzt.`);
}

export function deleteRecipe(id: string) {
  toast('Rezept gelöscht', update((s) => {
    s.customRecipes = s.customRecipes.filter((r) => r.id !== id);
    s.favorites = s.favorites.filter((f) => f !== id);
    for (const d of Object.keys(s.plans)) s.plans[d] = s.plans[d].filter((m) => m.recipeId !== id);
  }));
}
export { addDays, factorFor, isAllowed };
