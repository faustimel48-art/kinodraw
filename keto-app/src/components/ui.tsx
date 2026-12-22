import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { n0, n1, parseNum } from '../lib/format';
import type { Nutrition } from '../types';

export function Modal({ title, onClose, children, wide, hero }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; hero?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { if (!document.querySelector('dialog[open] ~ dialog[open], dialog[open]')) document.body.style.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-in">
        <button className="icon-btn modal-x" onClick={onClose} aria-label="Schließen"><X size={20} /></button>
        {hero}
        <div className="modal-body"><h2>{title}</h2>{children}</div>
      </div>
    </dialog>
  );
}

export function Confirm({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="row end"><button className="btn" onClick={onClose}>Abbrechen</button><button className="btn primary" onClick={() => { onYes(); onClose(); }}>{yes}</button></div>
    </Modal>
  );
}

export const MACROS = [
  { key: 'carbs', label: 'Kohlenhydrate', short: 'KH' },
  { key: 'protein', label: 'Eiweiß', short: 'Eiweiß' },
  { key: 'fat', label: 'Fett', short: 'Fett' },
] as const;

export const MacroLine = ({ n }: { n: Nutrition }) => (
  <span className="macro-line">
    {MACROS.map((m) => <span key={m.key}><i className={`dot ${m.key}`} />{n1(n[m.key])} g {m.short}</span>)}
  </span>
);

/** Anteil der Makros an den Kalorien. */
export function EnergySplit({ n }: { n: Nutrition }) {
  const parts = [n.carbs * 4, n.protein * 4, n.fat * 9];
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="split">
      <div className="split-bar">{MACROS.map((m, i) => <span key={m.key} className={m.key} style={{ width: `${(parts[i] / total) * 100}%` }} />)}</div>
      <div className="split-key">{MACROS.map((m, i) => <span key={m.key}><i className={`dot ${m.key}`} />{m.label} {n0((parts[i] / total) * 100)} %</span>)}</div>
    </div>
  );
}

export function Bar({ value, max, kind, limit }: { value: number; max: number; kind: string; limit?: boolean }) {
  const over = limit && value > max + 0.5;
  return <div className="bar"><span className={over ? 'over' : kind} style={{ width: `${Math.min(100, max ? (value / max) * 100 : 0)}%` }} /></div>;
}

export const Seg = <T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([v, l]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
  </div>
);

export function Stepper({ value, steps, onChange, format }: { value: number; steps: number[]; onChange: (v: number) => void; format: (v: number) => string }) {
  const lower = [...steps].reverse().find((s) => s < value), higher = steps.find((s) => s > value);
  return (
    <div className="stepper">
      <button type="button" disabled={lower == null} onClick={() => onChange(lower!)} aria-label="Weniger"><Minus size={16} /></button>
      <b>{format(value)}</b>
      <button type="button" disabled={higher == null} onClick={() => onChange(higher!)} aria-label="Mehr"><Plus size={16} /></button>
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}{error && <small className="err" role="alert">{error}</small>}</label>;
}

/** Zahlenfeld mit deutschem Komma. Meldet null bei leer, NaN bei ungültig. */
export function NumInput({ value, onChange, unit, ...rest }: { value: number | null; onChange: (v: number | null) => void; unit?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [t, setT] = useState(value == null || Number.isNaN(value) ? '' : String(value).replace('.', ','));
  useEffect(() => {
    if (Number.isNaN(value)) return;
    setT((cur) => (parseNum(cur) === value || (cur === '' && value == null) ? cur : value == null ? '' : String(value).replace('.', ',')));
  }, [value]);
  const bad = t.trim() !== '' && parseNum(t) == null;
  return (
    <span className={bad ? 'num bad' : 'num'}>
      <input {...rest} inputMode="decimal" value={t} aria-invalid={bad} onChange={(e) => { setT(e.target.value); const v = parseNum(e.target.value); onChange(e.target.value.trim() === '' ? null : v ?? NaN); }} />
      {unit && <em>{unit}</em>}
    </span>
  );
}

export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="empty"><b>{title}</b><p>{text}</p>{children}</div>
);
