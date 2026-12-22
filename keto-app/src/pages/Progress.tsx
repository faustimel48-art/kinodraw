import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { LineChart } from '../components/charts';
import { toast } from '../components/Toast';
import { Empty, Field, NumInput, Seg } from '../components/ui';
import { addDays, fromKey, mondayOf, monthName, n1, numDate, shortDate, today, uid } from '../lib/format';
import { update, useApp } from '../lib/store';
import type { Measurement } from '../types';

const PARTS = [['waist', 'Taille'], ['hip', 'Hüfte'], ['chest', 'Brust'], ['arm', 'Oberarm'], ['thigh', 'Oberschenkel']] as const;
type Part = (typeof PARTS)[number][0];
const signed = (n: number, u: string) => `${n > 0.05 ? '+' : n < -0.05 ? '−' : '±'}${n1(Math.abs(n))} ${u}`;
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export function Progress() {
  const s = useApp();
  const now = today();
  const [range, setRange] = useState(90);
  const [group, setGroup] = useState<'w' | 'm'>('w');
  const [part, setPart] = useState<Part>('waist');
  const all = Object.entries(s.weights).sort(([a], [b]) => a.localeCompare(b));
  const pts = all.filter(([d]) => !range || d >= addDays(now, -range));
  const groups = new Map<string, number[]>();
  all.forEach(([d, v]) => { const k = group === 'w' ? mondayOf(d) : `${d.slice(0, 7)}-01`; groups.set(k, [...(groups.get(k) ?? []), v]); });
  const rows = [...groups].map(([k, v]) => ({ k, a: avg(v), n: v.length })).map((r, i, a) => ({ ...r, diff: i ? r.a - a[i - 1].a : null })).reverse();
  const meas = [...s.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const mp = meas.filter((m) => m[part] != null);

  return (
    <>
      <header className="page-head"><h1>Fortschritt</h1></header>
      <div className="cols wide-l">
        <section className="card pad">
          <div className="sec-head"><h2>Gewichtsverlauf</h2><Seg label="Zeitraum" value={range} onChange={setRange} options={[[30, '30 Tage'], [90, '3 Monate'], [365, '1 Jahr'], [0, 'Alles']]} /></div>
          {pts.length ? <LineChart name="Gewicht" unit="kg" points={pts.map(([d, y]) => ({ x: +fromKey(d), y, label: shortDate(d) }))} /> : <Empty title="Noch keine Einträge in diesem Zeitraum" text="Trage dein Gewicht ein, dann erscheint hier der Verlauf." />}
          {pts.length > 1 && <p className="muted">Veränderung im Zeitraum: <b>{signed(pts.at(-1)![1] - pts[0][1], 'kg')}</b>. Tägliche Schwankungen durch Wasser sind normal, besonders in den ersten Keto-Wochen.</p>}
        </section>
        <WeightForm />
      </div>
      {rows.length > 0 && <section className="card pad">
        <div className="sec-head"><h2>Durchschnitt pro {group === 'w' ? 'Woche' : 'Monat'}</h2><Seg label="Gruppierung" value={group} onChange={setGroup} options={[['w', 'Wochen'], ['m', 'Monate']]} /></div>
        <table className="tbl"><thead><tr><th>{group === 'w' ? 'Woche ab' : 'Monat'}</th><th>Ø Gewicht</th><th>Veränderung</th><th>Einträge</th></tr></thead>
          <tbody>{rows.slice(0, 12).map((r) => <tr key={r.k}><td>{group === 'w' ? numDate(r.k) : monthName(r.k)}</td><td>{n1(r.a)} kg</td><td>{r.diff == null ? '–' : signed(r.diff, 'kg')}</td><td>{r.n}</td></tr>)}</tbody></table>
      </section>}
      <div className="cols wide-l">
        <section className="card pad">
          <div className="sec-head"><h2>Körpermaße</h2><select value={part} onChange={(e) => setPart(e.target.value as Part)} aria-label="Körpermaß wählen">{PARTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          {mp.length ? <LineChart name={PARTS.find(([k]) => k === part)![1]} unit="cm" points={mp.map((m) => ({ x: +fromKey(m.date), y: m[part]!, label: shortDate(m.date) }))} /> : <Empty title="Noch keine Werte" text="Miss am besten immer zur gleichen Tageszeit und an derselben Stelle." />}
          {meas.length > 0 && <div className="scroll"><table className="tbl"><thead><tr><th>Datum</th>{PARTS.map(([k, l]) => <th key={k}>{l}</th>)}<th /></tr></thead>
            <tbody>{[...meas].reverse().slice(0, 12).map((m) => <tr key={m.id}><td>{numDate(m.date)}</td>{PARTS.map(([k]) => <td key={k}>{m[k] == null ? '–' : n1(m[k]!)}</td>)}<td><button className="icon-btn" aria-label={`Maße vom ${numDate(m.date)} löschen`} onClick={() => toast('Maße gelöscht', update((d) => { d.measurements = d.measurements.filter((x) => x.id !== m.id); }))}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>}
        </section>
        <MeasureForm />
      </div>
      <Notes />
    </>
  );
}

function WeightForm() {
  const s = useApp();
  const [date, setDate] = useState(today());
  const [v, setV] = useState<number | null>(null);
  const old = s.weights[date];
  const bad = v != null && (Number.isNaN(v) || v < 25 || v > 400);
  return (
    <form className="card pad" onSubmit={(e) => {
      e.preventDefault(); if (v == null || bad) return;
      toast(`${n1(v)} kg eingetragen`, update((d) => { d.weights[date] = v; if (!Object.keys(d.weights).some((k) => k > date)) d.profile.weightKg = v; })); setV(null);
    }}>
      <h2>Gewicht eintragen</h2>
      <Field label="Datum"><input type="date" value={date} max={today()} required onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      <Field label="Gewicht" error={bad ? 'Bitte einen Wert zwischen 25 und 400 kg eingeben.' : undefined} hint={old ? `Bisher eingetragen: ${n1(old)} kg` : undefined}><NumInput value={v} onChange={setV} unit="kg" placeholder="z. B. 72,5" /></Field>
      <div className="row between gap">
        <button className="btn primary" disabled={v == null || bad || date > today()}>{old ? 'Überschreiben' : 'Speichern'}</button>
        {old != null && <button type="button" className="btn text danger" onClick={() => toast('Eintrag gelöscht', update((d) => { delete d.weights[date]; }))}>Löschen</button>}
      </div>
    </form>
  );
}

function MeasureForm() {
  const blank = { waist: null, hip: null, chest: null, arm: null, thigh: null };
  const [m, setM] = useState<Omit<Measurement, 'id' | 'date'>>(blank);
  const [date, setDate] = useState(today());
  const vals = Object.values(m), bad = vals.some((v) => v != null && (Number.isNaN(v) || v < 10 || v > 300));
  return (
    <form className="card pad" onSubmit={(e) => { e.preventDefault(); toast('Maße gespeichert', update((d) => { d.measurements.push({ ...m, id: uid(), date }); })); setM(blank); }}>
      <h2>Maße eintragen</h2>
      <Field label="Datum"><input type="date" value={date} max={today()} required onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      <div className="grid2">{PARTS.map(([k, l]) => <Field key={k} label={l}><NumInput value={m[k]} onChange={(v) => setM({ ...m, [k]: v })} unit="cm" /></Field>)}</div>
      {bad && <p className="err" role="alert">Bitte Werte zwischen 10 und 300 cm eingeben.</p>}
      <button className="btn primary" disabled={bad || vals.every((v) => v == null)}>Speichern</button>
    </form>
  );
}

function Notes() {
  const s = useApp();
  const [t, setT] = useState('');
  return (
    <section className="card pad">
      <h2>Persönliche Notizen</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; update((d) => { d.notes.unshift({ id: uid(), date: today(), text: t.trim() }); }); setT(''); }}>
        <Field label="Neue Notiz"><textarea rows={3} maxLength={2000} value={t} onChange={(e) => setT(e.target.value)} placeholder="Wie hast du geschlafen, wie war deine Energie, was hat gut geschmeckt?" /></Field>
        <button className="btn primary" disabled={!t.trim()}>Notiz speichern</button>
      </form>
      <ul className="notes">{s.notes.map((n) => <li key={n.id}><div><small>{numDate(n.date)}</small><p>{n.text}</p></div><button className="icon-btn" aria-label="Notiz löschen" onClick={() => toast('Notiz gelöscht', update((d) => { d.notes = d.notes.filter((x) => x.id !== n.id); }))}><Trash2 size={17} /></button></li>)}</ul>
    </section>
  );
}
