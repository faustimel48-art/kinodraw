import { ArrowLeftRight, Check, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { BarChart, Ring } from '../components/charts';
import { FoodImage } from '../components/FoodImage';
import { LogModal } from '../components/LogModal';
import { SwapModal } from '../components/MealActions';
import { portion, RecipeModal } from '../components/RecipeModal';
import { Bar, Confirm, Empty, EnergySplit, MACROS, MacroLine } from '../components/ui';
import { isEaten, recipeMap, replanDay, toggleEaten } from '../lib/actions';
import { addDays, longDate, n0, n1, today, weekday } from '../lib/format';
import { getGoals, REFERENCE_KCAL } from '../lib/health';
import { recipeNutrition, scale, SLOT_LABEL, sum } from '../lib/nutrition';
import { useApp } from '../lib/store';
import type { PlannedMeal } from '../types';

export function Today({ go }: { go: (p: string) => void }) {
  const s = useApp();
  const date = today();
  const [open, setOpen] = useState<PlannedMeal | null>(null);
  const [swap, setSwap] = useState<PlannedMeal | null>(null);
  const [log, setLog] = useState(false);
  const [ask, setAsk] = useState(false);
  const byId = recipeMap(s);
  const meals = s.plans[date] ?? [];
  const goals = getGoals(s.profile);
  const eaten = sum(s.log[date] ?? []);
  const nut = (m: PlannedMeal) => scale(recipeNutrition(byId.get(m.recipeId)!), m.factor);
  const planned = sum(meals.map(nut));
  const max = goals.kcal ?? planned.kcal;
  const rest = max - eaten.kcal;
  const done = meals.filter((m) => isEaten(s, date, m)).length;
  const next = meals.find((m) => !isEaten(s, date, m));
  const targets = { carbs: goals.carbs, protein: goals.protein ?? planned.protein, fat: goals.fat ?? planned.fat };
  const target = { carbs: true, protein: goals.protein != null, fat: goals.fat != null };
  const h = new Date().getHours();
  const hi = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';

  return (
    <>
      <header className="page-head">
        <div><p className="date">{longDate(date)}</p><h1>{hi}{s.profile.name ? `, ${s.profile.name}` : ''}</h1></div>
        <button className="btn primary" onClick={() => setLog(true)}><Plus size={18} />Essen erfassen</button>
      </header>

      <section className="hero">
        <Ring value={eaten.kcal} max={max}>
          <b>{n0(eaten.kcal)}</b><span>von {n0(max)} kcal</span>
        </Ring>
        <div className="hero-r">
          <p className="hero-lead">{rest >= 0 ? <>Noch <b>{n0(rest)} kcal</b> {goals.kcal ? 'bis zu deinem Ziel' : 'im heutigen Plan'}</> : <><b>{n0(-rest)} kcal</b> über {goals.kcal ? 'deinem Ziel' : 'dem heutigen Plan'}</>}</p>
          {MACROS.map((m) => (
            <div className="hero-m" key={m.key}>
              <div><span>{m.label}</span><span><b>{n1(eaten[m.key])}</b> / {n0(targets[m.key])} g {m.key === 'carbs' ? 'max.' : target[m.key] ? 'Ziel' : 'geplant'}</span></div>
              <Bar value={eaten[m.key]} max={targets[m.key]} kind={m.key} limit={m.key === 'carbs'} />
            </div>
          ))}
          <div className="day-prog"><span>{done} von {meals.length} Mahlzeiten gegessen</span><i>{meals.map((m) => <em key={m.id} className={isEaten(s, date, m) ? 'on' : ''} />)}</i></div>
        </div>
      </section>

      {goals.kcal == null && <p className="note">Du hast noch kein Kalorienziel. Der Plan rechnet deshalb mit {n0(REFERENCE_KCAL)} kcal, der allgemeinen EU-Referenzmenge für Erwachsene. Das ist keine persönliche Empfehlung. <button className="link" onClick={() => go('profil')}>Ziel festlegen</button></p>}

      <div className="cols">
        <section>
          <div className="sec-head"><h2>Dein Plan für heute</h2><button className="btn text" onClick={() => setAsk(true)}><RefreshCw size={16} />Neu planen</button></div>
          {meals.length === 0 && <div className="card"><Empty title="Heute ist nichts geplant" text="Lass dir einen Vorschlag machen oder erfasse direkt, was du isst."><button className="btn primary" onClick={() => replanDay(date)}>Tag planen</button></Empty></div>}
          <ul className="meals">
            {meals.map((m) => {
              const r = byId.get(m.recipeId)!, e = isEaten(s, date, m);
              return (
                <li key={m.id} className={`card meal ${e ? 'eaten' : ''} ${m === next ? 'next' : ''}`}>
                  <button className="meal-main" onClick={() => setOpen(m)}>
                    <FoodImage recipe={r} />
                    <span className="meal-txt"><small>{SLOT_LABEL[m.slot]}, {r.minutes} Min.{m.factor !== 1 && `, ${portion(m.factor)}`}</small><b>{r.name}</b><span className="kcal">{n0(nut(m).kcal)} kcal</span><MacroLine n={nut(m)} /></span>
                  </button>
                  <div className="meal-act">
                    <button className={e ? 'btn done' : 'btn primary'} aria-pressed={e} onClick={() => toggleEaten(date, m)}><Check size={17} />{e ? 'Gegessen' : 'Als gegessen eintragen'}</button>
                    {!e && <button className="icon-btn" onClick={() => setSwap(m)} aria-label={`${r.name} austauschen`} title="Austauschen"><ArrowLeftRight size={18} /></button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <aside>
          <section className="card pad">
            <h2>Letzte 7 Tage</h2>
            <BarChart unit="kcal" goal={goals.kcal} onPick={() => go('tracker')} data={Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map((d) => ({ key: d, label: weekday(d), value: sum(s.log[d] ?? []).kcal, active: d === date }))} />
            <p className="fine">Gegessene Kalorien pro Tag{goals.kcal ? ', Linie = dein Ziel' : ''}</p>
          </section>
          <section className="card pad">
            <h2>Energie im Tagesplan</h2>
            <EnergySplit n={planned} />
            <p className="fine">{n0(planned.kcal)} kcal geplant mit {n1(planned.carbs)} g Kohlenhydraten. Nährwerte sind Referenzwerte und können je nach Produkt abweichen.</p>
          </section>
        </aside>
      </div>
      {open && byId.get(open.recipeId) && <RecipeModal recipe={byId.get(open.recipeId)!} meal={{ date, id: open.id, factor: open.factor, eaten: isEaten(s, date, open) }} onClose={() => setOpen(null)} />}
      {swap && <SwapModal date={date} meal={swap} onClose={() => setSwap(null)} />}
      {log && <LogModal date={date} onClose={() => setLog(false)} />}
      {ask && <Confirm title="Heute neu planen?" text="Alle noch nicht gegessenen Mahlzeiten von heute werden ersetzt." yes="Neu planen" onYes={() => replanDay(date)} onClose={() => setAsk(false)} />}
    </>
  );
}
