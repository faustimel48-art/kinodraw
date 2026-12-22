import { Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { factorFor, moveMeal, recipeMap, swapMeal } from '../lib/actions';
import { addDays, mondayOf, n0, n1, today, weekday, weekDays, shortDate } from '../lib/format';
import { generateRecipe } from '../lib/generator';
import { recipeNutrition, scale, SLOT_LABEL } from '../lib/nutrition';
import { suggestions } from '../lib/planner';
import { getState, useApp } from '../lib/store';
import type { PlannedMeal, Recipe, Slot } from '../types';
import { FoodImage } from './FoodImage';
import { toast } from './Toast';
import { Empty, Field, Modal } from './ui';

export function SwapModal({ date, meal, onClose }: { date: string; meal: PlannedMeal; onClose: () => void }) {
  const s = useApp();
  const [q, setQ] = useState('');
  const [fresh, setFresh] = useState<{ recipe: Recipe; factor: number }[]>([]);
  const list = useMemo(() => suggestions(meal, s.plans[date] ?? [], { profile: s.profile, custom: s.customRecipes, plans: s.plans }), [s, date, meal]);
  const cur = recipeMap(s).get(meal.recipeId);
  const target = cur ? recipeNutrition(cur).kcal * meal.factor : 500;
  const shown = [...fresh, ...list].filter((x) => x.recipe.name.toLowerCase().includes(q.trim().toLowerCase()));
  function gen() {
    const r = generateRecipe(meal.slot, s.profile, [...s.customRecipes, ...fresh.map((f) => f.recipe)].map((x) => x.name));
    if (!r) { toast('Mit deinen Einstellungen lässt sich gerade kein neues Rezept bauen.'); return; }
    setFresh((f) => [{ recipe: r, factor: factorFor(r, target) }, ...f].slice(0, 5));
    setQ('');
  }
  return (
    <Modal title={`${SLOT_LABEL[meal.slot]} austauschen`} onClose={onClose}>
      <p className="muted">Portionen sind auf etwa {n0(target)} kcal angepasst, passende Gerichte stehen oben.</p>
      <div className="row gap">
        <label className="search"><Search size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rezept suchen" aria-label="Rezept suchen" /></label>
        <button className="btn" onClick={gen}><Sparkles size={17} />Neues Rezept</button>
      </div>
      {shown.length === 0 && <Empty title="Nichts gefunden" text="Ändere die Suche oder lass ein neues Rezept erstellen." />}
      <ul className="pick">
        {shown.slice(0, 40).map(({ recipe, factor }) => {
          const n = scale(recipeNutrition(recipe), factor);
          return (
            <li key={recipe.id}><button onClick={() => { swapMeal(date, meal.id, recipe, factor); onClose(); }}>
              <FoodImage recipe={recipe} size="thumb" />
              <span><b>{recipe.name}</b><small>{recipe.generated ? 'Generiert, ' : ''}{n0(n.kcal)} kcal, {n1(n.carbs)} g KH, {recipe.minutes} Min.</small></span>
            </button></li>
          );
        })}
      </ul>
    </Modal>
  );
}

export function MoveModal({ date, meal, onClose }: { date: string; meal: PlannedMeal; onClose: () => void }) {
  const mon = mondayOf(date);
  const days = [...weekDays(mon), ...weekDays(addDays(mon, 7))].filter((d) => d >= today());
  const [to, setTo] = useState(days.includes(addDays(date, 1)) ? addDays(date, 1) : date);
  const [slot, setSlot] = useState<Slot>(meal.slot);
  const occupied = (getState().plans[to] ?? []).some((m) => m.slot === slot && m.id !== meal.id);
  return (
    <Modal title="Mahlzeit verschieben" onClose={onClose}>
      <Field label="Neuer Tag"><select value={to} onChange={(e) => setTo(e.target.value)}>{days.map((d) => <option key={d} value={d}>{weekday(d)}, {shortDate(d)}</option>)}</select></Field>
      <Field label="Mahlzeit"><select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{(Object.keys(SLOT_LABEL) as Slot[]).map((x) => <option key={x} value={x}>{SLOT_LABEL[x]}</option>)}</select></Field>
      {occupied && <p className="muted">Dort ist schon etwas geplant. Beide Mahlzeiten tauschen den Platz.</p>}
      <div className="row end"><button className="btn primary" disabled={to === date && slot === meal.slot} onClick={() => { moveMeal(date, meal.id, to, slot); onClose(); }}>Verschieben</button></div>
    </Modal>
  );
}
