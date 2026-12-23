"use client";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Modal, toast } from "@/components/ui";
import { errorText } from "@/lib/hooks";
import { formatOf } from "@/lib/repurpose/formats";
import { toCalendar } from "@/lib/repurpose/handoff";
import type { RepurposeProject } from "@/lib/repurpose/types";
import { addDays, dayName, today } from "@/lib/strategy/dates";
import type { Pillar } from "@/lib/strategy/types";
import { ICON } from "./shared";

/** Spreads the variations over the calendar. Every date can be moved. */
export function ScheduleDialog({ p, pillars, onClose }: { p: RepurposeProject; pillars: Pillar[]; onClose: () => void }) {
  const [start, setStart] = useState(addDays(today(), 1)), [gap, setGap] = useState(2);
  const [rows, setRows] = useState(() => p.variations.map((v) => ({ id: v.id, on: !v.links.some((l) => l.module === "calendar"), date: "", pillarId: v.pillarId || p.pillarId })));
  const [busy, setBusy] = useState(false), [done, setDone] = useState(0);
  const set = (id: string, x: Partial<(typeof rows)[number]>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...x } : r)));
  const chosen = rows.filter((r) => r.on);
  const dateOf = (id: string) => rows.find((r) => r.id === id)!.date || addDays(start, Math.max(0, chosen.findIndex((r) => r.id === id)) * gap);

  async function go() {
    setBusy(true);
    try {
      await toCalendar(p, chosen.map((r) => ({ v: p.variations.find((v) => v.id === r.id)!, date: dateOf(r.id), pillarId: pillars.some((x) => x.id === r.pillarId) ? r.pillarId : "" })));
      toast(`${chosen.length} ${chosen.length === 1 ? "post" : "posts"} added to the calendar`);
      setDone(chosen.length);
    } catch (e) { toast(errorText(e), true); }
    setBusy(false);
  }
  if (done) return (
    <Modal title="In your calendar" onClose={onClose}>
      <p className="mb-5">{done === 1 ? "The post is" : `${done} posts are`} planned, with caption, hook and call to action.</p>
      <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Stay here</button><Link href="/strategy?tab=calendar" className="btn btn-main">Open calendar</Link></div>
    </Modal>
  );
  return (
    <Modal title="Add to the content calendar" onClose={onClose} wide>
      <div className="flex flex-wrap gap-4 mb-5">
        <label className="block"><span className="label">First post</span><input type="date" className="field !w-44" required value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <label className="block"><span className="label">Then</span><select className="field !w-44" value={gap} onChange={(e) => setGap(+e.target.value)}><option value={1}>every day</option><option value={2}>every 2 days</option><option value={3}>every 3 days</option><option value={7}>every week</option><option value={0}>on the same day</option></select></label>
      </div>
      <ul className="border-t border-line max-h-[50vh] overflow-y-auto">
        {p.variations.map((v) => {
          const r = rows.find((x) => x.id === v.id)!, I = ICON[v.format];
          return (
            <li key={v.id} className="grid sm:grid-cols-[minmax(0,1fr)_200px_170px] items-center gap-3 py-3 border-b border-line">
              <label className="flex items-center gap-3 min-w-0"><input type="checkbox" className="w-4 h-4 shrink-0" checked={r.on} onChange={(e) => set(v.id, { on: e.target.checked })} /><I size={17} strokeWidth={1.7} className="text-roseink shrink-0" />
                <span className="min-w-0"><span className="block font-semibold truncate">{v.title}</span><span className="hint block truncate">{v.links.some((l) => l.module === "calendar") ? "Added before" : Object.values(v.sections[0]?.fields ?? {}).find(Boolean) ?? formatOf(v.format).label}</span></span></label>
              <select className="field" aria-label={`Pillar for ${v.title}`} disabled={!r.on} value={r.pillarId} onChange={(e) => set(v.id, { pillarId: e.target.value })}><option value="">No pillar</option>{pillars.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <input type="date" className="field" aria-label={`Date for ${v.title}, ${dayName(dateOf(v.id))}`} disabled={!r.on} value={r.on ? dateOf(v.id) : ""} onChange={(e) => set(v.id, { date: e.target.value })} />
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end gap-2 mt-5"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-main" disabled={!chosen.length || busy} onClick={go}>{busy && <LoaderCircle size={16} className="animate-spin" />}Add {chosen.length} to calendar</button></div>
    </Modal>
  );
}
