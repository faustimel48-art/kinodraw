import { useEffect, useRef, useState } from 'react';
import { n0, n1 } from '../lib/format';

export function Ring({ value, max, children, size = 208 }: { value: number; max: number; children: React.ReactNode; size?: number }) {
  const r = 88, c = 2 * Math.PI * r, p = Math.min(1, max ? value / max : 0);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r={r} className="ring-bg" />
        {p > 0 && <circle cx="100" cy="100" r={r} className="ring-fg" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 100 100)" />}
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function BarChart({ data, goal, unit, onPick }: { data: { key: string; label: string; value: number; active?: boolean }[]; goal: number | null; unit: string; onPick?: (k: string) => void }) {
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1) * 1.12;
  return (
    <div className="bars">
      <div className="bars-plot">
        {goal != null && <div className="goal" style={{ bottom: `${(goal / max) * 100}%` }}><span>{n0(goal)}</span></div>}
        {data.map((d) => (
          <button key={d.key} className={d.active ? 'on' : ''} onClick={() => onPick?.(d.key)} aria-label={`${d.label}: ${n0(d.value)} ${unit}`}>
            <em>{d.value ? n0(d.value) : ''}</em><i style={{ height: `${(d.value / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="bars-x">{data.map((d) => <span key={d.key} className={d.active ? 'on' : ''}>{d.label}</span>)}</div>
    </div>
  );
}

export interface Point { x: number; y: number; label: string }
export function LineChart({ points, unit, name }: { points: Point[]; unit: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hi, setHi] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const H = 240, L = 40, R = 14, T = 16, B = 28;
  const ys = points.map((p) => p.y);
  let lo = Math.min(...ys), up = Math.max(...ys);
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => (up - lo + s) / s <= 5) ?? 100;
  lo = Math.floor((lo - step * 0.3) / step) * step; up = Math.ceil((up + step * 0.3) / step) * step;
  const x0 = points[0].x, x1 = points.at(-1)!.x;
  const X = (v: number) => (x1 === x0 ? (L + w - R) / 2 : L + ((v - x0) / (x1 - x0)) * (w - L - R));
  const Y = (v: number) => T + (1 - (v - lo) / (up - lo)) * (H - T - B);
  const ticks = Array.from({ length: Math.round((up - lo) / step) + 1 }, (_, i) => lo + i * step);
  const near = (px: number) => points.reduce((b, p, i) => (Math.abs(X(p.x) - px) < Math.abs(X(points[b].x) - px) ? i : b), 0);
  const h = hi == null ? null : points[Math.min(hi, points.length - 1)];
  return (
    <div className="line" ref={box} onPointerMove={(e) => setHi(near(e.clientX - box.current!.getBoundingClientRect().left))} onPointerLeave={() => setHi(null)}>
      <svg width={w} height={H} role="img" aria-label={`${name}: von ${n1(ys[0])} ${unit} (${points[0].label}) bis ${n1(ys.at(-1)!)} ${unit} (${points.at(-1)!.label})`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} className="grid" /><text x={L - 8} y={Y(t) + 4} textAnchor="end">{n1(t)}</text></g>)}
        {h && <line x1={X(h.x)} x2={X(h.x)} y1={T} y2={H - B} className="cross" />}
        <polyline points={points.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} className="path" />
        {points.length <= 45 && points.map((p) => <circle key={p.x} cx={X(p.x)} cy={Y(p.y)} r="4" className="pt" />)}
        {h && <circle cx={X(h.x)} cy={Y(h.y)} r="6" className="pt hi" />}
        <text x={points.length > 1 ? L : X(x0)} y={H - 6} textAnchor={points.length > 1 ? 'start' : 'middle'}>{points[0].label}</text>
        {points.length > 1 && <text x={w - R} y={H - 6} textAnchor="end">{points.at(-1)!.label}</text>}
      </svg>
      {h && <div className="tip" style={{ left: Math.min(Math.max(X(h.x), 60), w - 60), top: Math.max(0, Y(h.y) - 58) }}><b>{n1(h.y)} {unit}</b>{h.label}</div>}
    </div>
  );
}
