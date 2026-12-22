const pad = (n: number) => String(n).padStart(2, '0');

/** Datumsschlüssel in Ortszeit (JJJJ-MM-TT). */
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => toKey(new Date());
export const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
export const mondayOf = (k: string) => addDays(k, -((fromKey(k).getDay() + 6) % 7));
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

const df = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('de-DE', o); return (k: string) => f.format(fromKey(k)); };
export const longDate = df({ weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = df({ day: 'numeric', month: 'short' });
export const numDate = df({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const weekday = df({ weekday: 'short' });
export const weekdayLong = df({ weekday: 'long' });
export const monthName = df({ month: 'long', year: 'numeric' });

export const n0 = (n: number) => Math.round(n).toLocaleString('de-DE');
export const n1 = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export const euro = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Akzeptiert deutsches Komma; leere oder ungültige Eingabe ergibt null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}
