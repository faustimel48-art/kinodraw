"use client";
import { CheckCheck, ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ENTRY_STATUSES } from "@/lib/strategy/data";
import { addMonths, dayName, monthGrid, monthName, monthOf, today } from "@/lib/strategy/dates";
import { duplicate, publish, remove, save, usePlanner } from "@/lib/strategy/store";
import type { Entry, EntryStatus } from "@/lib/strategy/types";
import { Confirm } from "../ui";
import { attempt, Empty, Filters, FORMAT_ICON, FormatTag, matches, NO_FILTER, PillarTag } from "./parts";
import { plannerUrl } from "./Planner";
import { StudioActions } from "./StudioActions";

export function Calendar() {
  const q = useSearchParams(), router = useRouter(), all = usePlanner((s) => s.entries), now = today();
  const linked = all.find((e) => e.id === q.get("entry"));
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get("month") ?? "") ? q.get("month")! : linked ? monthOf(linked.date) : monthOf(now);
  const list = q.get("view") === "list";
  const [filter, setFilter] = useState(NO_FILTER), [day, setDay] = useState(now);
  const show = (p: Record<string, string>) => router.replace(plannerUrl("calendar", { view: list ? "list" : "month", month, ...p }));
  const link = (p: Record<string, string>) => plannerUrl("calendar", { view: list ? "list" : "month", month, ...p });
  const visible = all.filter((e) => matches(e, filter)), inMonth = visible.filter((e) => monthOf(e.date) === month);
  const filtered = Object.values(filter).some(Boolean);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-1">
          <button className="btn btn-icon" aria-label="Previous month" onClick={() => show({ month: addMonths(month, -1) })}><ChevronLeft size={19} /></button>
          <h2 className="text-2xl min-w-[180px] text-center" aria-live="polite">{monthName(month)}</h2>
          <button className="btn btn-icon" aria-label="Next month" onClick={() => show({ month: addMonths(month, 1) })}><ChevronRight size={19} /></button>
          {month !== monthOf(now) && <button className="btn ml-1" onClick={() => show({ month: monthOf(now) })}>Today</button>}
        </div>
        <div className="flex rounded-lg bg-cream p-1" role="group" aria-label="View">
          {[["month", "Calendar"], ["list", "List"]].map(([v, label]) => <button key={v} aria-pressed={list === (v === "list")} onClick={() => show({ view: v })} className="px-4 py-1 rounded-md text-sm font-semibold aria-pressed:bg-white aria-pressed:shadow-sm">{label}</button>)}
        </div>
        <div className="md:ml-auto max-md:w-full"><Filters value={filter} onChange={setFilter} statuses={ENTRY_STATUSES} /></div>
      </div>
      {list ? (
        inMonth.length ? <ul className="divide-y divide-line">{inMonth.map((e) => <Row key={e.id} e={e} href={link({ entry: e.id })} />)}</ul>
          : <Empty title={filtered ? "Nothing matches these filters" : `${monthName(month)} is empty`}>{filtered ? "Change or clear the filters." : <>Create a content plan or <Link className="underline underline-offset-4" href={link({ entry: "new", date: month === monthOf(now) ? now : `${month}-01` })}>add a single entry</Link>.</>}</Empty>
      ) : (
        <Month month={month} entries={visible} day={day} setDay={setDay} link={link} />
      )}
    </>
  );
}

function Month({ month, entries, day, setDay, link }: { month: string; entries: Entry[]; day: string; setDay: (d: string) => void; link: (p: Record<string, string>) => string }) {
  const [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState("");
  const pillars = usePlanner((s) => s.pillars), now = today(), days = monthGrid(month);
  const chosen = days.includes(day) ? day : `${month}-01`, here = entries.filter((e) => e.date === chosen);
  async function drop(date: string) {
    const e = entries.find((x) => x.id === drag);
    setDrag(null); setOver("");
    if (e && e.date !== date) await attempt(() => save("entries", { ...e, date }), `Moved to ${dayName(date)}`);
  }
  return (
    <>
      <div className="grid grid-cols-7 text-soft text-[13px] mb-1">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="px-2 max-md:text-center max-md:px-0">{d}</span>)}</div>
      <div className="grid grid-cols-7 rounded-2xl border border-line overflow-hidden bg-line gap-px">
        {days.map((d) => {
          const items = entries.filter((e) => e.date === d), n = Number(d.slice(8));
          return (
            <div key={d} data-day={d} className={`group relative min-h-14 md:min-h-32 p-1 md:p-1.5 ${over === d && drag ? "bg-blush" : monthOf(d) === month ? "bg-white" : "bg-cream text-soft"} ${d === chosen ? "max-md:shadow-[inset_0_0_0_2px_var(--color-mocha)]" : ""}`}
              onDragOver={(e) => { if (drag) { e.preventDefault(); if (over !== d) setOver(d); } }} onDrop={(e) => { e.preventDefault(); drop(d); }}>
              <button className="md:hidden absolute inset-0 z-10" aria-label={`${dayName(d)}, ${items.length} posts`} aria-pressed={d === chosen} onClick={() => setDay(d)} />
              <div className="flex items-center justify-between max-md:justify-center">
                <span className={`text-[13px] w-6 h-6 grid place-items-center rounded-full ${d === now ? "bg-mocha text-white font-semibold" : ""}`}>{n}</span>
                <Link href={link({ entry: "new", date: d })} aria-label={`Add entry on ${dayName(d)}`} className="max-md:hidden w-6 h-6 grid place-items-center rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-blush"><Plus size={15} /></Link>
              </div>
              <div className="md:hidden flex flex-wrap justify-center gap-1 mt-1">{items.slice(0, 4).map((e) => <i key={e.id} className="w-2 h-2 rounded-full" style={{ background: pillars.find((p) => p.id === e.pillarId)?.color ?? "#d9c8c1" }} />)}</div>
              <div className="max-md:hidden grid gap-1 mt-1">
                {items.map((e) => {
                  const Icon = FORMAT_ICON[e.format];
                  return (
                    <Link key={e.id} href={link({ entry: e.id })} draggable title={`${e.title} (${e.format}, ${e.status})`}
                      onDragStart={(ev) => { setDrag(e.id); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", e.title); }} onDragEnd={() => { setDrag(null); setOver(""); }}
                      className={`block rounded-md bg-cream border-l-4 px-2 py-1 text-[12.5px] leading-snug text-mocha hover:bg-blush ${drag === e.id ? "opacity-40" : ""}`} style={{ borderColor: pillars.find((p) => p.id === e.pillarId)?.color ?? "#d9c8c1" }}>
                      <span className="line-clamp-2">{e.title}</span>
                      <span className="flex items-center gap-1 text-soft text-[11.5px]"><Icon size={12} />{e.status}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="hint mt-3 max-md:hidden">Drag a post to another day to move it.</p>
      <section className="md:hidden mt-6" aria-label="Selected day">
        <div className="flex items-center justify-between mb-1"><h2 className="text-xl">{dayName(chosen)}</h2><Link href={link({ entry: "new", date: chosen })} className="btn"><Plus size={16} />Add</Link></div>
        {here.length ? <ul className="divide-y divide-line">{here.map((e) => <Row key={e.id} e={e} href={link({ entry: e.id })} noDate />)}</ul> : <p className="text-soft">Nothing planned.</p>}
      </section>
    </>
  );
}

function Row({ e, href, noDate }: { e: Entry; href: string; noDate?: boolean }) {
  const [ask, setAsk] = useState(false);
  return (
    <li className="py-4 flex flex-wrap items-center gap-x-5 gap-y-2">
      {!noDate && <span className="w-24 text-soft">{dayName(e.date)}</span>}
      <div className="min-w-0 flex-1 basis-60">
        <Link href={href} className="font-serif font-semibold text-lg leading-snug hover:underline underline-offset-4">{e.title}</Link>
        {e.hook && <p className="text-soft line-clamp-1">{e.hook}</p>}
        <p className="hint flex gap-4 mt-0.5"><FormatTag format={e.format} /><PillarTag id={e.pillarId} /></p>
      </div>
      <select className="field !w-34" aria-label={`Status of ${e.title}`} value={e.status} onChange={(ev) => { const status = ev.target.value as EntryStatus; attempt(() => (status === "Published" ? publish(e) : save("entries", { ...e, status }))); }}>{ENTRY_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      <div className="flex">
        <StudioActions type="entry" item={e} compact />
        <button className="btn btn-icon" disabled={e.status === "Published"} title="Mark as Published" aria-label={`Mark as Published: ${e.title}`} onClick={() => attempt(() => publish(e), "Marked as published")}><CheckCheck size={17} /></button>
        <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${e.title}`} onClick={() => attempt(() => save("entries", { ...duplicate(e), status: e.status === "Published" ? "Planned" : e.status }), "Duplicated")}><Copy size={16} /></button>
        <button className="btn btn-icon" title="Delete" aria-label={`Delete ${e.title}`} onClick={() => setAsk(true)}><Trash2 size={16} /></button>
      </div>
      {ask && <Confirm title="Delete entry?" text={`“${e.title}” leaves the calendar for good. A carousel or reel made from it stays.`} action="Delete entry" onClose={() => setAsk(false)} onYes={() => attempt(() => remove("entries", e.id), "Entry deleted")} />}
    </li>
  );
}
