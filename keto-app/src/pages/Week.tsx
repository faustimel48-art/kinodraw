import { ArrowLeftRight, CalendarDays, Check, ChevronLeft, ChevronRight, MoveRight, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FoodImage } from '../components/FoodImage';
import { MoveModal, SwapModal } from '../components/MealActions';
import { RecipeModal } from '../components/RecipeModal';
import { Confirm, MacroLine } from '../components/ui';
import { ensureWeek, isEaten, moveMeal, recipeMap, removeMeal, replanDay, replanWeek } from '../lib/actions';
import { addDays, euro, mondayOf, n0, shortDate, today, weekdayLong, weekDays, weekday } from '../lib/format';
import { recipeCost, recipeNutrition, scale, SLOT_LABEL, sum } from '../lib/nutrition';
import { SLOTS_BY_COUNT } from '../lib/planner';
import { useApp } from '../lib/store';
import type { PlannedMeal, Slot } from '../types';

export function WeekNav({ monday, setMonday, min }: { monday: string; setMonday: (m: string) => void; min?: string }) {
  const cur = mondayOf(today());
  const label = monday === cur ? 'Diese Woche' : monday === addDays(cur, 7) ? 'Nächste Woche' : monday === addDays(cur, -7) ? 'Letzte Woche' : 'Woche';
  return (
    <div className="week-nav">
      <button className="icon-btn" disabled={monday === min} onClick={() => setMonday(addDays(monday, -7))} aria-label="Vorherige Woche"><ChevronLeft size={20} /></button>
      <span><b>{label}</b>{shortDate(monday)} bis {shortDate(addDays(monday, 6))}</span>
      <button className="icon-btn" disabled={monday >= addDays(cur, 28)} onClick={() => setMonday(addDays(monday, 7))} aria-label="Nächste Woche"><ChevronRight size={20} /></button>
    </div>
  );
}

export function Week({ monday, setMonday }: { monday: string; setMonday: (m: string) => void }) {
  const s = useApp();
  const now = today();
  const days = weekDays(monday);
  const [sel, setSel] = useState(days.includes(now) ? now : monday);
  const [open, setOpen] = useState<{ date: string; meal: PlannedMeal } | null>(null);
  const [swap, setSwap] = useState<{ date: string; meal: PlannedMeal } | null>(null);
  const [move, setMove] = useState<{ date: string; meal: PlannedMeal } | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => { ensureWeek(monday); setSel(weekDays(monday).includes(now) ? now : monday); }, [monday, now]);
  const byId = recipeMap(s);
  const nut = (m: PlannedMeal) => scale(recipeNutrition(byId.get(m.recipeId)!), m.factor);
  const cost = days.flatMap((d) => s.plans[d] ?? []).reduce((a, m) => a + recipeCost(byId.get(m.recipeId)!) * m.factor, 0);
  const budget = s.profile.weeklyBudget;

  const drop = (to: string, slot: Slot, targetId?: string) => (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setOver(null);
    const [from, id] = e.dataTransfer.getData('text/plain').split('|');
    if (from && id) moveMeal(from, id, to, slot, targetId);
  };

  return (
    <>
      <header className="page-head">
        <h1>Wochenplan</h1>
        <button className="btn" onClick={() => setAsk('week')} disabled={addDays(monday, 6) < now}><RefreshCw size={17} />Woche neu planen</button>
      </header>
      <WeekNav monday={monday} setMonday={setMonday} />
      <p className="muted center">Geschätzte Zutatenkosten: ca. {euro(cost)}{budget ? ` von ${euro(budget)} Budget` : ''}.{budget && cost > budget ? ' Der Plan liegt über deinem Budget.' : ''}</p>
      <div className="day-tabs" role="group" aria-label="Tag wählen">
        {days.map((d) => <button key={d} aria-pressed={d === sel} className={d === now ? 'now' : ''} onClick={() => setSel(d)}><span>{weekday(d)}</span><b>{Number(d.slice(8))}</b></button>)}
      </div>
      <div className="week">
        {days.map((d) => {
          const meals = s.plans[d], past = d < now, total = sum((meals ?? []).map(nut));
          const missing = !past && meals && SLOTS_BY_COUNT[s.profile.mealsPerDay].length > meals.length;
          return (
            <section key={d} className={`day ${d === sel ? 'sel' : ''} ${d === now ? 'now' : ''} ${over === d ? 'over' : ''}`}
              onDragOver={(e) => { if (!past) { e.preventDefault(); setOver(d); } }} onDragLeave={() => setOver(null)}
              onDrop={past ? undefined : (e) => { const [f, id] = e.dataTransfer.getData('text/plain').split('|'); const src = s.plans[f]?.find((m) => m.id === id); if (src) drop(d, src.slot)(e); }}>
              <div className="day-head">
                <div><h2>{weekdayLong(d)}</h2><small>{shortDate(d)}{d === now ? ', heute' : ''}</small></div>
                {!past && <button className="icon-btn" onClick={() => setAsk(d)} aria-label={`${weekdayLong(d)} neu planen`} title="Tag neu planen"><RefreshCw size={16} /></button>}
              </div>
              {meals?.length ? <p className="day-sum"><b>{n0(total.kcal)} kcal</b><MacroLine n={total} /></p> : <p className="muted day-empty"><CalendarDays size={18} />{past ? 'Kein Plan vorhanden' : 'Nichts geplant'}</p>}
              <ul>
                {(meals ?? []).map((m) => {
                  const r = byId.get(m.recipeId)!, e = isEaten(s, d, m), locked = e || past;
                  return (
                    <li key={m.id} className={`wmeal ${e ? 'eaten' : ''}`} draggable={!locked}
                      onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', `${d}|${m.id}`); ev.dataTransfer.effectAllowed = 'move'; }}
                      onDragOver={(ev) => { if (!locked) ev.preventDefault(); }} onDrop={locked ? undefined : drop(d, m.slot, m.id)}>
                      <button className="wmeal-main" onClick={() => setOpen({ date: d, meal: m })}>
                        <FoodImage recipe={r} size="thumb" />
                        <span><small>{SLOT_LABEL[m.slot]}{e && <Check size={13} />}</small><b>{r.name}</b><small>{n0(nut(m).kcal)} kcal</small></span>
                      </button>
                      {!locked && <div className="wmeal-act">
                        <button onClick={() => setSwap({ date: d, meal: m })} aria-label={`${r.name} austauschen`} title="Austauschen"><ArrowLeftRight size={16} /></button>
                        <button onClick={() => setMove({ date: d, meal: m })} aria-label={`${r.name} verschieben`} title="Verschieben"><MoveRight size={16} /></button>
                        <button onClick={() => removeMeal(d, m.id)} aria-label={`${r.name} entfernen`} title="Entfernen"><Trash2 size={16} /></button>
                      </div>}
                    </li>
                  );
                })}
              </ul>
              {missing && <button className="btn text" onClick={() => replanDay(d)}>{meals.length ? 'Lücken füllen und neu planen' : 'Tag planen'}</button>}
            </section>
          );
        })}
      </div>
      {open && <RecipeModal recipe={byId.get(open.meal.recipeId)!} meal={{ date: open.date, id: open.meal.id, factor: open.meal.factor, eaten: isEaten(s, open.date, open.meal) || open.date < now }} onClose={() => setOpen(null)} />}
      {swap && <SwapModal {...swap} onClose={() => setSwap(null)} />}
      {move && <MoveModal {...move} onClose={() => setMove(null)} />}
      {ask === 'week' && <Confirm title="Ganze Woche neu planen?" text="Alle offenen Mahlzeiten ab heute werden ersetzt. Gegessenes bleibt, die Einkaufsliste passt sich an." yes="Neu planen" onYes={() => replanWeek(monday)} onClose={() => setAsk(null)} />}
      {ask && ask !== 'week' && <Confirm title={`${weekdayLong(ask)} neu planen?`} text="Alle offenen Mahlzeiten dieses Tages werden ersetzt. Die Einkaufsliste passt sich an." yes="Neu planen" onYes={() => replanDay(ask)} onClose={() => setAsk(null)} />}
    </>
  );
}
