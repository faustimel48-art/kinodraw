import { FileDown, House, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IngredientIcon } from '../components/FoodImage';
import { toast } from '../components/Toast';
import { Bar, Empty, Field, Modal } from '../components/ui';
import { editShop, ensureWeek, recipeMap } from '../lib/actions';
import { euro, uid } from '../lib/format';
import { saveFile, shoppingPdf } from '../lib/pdf';
import { CATEGORIES, CATEGORY_LABEL, shoppingList, type ShopLine } from '../lib/shopping';
import { update, useApp } from '../lib/store';
import type { ShopCategory } from '../types';
import { WeekNav } from './Week';

export function Shopping({ monday, setMonday }: { monday: string; setMonday: (m: string) => void }) {
  const s = useApp();
  const [add, setAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => ensureWeek(monday), [monday]);
  const byId = recipeMap(s);
  const { lines, seasoning, removed } = shoppingList(s, monday, byId);
  const need = lines.filter((l) => !l.pantry), done = need.filter((l) => l.checked).length;
  const have = lines.filter((l) => l.pantry);
  const cost = need.filter((l) => !l.checked).reduce((a, l) => a + l.cost, 0);

  const check = (l: ShopLine) => editShop(monday, (w) => {
    if (l.custom) { const c = w.custom.find((x) => x.id === l.id); if (c) c.checked = !c.checked; } else if (l.checked) delete w.checked[l.id]; else w.checked[l.id] = l.grams;
  });
  const remove = (l: ShopLine) => toast(`${l.name} gelöscht`, editShop(monday, (w) => { if (l.custom) w.custom = w.custom.filter((x) => x.id !== l.id); else w.removed.push(l.id); }));
  const pantry = (id: string) => update((d) => { d.pantry = d.pantry.includes(id) ? d.pantry.filter((x) => x !== id) : [...d.pantry, id]; });
  async function pdf() {
    setBusy(true);
    try { await saveFile(`Einkaufsliste-${monday}.pdf`, await shoppingPdf(s, monday, byId)); toast('PDF erstellt'); }
    catch (e) { if ((e as { code?: string }).code !== 'declined') toast('Das PDF konnte nicht gespeichert werden. Bitte versuche es noch einmal.'); }
    setBusy(false);
  }

  return (
    <>
      <header className="page-head"><h1>Einkaufsliste</h1>
        <div className="row gap"><button className="btn" onClick={() => setAdd(true)}><Plus size={17} />Hinzufügen</button><button className="btn primary" onClick={pdf} disabled={busy || !lines.length}><FileDown size={17} />{busy ? 'Moment …' : 'Als PDF'}</button></div></header>
      <WeekNav monday={monday} setMonday={setMonday} />
      {lines.length === 0 ? <div className="card"><Empty title="Die Liste ist leer" text="Sobald Mahlzeiten im Wochenplan stehen, erscheinen hier alle Zutaten mit zusammengerechneten Mengen." /></div> : <>
        <div className="shop-prog"><div className="row between"><span><b>{done}</b> von {need.length} erledigt</span><span>noch ca. {euro(cost)}</span></div><Bar value={done} max={need.length} kind="fat" /></div>
        <div className="shop">
          {CATEGORIES.map((c) => {
            const rows = need.filter((l) => l.cat === c);
            return rows.length > 0 && (
              <section className="card" key={c}><h2>{CATEGORY_LABEL[c]}</h2><ul>
                {rows.map((l) => (
                  <li key={l.id} className={l.checked ? 'off' : ''}>
                    <label title={l.usedIn.length ? `Für: ${l.usedIn.join(', ')}` : undefined}>
                      <input type="checkbox" checked={l.checked} onChange={() => check(l)} />
                      {l.custom ? <span className="ing-icon" /> : <IngredientIcon id={l.id} />}
                      <span><b>{l.name}</b><small>{l.extra ? <em>{l.extra} (gesamt {l.amount})</em> : l.amount}</small></span>
                    </label>
                    {!l.custom && <button className="icon-btn" onClick={() => pantry(l.id)} aria-label={`${l.name} ist schon zu Hause`} title="Habe ich zu Hause"><House size={17} /></button>}
                    <button className="icon-btn" onClick={() => remove(l)} aria-label={`${l.name} löschen`} title="Löschen"><Trash2 size={17} /></button>
                  </li>
                ))}
              </ul></section>
            );
          })}
          {have.length > 0 && <section className="card have"><h2>Schon zu Hause</h2><ul>
            {have.map((l) => <li key={l.id}><label><IngredientIcon id={l.id} /><span><b>{l.name}</b><small>gebraucht: {l.amount}</small></span></label><button className="btn text" onClick={() => pantry(l.id)}>Wieder einkaufen</button></li>)}
          </ul></section>}
          {seasoning.length > 0 && <section className="card pad"><h2>Gewürze prüfen</h2><p className="muted">{seasoning.join(', ')}</p></section>}
        </div>
        {removed.length > 0 && <button className="btn text" onClick={() => editShop(monday, (w) => { w.removed = []; })}><RotateCcw size={16} />{removed.length} gelöschte {removed.length === 1 ? 'Zutat' : 'Zutaten'} wiederherstellen</button>}
        <p className="fine">Mengen sind verzehrfertig gerechnet und aufgerundet. Bei Gemüse mit viel Schale oder Strunk etwas mehr kaufen. Preise sind grobe Schätzungen.</p>
      </>}
      {add && <AddItem onClose={() => setAdd(false)} onAdd={(name, amount, cat) => editShop(monday, (w) => { w.custom.push({ id: uid(), name, amount, cat, checked: false }); })} />}
    </>
  );
}

function AddItem({ onClose, onAdd }: { onClose: () => void; onAdd: (n: string, a: string, c: ShopCategory) => void }) {
  const [name, setName] = useState(''), [amount, setAmount] = useState(''), [cat, setCat] = useState<ShopCategory>('other');
  return (
    <Modal title="Lebensmittel hinzufügen" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; onAdd(name.trim(), amount.trim(), cat); toast(`${name.trim()} hinzugefügt`); onClose(); }}>
        <Field label="Name"><input autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Mineralwasser" /></Field>
        <Field label="Menge (optional)"><input maxLength={30} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="z. B. 6 Flaschen" /></Field>
        <Field label="Kategorie"><select value={cat} onChange={(e) => setCat(e.target.value as ShopCategory)}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select></Field>
        <div className="row end"><button className="btn primary" disabled={!name.trim()}>Hinzufügen</button></div>
      </form>
    </Modal>
  );
}
