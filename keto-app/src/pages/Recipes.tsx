import { Clock, Heart, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { FoodImage } from '../components/FoodImage';
import { RecipeModal } from '../components/RecipeModal';
import { toast } from '../components/Toast';
import { Empty, Field, MacroLine, Modal } from '../components/ui';
import { n0 } from '../lib/format';
import { generateRecipe } from '../lib/generator';
import { INGREDIENTS, isVegetarian, recipeNutrition, SLOT_LABEL } from '../lib/nutrition';
import { allRecipes, fitsProfile } from '../lib/planner';
import { update, useApp } from '../lib/store';
import type { Recipe, Slot } from '../types';

const SLOT_FILTERS: [Slot, string][] = [['breakfast', 'Frühstück'], ['lunch', 'Mittagessen'], ['dinner', 'Abendessen'], ['snack', 'Snacks']];
const FILTERS: [string, string, (r: Recipe) => boolean][] = [
  ['u300', 'Unter 300 kcal', (r) => recipeNutrition(r).kcal < 300],
  ['u400', 'Unter 400 kcal', (r) => recipeNutrition(r).kcal < 400],
  ['low', 'Wenig Kohlenhydrate (bis 5 g)', (r) => recipeNutrition(r).carbs <= 5],
  ['veg', 'Vegetarisch', isVegetarian],
  ['fast', 'Schnell (bis 15 Min.)', (r) => r.minutes <= 15],
];

export function Recipes() {
  const s = useApp();
  const [q, setQ] = useState('');
  const [slot, setSlot] = useState<Slot | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const [open, setOpen] = useState<Recipe | null>(null);
  const [gen, setGen] = useState(false);
  const all = allRecipes(s.customRecipes);
  const t = q.trim().toLowerCase();
  const list = all.filter((r) => (!slot || r.slots.includes(slot))
    && FILTERS.every(([k, , f]) => !on.includes(k) || f(r))
    && (!on.includes('fav') || s.favorites.includes(r.id)) && (!on.includes('me') || fitsProfile(r, s.profile))
    && (!t || r.name.toLowerCase().includes(t) || r.items.some((i) => INGREDIENTS[i.id].name.toLowerCase().includes(t))));
  const toggle = (k: string) => setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const chip = (k: string, l: string) => <button key={k} className="chip-btn" aria-pressed={on.includes(k)} onClick={() => toggle(k)}>{l}</button>;
  return (
    <>
      <header className="page-head"><h1>Rezepte</h1><button className="btn primary" onClick={() => setGen(true)}><Sparkles size={17} />Neues Rezept erstellen</button></header>
      <label className="search big"><Search size={19} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gericht oder Zutat suchen" aria-label="Gericht oder Zutat suchen" /></label>
      <div className="filters">
        {SLOT_FILTERS.map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={slot === k} onClick={() => setSlot(slot === k ? null : k)}>{l}</button>)}
        {FILTERS.map(([k, l]) => chip(k, l))}{chip('fav', 'Gemerkt')}{chip('me', 'Passt zu mir')}
      </div>
      <p className="muted">{list.length} von {all.length} Rezepten{(on.length > 0 || slot || t) && <button className="link" onClick={() => { setOn([]); setSlot(null); setQ(''); }}>Filter zurücksetzen</button>}</p>
      {list.length === 0 && <div className="card"><Empty title="Kein Rezept passt zu dieser Auswahl" text="Nimm einen Filter heraus oder lass dir ein neues Rezept erstellen." /></div>}
      <ul className="recipes">
        {list.map((r) => {
          const n = recipeNutrition(r);
          return (
            <li key={r.id}><button className="card recipe" onClick={() => setOpen(r)}>
              <FoodImage recipe={r} />
              {s.favorites.includes(r.id) && <Heart className="fav" size={18} fill="currentColor" aria-label="Gemerkt" />}
              <span className="recipe-txt"><b>{r.name}</b><span className="row between"><span className="kcal">{n0(n.kcal)} kcal</span><small className="row"><Clock size={14} />{r.minutes} Min.</small></span><MacroLine n={n} /></span>
            </button></li>
          );
        })}
      </ul>
      {open && <RecipeModal recipe={open} onClose={() => setOpen(null)} />}
      {gen && <Generator onClose={() => setGen(false)} onOpen={(r) => { setGen(false); setOpen(r); }} />}
    </>
  );
}

function Generator({ onClose, onOpen }: { onClose: () => void; onOpen: (r: Recipe) => void }) {
  const s = useApp();
  const [slot, setSlot] = useState<Slot>('dinner');
  const make = (x: Slot) => generateRecipe(x, s.profile, s.customRecipes.map((r) => r.name));
  const [r, setR] = useState<Recipe | null>(() => make('dinner'));
  const n = r && recipeNutrition(r);
  return (
    <Modal title="Neues Rezept erstellen" onClose={onClose}>
      <p className="muted">Die App kombiniert Keto-Zutaten passend zu deinem Profil und berechnet die Nährwerte dazu.</p>
      <Field label="Mahlzeit"><select value={slot} onChange={(e) => { const v = e.target.value as Slot; setSlot(v); setR(make(v)); }}>{SLOT_FILTERS.map(([k]) => <option key={k} value={k}>{SLOT_LABEL[k]}</option>)}</select></Field>
      {r && n ? <div className="gen"><FoodImage recipe={r} /><div><b>{r.name}</b><p className="muted">{r.items.map((i) => `${n0(i.g)} g ${INGREDIENTS[i.id].name}`).join(', ')}</p><p><span className="kcal">{n0(n.kcal)} kcal</span> in {r.minutes} Min.</p><MacroLine n={n} /></div></div>
        : <Empty title="Keine Kombination möglich" text="Deine Allergien, Abneigungen oder die Zeitvorgabe schließen alle Bausteine aus." />}
      <div className="row end gap"><button className="btn" onClick={() => setR(make(slot))}><Sparkles size={17} />Anderer Vorschlag</button>
        <button className="btn primary" disabled={!r} onClick={() => { toast('Rezept gespeichert', update((d) => { d.customRecipes.push(r!); })); onOpen(r!); }}>Speichern und ansehen</button></div>
    </Modal>
  );
}
