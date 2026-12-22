import type { AppState, Recipe, ShopCategory, ShopWeek } from '../types';
import { weekDays } from './format';
import { INGREDIENTS, pieceText } from './nutrition';

export const CATEGORY_LABEL: Record<ShopCategory, string> = {
  veg: 'Gemüse, Obst & Kräuter', meat: 'Fleisch & Fisch', dairy: 'Milchprodukte', other: 'Weitere Lebensmittel',
};
export const CATEGORIES: ShopCategory[] = ['veg', 'meat', 'dairy', 'other'];

export interface ShopLine {
  id: string; name: string; cat: ShopCategory; grams: number; amount: string;
  /** Zusatz, wenn nach dem Abhaken mehr gebraucht wird. */
  extra: string | null;
  checked: boolean; pantry: boolean; custom: boolean; usedIn: string[]; cost: number;
}

export const EMPTY_SHOP: ShopWeek = { checked: {}, removed: [], custom: [] };

/** Küchentaugliche Rundung nach oben. */
export const roundShop = (g: number) => (g < 20 ? Math.ceil(g) : g < 100 ? Math.ceil(g / 5) * 5 : Math.ceil(g / 10) * 10);
export function amountText(id: string, g: number): string {
  const p = pieceText(id, g, true);
  const grams = `${roundShop(g).toLocaleString('de-DE')} g`;
  return p ? `${p} (${grams})` : grams;
}

/** Summiert den Bedarf aller geplanten Mahlzeiten einer Woche. Reine Ableitung aus dem Plan, daher immer aktuell. */
export function weekNeeds(plans: AppState['plans'], monday: string, byId: Map<string, Recipe>) {
  const needs = new Map<string, { g: number; usedIn: Set<string> }>();
  const seasoning = new Set<string>();
  for (const d of weekDays(monday)) {
    for (const m of plans[d] ?? []) {
      const r = byId.get(m.recipeId);
      if (!r) continue;
      r.seasoning.forEach((s) => seasoning.add(s));
      for (const i of r.items) {
        const e = needs.get(i.id) ?? { g: 0, usedIn: new Set<string>() };
        e.g += i.g * m.factor;
        e.usedIn.add(r.name);
        needs.set(i.id, e);
      }
    }
  }
  return { needs, seasoning: [...seasoning].sort((a, b) => a.localeCompare(b, 'de')) };
}

export function shoppingList(s: Pick<AppState, 'plans' | 'shop' | 'pantry'>, monday: string, byId: Map<string, Recipe>) {
  const week = s.shop[monday] ?? EMPTY_SHOP;
  const { needs, seasoning } = weekNeeds(s.plans, monday, byId);
  const lines: ShopLine[] = [];
  for (const [id, { g, usedIn }] of needs) {
    if (week.removed.includes(id)) continue;
    const ing = INGREDIENTS[id];
    const have = week.checked[id];
    const checked = have != null && have >= g - 0.5;
    lines.push({
      id, name: ing.piece ? ing.name.replace(/ \(frisch\)/, '') : ing.name, cat: ing.cat, grams: g, amount: amountText(id, g),
      extra: have != null && !checked ? `noch ${amountText(id, g - have)}` : null,
      checked, pantry: s.pantry.includes(id), custom: false, usedIn: [...usedIn], cost: (ing.price * g) / 100,
    });
  }
  for (const c of week.custom) {
    lines.push({ id: c.id, name: c.name, cat: c.cat, grams: 0, amount: c.amount, extra: null, checked: c.checked, pantry: false, custom: true, usedIn: [], cost: 0 });
  }
  lines.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return { lines, seasoning, removed: week.removed.filter((id) => needs.has(id)) };
}
