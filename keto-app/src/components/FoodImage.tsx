import { PHOTOS } from '../data/photos';
import { INGREDIENTS } from '../lib/nutrition';
import type { Recipe } from '../types';

const HAS_IMAGE = new Set(['avocado', 'egg', 'broccoli', 'fish', 'cut_of_meat', 'meat_on_bone', 'poultry_leg', 'bacon', 'cheese_wedge', 'cucumber', 'leafy_green',
  'mushroom', 'onion', 'shrimp', 'chestnut', 'peanuts', 'coconut', 'strawberry', 'blueberries', 'tomato', 'bell_pepper', 'eggplant', 'lemon', 'herb', 'olive', 'beans',
  'chocolate_bar', 'can', 'cauliflower', 'cabbage', 'raspberry', 'radish', 'salmon', 'feta', 'tofu', 'mozzarella', 'asparagus', 'zucchini', 'green_beans']);
/** Nur als kleines Symbol in Listen, nicht auf dem Teller. */
const ICON_ONLY = new Set(['glass_of_milk', 'butter', 'garlic', 'ginger_root']);
const MINOR = new Set(['herb', 'lemon', 'onion', 'beans', 'olive']);

/** Bis zu vier Hauptzutaten; Nebenzutaten nur, wenn sonst zu wenig zu sehen wäre. */
export function plateImages(r: Recipe): string[] {
  const all = [...new Set(r.items.filter((i) => i.id !== 'oliveoil').map((i) => INGREDIENTS[i.id].img))].filter((i) => HAS_IMAGE.has(i));
  const main = all.filter((i) => !MINOR.has(i)).slice(0, 4);
  return main.length >= 3 ? main : [...main, ...all.filter((i) => MINOR.has(i))].slice(0, 3);
}

const TONES = ['#dfe9d3', '#f3e3c8', '#f2d9c9', '#d9e6df', '#ece4d2', '#e4e8c9'];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function FoodImage({ recipe, size = 'card' }: { recipe: Recipe; size?: 'thumb' | 'card' | 'hero' }) {
  const photo = PHOTOS[recipe.id];
  if (photo) return <div className={`food ${size}`}><img className="photo" src={`./photos/${photo.file}`} alt={recipe.name} loading="lazy" /></div>;
  const imgs = plateImages(recipe);
  return (
    <div className={`food ${size}`} style={{ background: TONES[hash(recipe.id) % TONES.length] }} role="img" aria-label={`Zutatenbild: ${recipe.name}`}>
      <div className={`plate n${imgs.length}`}>{imgs.map((i) => <img key={i} src={`./food/${i}.webp`} alt="" loading="lazy" />)}</div>
    </div>
  );
}
export const IngredientIcon = ({ id }: { id: string }) => {
  const img = INGREDIENTS[id].img;
  return <span className="ing-icon">{(HAS_IMAGE.has(img) || ICON_ONLY.has(img)) && <img src={`./food/${img}.webp`} alt="" loading="lazy" />}</span>;
};
