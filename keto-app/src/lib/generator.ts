import type { Profile, Recipe, RecipeItem, Slot } from '../types';
import { uid } from './format';
import { INGREDIENTS, recipeNutrition } from './nutrition';
import { isAllowed } from './planner';

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

interface Part { id: string; g: number; adj?: string }
const PROTEINS: Part[] = [
  { id: 'chicken', g: 150, adj: 'Hähnchen' }, { id: 'thigh', g: 150, adj: 'Hähnchenschenkel' }, { id: 'turkey', g: 150, adj: 'Puten' },
  { id: 'beefmince', g: 150, adj: 'Rinderhack' }, { id: 'steak', g: 150, adj: 'Rindersteak' }, { id: 'porkloin', g: 150, adj: 'Schweinelachs' },
  { id: 'salmon', g: 150, adj: 'Lachs' }, { id: 'cod', g: 170, adj: 'Kabeljau' }, { id: 'trout', g: 150, adj: 'Forellen' },
  { id: 'shrimp', g: 170, adj: 'Garnelen' }, { id: 'tofu', g: 180, adj: 'Tofu' }, { id: 'halloumi', g: 110, adj: 'Halloumi' },
];
const VEG: Part[] = [
  { id: 'broccoli', g: 160 }, { id: 'cauliflower', g: 180 }, { id: 'zucchini', g: 200 }, { id: 'spinach', g: 150 }, { id: 'mushroom', g: 150 },
  { id: 'asparagus', g: 180 }, { id: 'savoy', g: 150 }, { id: 'pakchoi', g: 180 }, { id: 'chard', g: 160 }, { id: 'eggplant', g: 160 },
];
const FATS: Part[] = [{ id: 'butter', g: 15 }, { id: 'oliveoil', g: 15 }, { id: 'coconutoil', g: 12 }];
const SAUCES: { items: RecipeItem[]; name: string; step: string }[] = [
  { name: 'in Parmesan-Rahm', items: [{ id: 'cream', g: 60 }, { id: 'parmesan', g: 12 }], step: 'Sahne angießen, 3–4 Minuten einkochen und den Parmesan darin schmelzen.' },
  { name: 'in Kokossauce', items: [{ id: 'coconutmilk', g: 100 }, { id: 'ginger', g: 4 }], step: 'Kokosmilch und geriebenen Ingwer zugeben und 4 Minuten sämig einkochen.' },
  { name: 'mit Feta', items: [{ id: 'feta', g: 45 }], step: 'Feta darüberbröseln und zugedeckt 1 Minute warm werden lassen.' },
  { name: 'mit Pesto', items: [{ id: 'pesto', g: 30 }], step: 'Pfanne vom Herd nehmen und das Pesto unterheben.' },
  { name: 'mit Frischkäse-Kräuter-Sauce', items: [{ id: 'creamcheese', g: 50 }, { id: 'chives', g: 5 }], step: 'Frischkäse mit 3 EL Wasser einrühren, cremig schmelzen und den Schnittlauch zugeben.' },
  { name: 'mit Avocado', items: [{ id: 'avocado', g: 75 }, { id: 'lemon', g: 6 }], step: 'Avocado würfeln, mit Zitronensaft beträufeln und kurz vor dem Servieren unterheben.' },
  { name: 'mit Sesam', items: [{ id: 'sesame', g: 10 }, { id: 'tamari', g: 10 }], step: 'Mit Tamari ablöschen und mit Sesam bestreuen.' },
];
const SALADS = ['romaine', 'arugula', 'spinach'];
const CRUNCH = ['cucumber', 'radish', 'redpepper', 'tomato', 'fennel', 'celery'];
const TOPS: RecipeItem[] = [{ id: 'walnut', g: 15 }, { id: 'pumpkinseed', g: 15 }, { id: 'pinenut', g: 10 }, { id: 'olives', g: 30 }, { id: 'parmesan', g: 15 }];
const CHEESE: RecipeItem[] = [{ id: 'feta', g: 40 }, { id: 'gouda', g: 35 }, { id: 'cheddar', g: 30 }, { id: 'mozzarella', g: 45 }, { id: 'goatcheese', g: 40 }];
const name = (id: string) => INGREDIENTS[id].name.split(/ \(|,/)[0];

function merge(items: RecipeItem[]): RecipeItem[] {
  const m = new Map<string, number>();
  items.forEach((i) => m.set(i.id, (m.get(i.id) ?? 0) + i.g));
  return [...m].map(([id, g]) => ({ id, g }));
}

const make = (n: string, slots: Slot[], minutes: number, items: RecipeItem[], seasoning: string[], steps: string[]): Recipe =>
  ({ id: `gen-${uid()}`, name: n, slots, minutes, items: merge(items), seasoning, steps, generated: true });

function pan(): Recipe {
  const p = pick(PROTEINS), v = pick(VEG), f = pick(FATS), s = pick(SAUCES);
  return make(`${p.adj}-${name(v.id)}-Pfanne ${s.name}`, ['lunch', 'dinner'], 25, [p, v, f, { id: 'garlic', g: 3 }, ...s.items], ['Salz', 'Pfeffer', 'Paprikapulver'], [
    `${name(v.id)} waschen und mundgerecht schneiden, Knoblauch fein hacken.`,
    `${name(p.id)} in Stücke schneiden, würzen und in der Hälfte ${f.id === 'butter' ? 'der Butter' : f.id === 'oliveoil' ? 'des Olivenöls' : 'des Kokosöls'} ${p.id === 'shrimp' ? '3 Minuten' : '6–8 Minuten'} vollständig durchgaren, herausnehmen.`,
    `Restliches Fett erhitzen, Knoblauch und ${name(v.id)} darin 6–10 Minuten bissfest braten.`,
    `${s.step} ${name(p.id)} wieder zugeben, erwärmen und abschmecken.`,
  ]);
}
function salad(): Recipe {
  const p = pick(PROTEINS), b = pick(SALADS), c = pick(CRUNCH), t = pick(TOPS);
  return make(`${name(b)}-Salat mit ${name(p.id)} & ${name(t.id)}`, ['lunch', 'dinner'], 18, [
    { id: p.id, g: Math.round(p.g * 0.85) }, { id: b, g: 80 }, { id: c, g: 70 }, { id: 'oliveoil', g: 20 }, { id: 'lemon', g: 8 }, t,
  ], ['Salz', 'Pfeffer'], [
    `${name(p.id)} würzen und in einem Viertel des Olivenöls ${p.id === 'shrimp' ? '3 Minuten' : '6–8 Minuten'} vollständig durchgaren.`,
    `${name(b)} waschen und trocken schleudern, ${name(c)} klein schneiden.`,
    'Restliches Olivenöl mit Zitronensaft, Salz und Pfeffer verrühren und unter den Salat heben.',
    `${name(p.id)} und ${name(t.id)} daraufgeben und sofort servieren.`,
  ]);
}
function omelette(): Recipe {
  const v = pick(VEG.filter((x) => ['spinach', 'mushroom', 'zucchini', 'asparagus', 'broccoli'].includes(x.id))), c = pick(CHEESE);
  return make(`Omelett mit ${name(v.id)} & ${name(c.id)}`, ['breakfast', 'lunch'], 15, [
    { id: 'egg', g: 165 }, { id: v.id, g: 90 }, c, { id: 'butter', g: 10 },
  ], ['Salz', 'Pfeffer', 'Muskat'], [
    `${name(v.id)} klein schneiden und in der Hälfte der Butter 4–6 Minuten garen, herausnehmen.`,
    'Eier verquirlen und würzen, restliche Butter schmelzen und die Eier bei mittlerer Hitze 3 Minuten stocken lassen.',
    `${name(v.id)} und ${name(c.id)} auf eine Hälfte geben, zusammenklappen und 1 Minute ziehen lassen.`,
  ]);
}
function bowl(): Recipe {
  const base = pick<RecipeItem>([{ id: 'yogurt', g: 120 }, { id: 'coconutmilk', g: 90 }, { id: 'cottage', g: 130 }]);
  const nut = pick(['walnut', 'pecan', 'almond', 'hazelnut', 'macadamia']), berry = pick(['raspberry', 'strawberry', 'blueberry']);
  const seed = pick(['chia', 'flax']);
  return make(`${name(base.id)}-Bowl mit ${name(berry)} & ${name(nut)}`, ['breakfast', 'snack'], 8, [
    base, { id: nut, g: 20 }, { id: berry, g: berry === 'blueberry' ? 25 : 35 }, { id: seed, g: 12 },
  ], ['Zimt'], [
    `${name(base.id)} mit ${name(seed)} und Zimt verrühren und 5 Minuten quellen lassen.`,
    `${name(nut)} grob hacken.`,
    `Mit ${name(berry)} und ${name(nut)} toppen und servieren.`,
  ]);
}
function sticks(): Recipe {
  const v = pick([{ id: 'cucumber', g: 120 }, { id: 'celery', g: 100 }, { id: 'kohlrabi', g: 100 }, { id: 'radish', g: 100 }]);
  const d = pick<RecipeItem>([{ id: 'creamcheese', g: 40 }, { id: 'sourcream', g: 60 }, { id: 'avocado', g: 80 }, { id: 'tahini', g: 20 }]);
  const h = pick(['chives', 'dill', 'parsley', 'basil']);
  return make(`${name(v.id)} mit ${name(d.id)}-${name(h)}-Dip`, ['snack'], 8, [v, d, { id: h, g: 4 }, { id: 'oliveoil', g: 5 }], ['Salz', 'Pfeffer'], [
    `${name(v.id)} waschen und in Sticks oder Scheiben schneiden.`,
    `${name(d.id)} mit gehackten Kräutern, Olivenöl, Salz und Pfeffer glatt rühren.`, 'Zusammen anrichten.',
  ]);
}

const TEMPLATES: Record<Slot, (() => Recipe)[]> = {
  breakfast: [omelette, omelette, bowl], lunch: [salad, pan, omelette], dinner: [pan, pan, salad], snack: [bowl, sticks, sticks],
};

/** Baut ein neues Rezept aus geprüften Bausteinen. `null`, wenn das Profil keine Kombination zulässt. */
export function generateRecipe(slot: Slot, p: Profile, existing: string[] = []): Recipe | null {
  for (let i = 0; i < 400; i++) {
    const r = pick(TEMPLATES[slot])();
    const n = recipeNutrition(r);
    if (existing.includes(r.name) || !isAllowed(r, p) || n.carbs > 12 || (n.fat * 9) / n.kcal < 0.4) continue;
    if (p.maxMinutes != null && r.minutes > p.maxMinutes) continue;
    return r;
  }
  return null;
}
