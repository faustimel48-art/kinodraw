import { useState } from 'react';
import { INGREDIENT_LIST } from '../data/ingredients';
import { addLog, recipeMap } from '../lib/actions';
import { n0 } from '../lib/format';
import { ingredientNutrition, recipeNutrition, scale, SLOT_LABEL, INGREDIENTS } from '../lib/nutrition';
import { FACTORS } from '../lib/planner';
import { useApp } from '../lib/store';
import type { Nutrition, Slot } from '../types';
import { FoodImage, IngredientIcon } from './FoodImage';
import { portion } from './RecipeModal';
import { Field, MacroLine, Modal, NumInput, Seg, Stepper } from './ui';

type Mode = 'rezept' | 'lebensmittel' | 'frei';
const nowSlot = (): Slot => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h >= 17 ? 'dinner' : 'snack'; };

export function LogModal({ date, onClose }: { date: string; onClose: () => void }) {
  const s = useApp();
  const [mode, setMode] = useState<Mode>('rezept');
  const [slot, setSlot] = useState<Slot>(nowSlot);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [factor, setFactor] = useState(1);
  const [grams, setGrams] = useState<number | null>(100);
  const [free, setFree] = useState<{ name: string } & Record<keyof Nutrition, number | null>>({ name: '', kcal: null, carbs: null, protein: null, fat: null });
  const byId = recipeMap(s);
  const has = (t: string) => t.toLowerCase().includes(q.trim().toLowerCase());

  let entry: (Nutrition & { name: string; recipeId?: string; grams?: number }) | null = null;
  if (mode === 'rezept' && pick) { const r = byId.get(pick)!; entry = { ...scale(recipeNutrition(r), factor), name: r.name, recipeId: r.id }; }
  if (mode === 'lebensmittel' && pick && grams && grams > 0) entry = { ...ingredientNutrition(pick, grams), name: INGREDIENTS[pick].name, grams };
  const nums = [free.kcal, free.carbs, free.protein, free.fat];
  if (mode === 'frei' && free.name.trim() && free.kcal != null && !nums.some((x) => Number.isNaN(x))) entry = { name: free.name.trim(), kcal: free.kcal, carbs: free.carbs ?? 0, protein: free.protein ?? 0, fat: free.fat ?? 0 };

  return (
    <Modal title="Essen erfassen" onClose={onClose}>
      <Seg label="Art der Erfassung" value={mode} onChange={(m) => { setMode(m); setPick(null); setQ(''); }} options={[['rezept', 'Rezept'], ['lebensmittel', 'Lebensmittel'], ['frei', 'Eigene Werte']]} />
      <Field label="Mahlzeit"><select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{(Object.keys(SLOT_LABEL) as Slot[]).map((x) => <option key={x} value={x}>{SLOT_LABEL[x]}</option>)}</select></Field>
      {mode !== 'frei' && !pick && <>
        <Field label={mode === 'rezept' ? 'Rezept suchen' : 'Lebensmittel suchen'}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 'rezept' ? 'z. B. Lachs' : 'z. B. Avocado'} /></Field>
        <ul className="pick short">
          {mode === 'rezept'
            ? [...byId.values()].filter((r) => has(r.name)).map((r) => <li key={r.id}><button onClick={() => setPick(r.id)}><FoodImage recipe={r} size="thumb" /><span><b>{r.name}</b><small>{n0(recipeNutrition(r).kcal)} kcal je Portion</small></span></button></li>)
            : INGREDIENT_LIST.filter((i) => has(i.name)).map((i) => <li key={i.id}><button onClick={() => { setPick(i.id); setGrams(i.piece?.g ?? 100); }}><IngredientIcon id={i.id} /><span><b>{i.name}</b><small>{n0(i.kcal)} kcal je 100 g{i.est ? ' (Schätzwert)' : ''}</small></span></button></li>)}
        </ul>
      </>}
      {mode !== 'frei' && pick && <div className="picked">
        <div className="row between gap"><b>{mode === 'rezept' ? byId.get(pick)!.name : INGREDIENTS[pick].name}</b><button className="btn text" onClick={() => setPick(null)}>Ändern</button></div>
        {mode === 'rezept' ? <Stepper value={factor} steps={FACTORS} onChange={setFactor} format={portion} /> : <Field label="Menge"><NumInput value={grams} onChange={setGrams} unit="g" autoFocus /></Field>}
      </div>}
      {mode === 'frei' && <>
        <Field label="Bezeichnung"><input value={free.name} onChange={(e) => setFree({ ...free, name: e.target.value })} placeholder="z. B. Salat im Restaurant" maxLength={80} /></Field>
        <div className="grid2">
          {([['kcal', 'Kalorien', 'kcal'], ['carbs', 'Kohlenhydrate', 'g'], ['protein', 'Eiweiß', 'g'], ['fat', 'Fett', 'g']] as const).map(([k, l, u]) =>
            <Field key={k} label={l}><NumInput value={free[k]} onChange={(v) => setFree({ ...free, [k]: v })} unit={u} /></Field>)}
        </div>
        <p className="muted">Die Werte findest du auf der Packung. Name und Kalorien reichen aus.</p>
      </>}
      {entry && <div className="sum"><b>{n0(entry.kcal)} kcal</b><MacroLine n={entry} /></div>}
      <div className="row end"><button className="btn primary" disabled={!entry} onClick={() => { addLog(date, { ...entry!, slot }); onClose(); }}>Erfassen</button></div>
    </Modal>
  );
}
