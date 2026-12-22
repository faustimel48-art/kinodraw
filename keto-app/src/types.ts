export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type ShopCategory = 'veg' | 'meat' | 'dairy' | 'other';
export type Allergen =
  | 'ei' | 'milch' | 'fisch' | 'krebstiere' | 'nuss' | 'erdnuss' | 'soja' | 'sesam' | 'sellerie' | 'senf';
export type Animal = 'gefluegel' | 'rind' | 'schwein' | 'lamm' | 'fisch' | 'krebs';

export interface Nutrition { kcal: number; carbs: number; protein: number; fat: number }

/** Nährwerte je 100 g; carbs = verwertbare Kohlenhydrate (ohne Ballaststoffe). */
export interface Ingredient extends Nutrition {
  id: string;
  name: string;
  cat: ShopCategory;
  img: string;
  /** Grobe Preisschätzung in Euro je 100 g. */
  price: number;
  /** Nummer in der USDA-Datenbank SR28. */
  usda?: string;
  /** Kein Datenbankwert vorhanden, Angabe ist geschätzt. */
  est?: boolean;
  allergens?: Allergen[];
  animal?: Animal;
  piece?: { g: number; one: string; many: string };
}

export interface RecipeItem { id: string; g: number }

export interface Recipe {
  id: string;
  name: string;
  slots: Slot[];
  minutes: number;
  items: RecipeItem[];
  seasoning: string[];
  steps: string[];
  /** Vom Rezept-Generator erstellt. */
  generated?: boolean;
}

export interface PlannedMeal { id: string; slot: Slot; recipeId: string; factor: number }

export interface LogEntry extends Nutrition {
  id: string;
  slot: Slot;
  name: string;
  recipeId?: string;
  /** Verweis auf die geplante Mahlzeit, falls daraus erfasst. */
  mealId?: string;
  grams?: number;
}

export type Diet = 'alles' | 'vegetarisch' | 'pescetarisch' | 'kein-schwein' | 'kein-rind';

export interface MedicalGoal {
  active: boolean;
  doctor: string;
  date: string;
  kcal: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  note: string;
}

export interface Profile {
  name: string;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  diet: Diet;
  allergies: Allergen[];
  dislikes: string[];
  mealsPerDay: 2 | 3 | 4 | 5;
  weeklyBudget: number | null;
  maxMinutes: number | null;
  kcalGoal: number | null;
  carbLimit: number;
  proteinGoal: number | null;
  fatGoal: number | null;
  healthRisk: boolean;
  medical: MedicalGoal;
}

export interface CustomShopItem { id: string; name: string; amount: string; cat: ShopCategory; checked: boolean }

export interface ShopWeek {
  /** Zutat -> bereits eingekaufte Menge in g. Steigt der Bedarf, erscheint die Differenz wieder offen. */
  checked: Record<string, number>;
  removed: string[];
  custom: CustomShopItem[];
}

export interface Measurement {
  id: string; date: string;
  waist: number | null; hip: number | null; chest: number | null; arm: number | null; thigh: number | null;
}
export interface Note { id: string; date: string; text: string }

export interface AppState {
  profile: Profile;
  pantry: string[];
  favorites: string[];
  customRecipes: Recipe[];
  weights: Record<string, number>;
  measurements: Measurement[];
  notes: Note[];
  plans: Record<string, PlannedMeal[]>;
  log: Record<string, LogEntry[]>;
  shop: Record<string, ShopWeek>;
}
