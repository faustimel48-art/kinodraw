import { CalendarPlus, Check, Clock, Heart, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PHOTOS } from '../data/photos';
import { addLog, addMeal, deleteRecipe, recipeMap, setMealFactor } from '../lib/actions';
import { addDays, euro, n0, n1, shortDate, today, weekday } from '../lib/format';
import { ALLERGEN_LABEL, hasEstimate, INGREDIENTS, ingredientNutrition, isVegetarian, pieceText, recipeAllergens, recipeCost, recipeNutrition, scale, SLOT_LABEL } from '../lib/nutrition';
import { FACTORS, isAllowed } from '../lib/planner';
import { update, useApp } from '../lib/store';
import type { Recipe, Slot } from '../types';
import { FoodImage, IngredientIcon } from './FoodImage';
import { Confirm, EnergySplit, Field, MACROS, Modal, Stepper } from './ui';

export const portion = (f: number) => `${f.toLocaleString('de-DE')} ${f === 1 ? 'Portion' : 'Portionen'}`;

export function RecipeModal({ recipe, meal, onClose }: { recipe: Recipe; meal?: { date: string; id: string; factor: number; eaten: boolean }; onClose: () => void }) {
  const s = useApp();
  const [f, setF] = useState(meal?.factor ?? 1);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState(false);
  const n = scale(recipeNutrition(recipe), f);
  const fav = s.favorites.includes(recipe.id);
  const saved = !recipe.generated || recipeMap(s).has(recipe.id);
  const setFactor = (v: number) => { setF(v); if (meal && !meal.eaten) setMealFactor(meal.date, meal.id, v); };
  const allergens = recipeAllergens(recipe);
  return (
    <Modal wide title={recipe.name} onClose={onClose} hero={<FoodImage recipe={recipe} size="hero" />}>
      <div className="chips">
        <span className="chip"><Clock size={14} />{recipe.minutes} Min.</span>
        {recipe.slots.map((x) => <span className="chip" key={x}>{SLOT_LABEL[x]}</span>)}
        {isVegetarian(recipe) && <span className="chip green">Vegetarisch</span>}
        {recipe.generated && <span className="chip">Generiert</span>}
        <span className="chip">ca. {euro(recipeCost(recipe) * f)}</span>
      </div>
      {!isAllowed(recipe, s.profile) && <p className="note danger">Dieses Rezept passt nicht zu deinen Allergien, Abneigungen oder deiner Ernährungsform.</p>}
      <div className="facts">
        <div><b>{n0(n.kcal)}</b>kcal</div>
        {MACROS.map((m) => <div key={m.key}><b>{n1(n[m.key])} g</b><span><i className={`dot ${m.key}`} />{m.label}</span></div>)}
      </div>
      <EnergySplit n={n} />
      <div className="row between wrap gap">
        <Stepper value={f} steps={FACTORS} onChange={setFactor} format={portion} />
        <div className="row gap">
          {saved && <button className="btn" aria-pressed={fav} onClick={() => update((d) => { d.favorites = fav ? d.favorites.filter((x) => x !== recipe.id) : [...d.favorites, recipe.id]; })}>
            <Heart size={17} fill={fav ? 'currentColor' : 'none'} />{fav ? 'Gemerkt' : 'Merken'}</button>}
          {!meal && <button className="btn" onClick={() => setAdding(true)}><CalendarPlus size={17} />Einplanen</button>}
          {!meal && <button className="btn primary" onClick={() => { addLog(today(), { ...n, slot: recipe.slots[0], name: recipe.name, recipeId: recipe.id }); onClose(); }}><Check size={17} />Heute gegessen</button>}
        </div>
      </div>

      <h3>Zutaten</h3>
      <table className="ing">
        <thead><tr><th>Zutat</th><th>Menge</th><th>kcal</th></tr></thead>
        <tbody>
          {recipe.items.map((i) => {
            const p = pieceText(i.id, i.g * f);
            return (
              <tr key={i.id}>
                <td><IngredientIcon id={i.id} /><span>{INGREDIENTS[i.id].name}{p && <small>ca. {p}</small>}</span></td>
                <td>{n0(i.g * f)} g</td>
                <td>{n0(ingredientNutrition(i.id, i.g * f).kcal)}{INGREDIENTS[i.id].est && i.id !== 'erythritol' ? '*' : ''}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr><td>Gesamt</td><td /><td>{n0(n.kcal)}</td></tr></tfoot>
      </table>
      {recipe.seasoning.length > 0 && <p className="muted">Dazu nach Geschmack: {recipe.seasoning.join(', ')}. Diese Gewürze sind nicht mitgerechnet.</p>}

      <h3>Zubereitung <small>({recipe.minutes} Minuten)</small></h3>
      <ol className="steps">{recipe.steps.map((t) => <li key={t}>{t}</li>)}</ol>

      <p className="fine">
        {allergens.length > 0 && <>Enthält: {allergens.map((a) => ALLERGEN_LABEL[a]).join(', ')}. Bei Allergien immer auch die Packung prüfen. </>}
        Nährwerte berechnet aus USDA-Referenzwerten (SR28) für rohe Zutaten. Gekaufte Produkte können abweichen. Kohlenhydrate ohne Ballaststoffe.
        {hasEstimate(recipe) && ' * Schätzwert, weil kein Datenbankeintrag vorliegt.'}
        {PHOTOS[recipe.id] && ` Foto: ${PHOTOS[recipe.id].credit}.`}
      </p>
      {recipe.generated && saved && !meal && <button className="btn text danger" onClick={() => setDel(true)}><Trash2 size={16} />Rezept löschen</button>}
      {adding && <PlanDialog recipe={recipe} factor={f} onClose={() => setAdding(false)} onDone={onClose} />}
      {del && <Confirm title="Rezept löschen?" text="Es wird auch aus deinem Wochenplan entfernt." yes="Löschen" onClose={() => setDel(false)} onYes={() => { deleteRecipe(recipe.id); onClose(); }} />}
    </Modal>
  );
}

function PlanDialog({ recipe, factor, onClose, onDone }: { recipe: Recipe; factor: number; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(today());
  const [slot, setSlot] = useState<Slot>(recipe.slots[0]);
  return (
    <Modal title="Rezept einplanen" onClose={onClose}>
      <Field label="Tag"><select value={date} onChange={(e) => setDate(e.target.value)}>
        {Array.from({ length: 14 }, (_, i) => addDays(today(), i)).map((d) => <option key={d} value={d}>{weekday(d)}, {shortDate(d)}{d === today() ? ' (heute)' : ''}</option>)}
      </select></Field>
      <Field label="Mahlzeit"><select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
        {(Object.keys(SLOT_LABEL) as Slot[]).map((x) => <option key={x} value={x}>{SLOT_LABEL[x]}</option>)}
      </select></Field>
      <p className="muted">Das Rezept kommt zusätzlich zu den schon geplanten Mahlzeiten dazu.</p>
      <div className="row end"><button className="btn primary" onClick={() => { addMeal(date, slot, recipe, factor); onClose(); onDone(); }}>Einplanen</button></div>
    </Modal>
  );
}
