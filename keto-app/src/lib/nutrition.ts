import { INGREDIENT_LIST } from '../data/ingredients';
import type { Allergen, Animal, Ingredient, Nutrition, Recipe, Slot } from '../types';

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(INGREDIENT_LIST.map((i) => [i.id, i]));

export const ZERO: Nutrition = { kcal: 0, carbs: 0, protein: 0, fat: 0 };
export const add = (a: Nutrition, b: Nutrition): Nutrition => ({
  kcal: a.kcal + b.kcal, carbs: a.carbs + b.carbs, protein: a.protein + b.protein, fat: a.fat + b.fat,
});
export const scale = (n: Nutrition, f: number): Nutrition => ({
  kcal: n.kcal * f, carbs: n.carbs * f, protein: n.protein * f, fat: n.fat * f,
});
export const sum = (list: Nutrition[]): Nutrition => list.reduce(add, ZERO);

export const ingredientNutrition = (id: string, grams: number): Nutrition => scale(INGREDIENTS[id], grams / 100);

const cache = new WeakMap<Recipe, Nutrition>();
/** Nährwerte einer Standardportion, immer aus den Zutaten berechnet. */
export function recipeNutrition(recipe: Recipe): Nutrition {
  let n = cache.get(recipe);
  if (!n) {
    n = sum(recipe.items.map((i) => ingredientNutrition(i.id, i.g)));
    cache.set(recipe, n);
  }
  return n;
}

export const recipeCost = (r: Recipe) => r.items.reduce((s, i) => s + (INGREDIENTS[i.id].price * i.g) / 100, 0);
export const recipeAnimals = (r: Recipe): Animal[] =>
  [...new Set(r.items.map((i) => INGREDIENTS[i.id].animal).filter((a): a is Animal => !!a))];
export const recipeAllergens = (r: Recipe): Allergen[] => [...new Set(r.items.flatMap((i) => INGREDIENTS[i.id].allergens ?? []))];
export const isVegetarian = (r: Recipe) => recipeAnimals(r).length === 0;
export const hasEstimate = (r: Recipe) => r.items.some((i) => INGREDIENTS[i.id].est && i.id !== 'erythritol');

export const SLOT_LABEL: Record<Slot, string> = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snack' };
export const ALLERGEN_LABEL: Record<Allergen, string> = {
  ei: 'Ei', milch: 'Milch / Laktose', fisch: 'Fisch', krebstiere: 'Krebstiere', nuss: 'Schalenfrüchte (Nüsse)', erdnuss: 'Erdnuss',
  soja: 'Soja', sesam: 'Sesam', sellerie: 'Sellerie', senf: 'Senf',
};

/** Menge lesbar: Stückware mit Grammangabe. */
export function pieceText(id: string, g: number, roundUp = false): string | null {
  const p = INGREDIENTS[id].piece;
  if (!p) return null;
  const n = roundUp ? Math.ceil(g / p.g - 0.05) : Math.round((g / p.g) * 2) / 2;
  if (n <= 0) return null;
  return `${n.toLocaleString('de-DE')} ${n <= 1 ? p.one : p.many}`;
}
