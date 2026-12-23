/** Calendar days are plain YYYY-MM-DD strings in local time, so a post never slips to another day. */
const two = (n: number) => String(n).padStart(2, "0");
export const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromDay = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const today = () => toDay(new Date());
export const addDays = (s: string, n: number) => { const d = fromDay(s); d.setDate(d.getDate() + n); return toDay(d); };
/** 0 = Monday */
export const weekday = (s: string) => (fromDay(s).getDay() + 6) % 7;
export const nextMonday = () => addDays(today(), 7 - weekday(today()));
export const monthOf = (s: string) => s.slice(0, 7);
export const addMonths = (month: string, n: number) => { const [y, m] = month.split("-").map(Number); return monthOf(toDay(new Date(y, m - 1 + n, 1))); };
/** Whole weeks, Monday to Sunday, that cover the month. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`, start = addDays(first, -weekday(first)), last = addDays(`${addMonths(month, 1)}-01`, -1);
  const out: string[] = [];
  for (let d = start; d <= last || out.length % 7; d = addDays(d, 1)) out.push(d);
  return out;
}
export const monthName = (month: string) => fromDay(`${month}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
export const dayName = (s: string) => fromDay(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** Spreads the posts of each week evenly, starting on the first day of the plan. */
export const postDate = (start: string, perWeek: number, i: number) =>
  addDays(start, Math.floor(i / perWeek) * 7 + Math.floor(((i % perWeek) * 7) / perWeek));
