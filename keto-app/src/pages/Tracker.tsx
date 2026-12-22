import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BarChart } from '../components/charts';
import { LogModal } from '../components/LogModal';
import { Bar, Empty, MACROS, MacroLine } from '../components/ui';
import { isEaten, recipeMap, removeLog, toggleEaten } from '../lib/actions';
import { addDays, longDate, mondayOf, n0, n1, today, weekday, weekDays } from '../lib/format';
import { getGoals } from '../lib/health';
import { recipeNutrition, scale, SLOT_LABEL, sum } from '../lib/nutrition';
import { useApp } from '../lib/store';
import type { Slot } from '../types';

export function Tracker() {
  const s = useApp();
  const now = today();
  const [date, setDate] = useState(now);
  const [log, setLog] = useState(false);
  const byId = recipeMap(s);
  const goals = getGoals(s.profile);
  const entries = s.log[date] ?? [], total = sum(entries);
  const open = (s.plans[date] ?? []).filter((m) => !isEaten(s, date, m));
  const days = weekDays(mondayOf(date));
  const logged = days.filter((d) => s.log[d]?.length);
  const avg = scale(sum(logged.map((d) => sum(s.log[d]))), 1 / Math.max(1, logged.length));
  return (
    <>
      <header className="page-head"><h1>Tracker</h1><button className="btn primary" onClick={() => setLog(true)}><Plus size={18} />Essen erfassen</button></header>
      <div className="week-nav">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Vorheriger Tag"><ChevronLeft size={20} /></button>
        <span><b>{date === now ? 'Heute' : date === addDays(now, -1) ? 'Gestern' : longDate(date).split(',')[0]}</b>{longDate(date)}</span>
        <button className="icon-btn" disabled={date >= now} onClick={() => setDate(addDays(date, 1))} aria-label="Nächster Tag"><ChevronRight size={20} /></button>
      </div>
      <section className="tiles">
        <div className="card pad kc"><span>Kalorien</span><b>{n0(total.kcal)}</b><small>{goals.kcal ? `von ${n0(goals.kcal)} kcal` : 'kcal'}</small>{goals.kcal != null && <Bar value={total.kcal} max={goals.kcal} kind="protein" />}</div>
        {MACROS.map((m) => { const g = goals[m.key]; return (
          <div className="card pad" key={m.key}><span><i className={`dot ${m.key}`} />{m.label}</span><b>{n1(total[m.key])} g</b><small>{g ? `${m.key === 'carbs' ? 'max.' : 'Ziel'} ${n0(g)} g` : 'kein Ziel gesetzt'}</small>{g != null && <Bar value={total[m.key]} max={g} kind={m.key} limit={m.key === 'carbs'} />}</div>); })}
      </section>
      <div className="cols">
        <section>
          <h2>Gegessen</h2>
          {entries.length === 0 && <div className="card"><Empty title="Noch nichts erfasst" text="Trage unten eine geplante Mahlzeit ein oder erfasse etwas anderes." /></div>}
          {(Object.keys(SLOT_LABEL) as Slot[]).map((slot) => {
            const list = entries.filter((e) => e.slot === slot);
            return list.length > 0 && (
              <div className="card log" key={slot}><h3>{SLOT_LABEL[slot]}<span>{n0(sum(list).kcal)} kcal</span></h3><ul>
                {list.map((e) => <li key={e.id}><div><b>{e.name}{e.grams ? `, ${n0(e.grams)} g` : ''}</b><MacroLine n={e} /></div><span>{n0(e.kcal)} kcal</span><button className="icon-btn" onClick={() => removeLog(date, e.id)} aria-label={`${e.name} löschen`}><Trash2 size={17} /></button></li>)}
              </ul></div>
            );
          })}
          {open.length > 0 && <><h2>Noch im Plan</h2><div className="card log"><ul>
            {open.map((m) => { const r = byId.get(m.recipeId)!, n = scale(recipeNutrition(r), m.factor); return <li key={m.id}><div><b>{r.name}</b><MacroLine n={n} /></div><span>{n0(n.kcal)} kcal</span><button className="btn" onClick={() => toggleEaten(date, m)}><Check size={16} />Gegessen</button></li>; })}
          </ul></div></>}
        </section>
        <aside><section className="card pad">
          <h2>Diese Kalenderwoche</h2>
          <BarChart unit="kcal" goal={goals.kcal} onPick={(d) => d <= now && setDate(d)} data={days.map((d) => ({ key: d, label: weekday(d), value: sum(s.log[d] ?? []).kcal, active: d === date }))} />
          {logged.length > 0 && <p className="muted">Durchschnitt an {logged.length} erfassten {logged.length === 1 ? 'Tag' : 'Tagen'}: <b>{n0(avg.kcal)} kcal</b><br /><MacroLine n={avg} /></p>}
        </section></aside>
      </div>
      {log && <LogModal date={date} onClose={() => setLog(false)} />}
    </>
  );
}
