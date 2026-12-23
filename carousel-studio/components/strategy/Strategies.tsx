"use client";
import { ArrowLeft, CalendarPlus, Copy, Lightbulb, LoaderCircle, Pencil, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { errorText, useStatus } from "@/lib/hooks";
import { AUDIENCES, GOALS } from "@/lib/options";
import { FORMATS } from "@/lib/strategy/data";
import { dayName, monthOf, nextMonday, today } from "@/lib/strategy/dates";
import { addPosts, currentStrategy, duplicateStrategy, generateStrategy, remove, save, saveSettings, usePlanner } from "@/lib/strategy/store";
import type { Strategy, StrategyInput } from "@/lib/strategy/types";
import { Confirm, Modal, Select, toast } from "../ui";
import { asOptions, attempt, Chips, Empty, FormatTag, PillarTag, withOwn } from "./parts";
import { plannerUrl } from "./Planner";

export function Strategies() {
  const q = useSearchParams(), all = usePlanner((s) => s.strategies), current = usePlanner(currentStrategy);
  const open = all.find((s) => s.id === q.get("id"));
  if (q.get("new")) return <Generator from={all.find((s) => s.id === q.get("from"))} />;
  if (open) return <Detail s={open} isCurrent={open.id === current?.id} />;
  if (!all.length) return <Empty title="No strategy yet"><p className="mb-5">Choose a focus, how often you want to post and which pillars count. The AI turns it into weekly themes with ready-to-use posts.</p><Link href={plannerUrl("plans", { new: "1" })} className="btn btn-main">Create content plan</Link></Empty>;
  return (
    <ul className="divide-y divide-line">
      {all.map((s) => (
        <li key={s.id} className="py-5 flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="min-w-0 flex-1 basis-72">
            <Link href={plannerUrl("plans", { id: s.id })} className="font-serif font-semibold text-xl hover:underline underline-offset-4">{s.title}</Link>
            <p className="hint">From {dayName(s.input.start)}, {s.weeks.length} {s.weeks.length === 1 ? "week" : "weeks"}, {s.posts.length} posts{s.demo ? ", sample from demo mode" : ""}</p>
          </div>
          {s.id === current?.id ? <span className="rounded-full bg-blush px-3 py-1 text-[13px]">Current strategy</span> : <button className="btn" onClick={() => attempt(() => saveSettings({ strategyId: s.id }), "This is now your current strategy")}>Make current</button>}
          <Actions s={s} />
        </li>
      ))}
    </ul>
  );
}

function Actions({ s }: { s: Strategy }) {
  const router = useRouter(), [ask, setAsk] = useState(false);
  return (
    <div className="flex">
      <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${s.title}`} onClick={() => attempt(() => save("strategies", duplicateStrategy(s)), "Strategy duplicated")}><Copy size={16} /></button>
      <button className="btn btn-icon" title="Delete" aria-label={`Delete ${s.title}`} onClick={() => setAsk(true)}><Trash2 size={16} /></button>
      {ask && <Confirm title="Delete strategy?" text={`“${s.title}” will be gone for good. Posts already in the calendar or the library stay.`} action="Delete strategy" onClose={() => setAsk(false)} onYes={async () => { if (await attempt(() => remove("strategies", s.id), "Strategy deleted")) router.replace(plannerUrl("plans")); }} />}
    </div>
  );
}

function Generator({ from }: { from?: Strategy }) {
  const router = useRouter(), status = useStatus(), pillars = usePlanner((s) => s.pillars);
  const [i, setI] = useState<StrategyInput>(() => from ? { ...from.input, start: from.input.start < today() ? nextMonday() : from.input.start, pillarIds: from.input.pillarIds.filter((id) => pillars.some((p) => p.id === id)) }
    : { focus: "", audience: AUDIENCES, goal: "Lead Generation", perWeek: 3, weeks: 4, start: nextMonday(), formats: ["Carousel", "Reel", "Story"], pillarIds: pillars.map((p) => p.id), season: "" });
  const [busy, setBusy] = useState(false), [seconds, setSeconds] = useState(0), [error, setError] = useState("");
  const set = (p: Partial<StrategyInput>) => { setI((v) => ({ ...v, ...p })); setError(""); };
  useEffect(() => { if (!busy) return; const t = setInterval(() => setSeconds((s) => s + 1), 1000); return () => clearInterval(t); }, [busy]);
  const problem = i.focus.trim().length < 3 ? "Write what this plan should focus on." : !i.audience.length ? "Choose at least one audience." : !i.formats.length ? "Choose at least one format." : !i.pillarIds.length ? "Choose at least one content pillar." : !/^\d{4}-\d\d-\d\d$/.test(i.start) ? "Choose a start date." : "";
  async function go() {
    if (problem) return setError(problem);
    setBusy(true); setSeconds(0); setError("");
    try { const s = await generateStrategy({ ...i, focus: i.focus.trim(), season: i.season.trim() }); toast("Strategy saved"); router.replace(plannerUrl("plans", { id: s.id })); }
    catch (e) { setError(errorText(e)); setBusy(false); }
  }
  const total = i.perWeek * i.weeks;
  return (
    <form className="max-w-[940px]" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <h2 className="text-3xl mb-6">What should this plan achieve?</h2>
      <fieldset disabled={busy} className="grid gap-7">
        <label className="block"><span className="label">Campaign or monthly focus</span><textarea className="field text-lg" rows={3} maxLength={1000} autoFocus value={i.focus} onChange={(e) => set({ focus: e.target.value })} placeholder="PMU-Studios zeigen, warum ein schöner Feed ohne Website keine Buchungen bringt" /></label>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Select label="Main business goal" value={i.goal} options={GOALS} onChange={(goal) => set({ goal })} />
          <Select label="Posting frequency" value={String(i.perWeek)} options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: String(n), label: n === 7 ? "Every day" : `${n}× per week` }))} onChange={(v) => set({ perWeek: +v })} />
          <Select label="Length" value={String(i.weeks)} options={[1, 2, 3, 4].map((n) => ({ id: String(n), label: n === 1 ? "1 week" : `${n} weeks` }))} onChange={(v) => set({ weeks: +v })} />
          <label className="block"><span className="label">Start date</span><input type="date" className="field" value={i.start} onChange={(e) => set({ start: e.target.value })} /></label>
        </div>
        <Chips label="Preferred formats" options={asOptions(FORMATS)} value={i.formats} onChange={(formats) => set({ formats })} />
        {pillars.length ? <Chips label="Content pillars" options={pillars.map((p) => ({ id: p.id, label: p.name }))} value={i.pillarIds} onChange={(pillarIds) => set({ pillarIds })} />
          : <p>You need at least one content pillar first. <Link href={plannerUrl("pillars")} className="underline underline-offset-4">Go to Pillars</Link></p>}
        <Chips label="Target audience" options={withOwn(AUDIENCES, i.audience)} value={i.audience} onChange={(audience) => set({ audience })} />
        <label className="block"><span className="label">Seasonal focus or extra topic <span className="font-normal text-soft">(optional)</span></span><input className="field" maxLength={500} value={i.season} onChange={(e) => set({ season: e.target.value })} placeholder="Neujahr, Hochzeitssaison, Black Friday" /></label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-main !min-h-12 !px-6 !text-base">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}{busy ? "Planning your content" : `Generate ${total} ${total === 1 ? "post" : "posts"}`}</button>
          <span className="hint" aria-live="polite">{busy ? `${seconds} s. This can take a minute or two.` : status?.mode === "demo" && !error ? "Demo mode: you’ll get sample posts that don’t follow your focus." : ""}</span>
        </div>
        {error && <p role="alert" className="text-roseink font-semibold">{error}</p>}
      </fieldset>
    </form>
  );
}

function Detail({ s, isCurrent }: { s: Strategy; isCurrent: boolean }) {
  const open = s.posts.filter((p) => !p.added), [edit, setEdit] = useState(false), [busy, setBusy] = useState(false);
  const add = async (ids: string[], to: "calendar" | "library") => { setBusy(true); await attempt(() => addPosts(s, ids, to), `${ids.length} ${ids.length === 1 ? "post" : "posts"} added to the ${to}`); setBusy(false); };
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-5">
        <Link href={plannerUrl("plans")} className="inline-flex items-center gap-2 underline-offset-4 hover:underline"><ArrowLeft size={17} />All strategies</Link>
        <div className="flex items-center gap-1">
          {isCurrent ? <span className="rounded-full bg-blush px-3 py-1 text-[13px] mr-2">Current strategy</span> : <button className="btn mr-2" onClick={() => attempt(() => saveSettings({ strategyId: s.id }), "This is now your current strategy")}>Make current</button>}
          <button className="btn btn-icon" title="Edit" aria-label="Edit strategy" onClick={() => setEdit(true)}><Pencil size={16} /></button><Actions s={s} />
        </div>
      </div>
      <h2 className="text-3xl mb-3 max-w-[24ch] md:max-w-none">{s.title}</h2>
      {s.demo && <p className="mb-3"><span className="rounded bg-blush px-2 py-1 text-[13px]">Sample from demo mode</span></p>}
      <p className="max-w-[72ch] whitespace-pre-line mb-4">{s.summary}</p>
      <p className="hint mb-6">Focus: {s.input.focus}. Goal: {s.input.goal}. {s.input.perWeek}× per week from {dayName(s.input.start)}.{s.input.season ? ` Season: ${s.input.season}.` : ""}</p>
      <div className="flex flex-wrap gap-2 mb-10">
        {open.length > 0 ? <button className="btn btn-main" disabled={busy} onClick={() => add(open.map((p) => p.id), "calendar")}><CalendarPlus size={17} />Add {open.length === s.posts.length ? "all" : "remaining"} {open.length} to calendar</button>
          : <Link className="btn btn-main" href={plannerUrl("calendar", { month: monthOf(s.posts[0]?.date ?? s.input.start) })}>See the calendar</Link>}
        <Link className="btn" href={plannerUrl("plans", { new: "1", from: s.id })}><Sparkles size={16} />New plan with these settings</Link>
      </div>
      {s.weeks.map((w, wi) => {
        const posts = s.posts.filter((p) => p.week === wi);
        return (
          <section key={wi} className="grid lg:grid-cols-[230px_1fr] gap-x-10 gap-y-3 border-t border-line py-7">
            <div><p className="hint">Week {wi + 1}</p><h3 className="font-serif font-semibold text-xl leading-snug mb-1.5">{w.theme}</h3><p className="text-soft">{w.focus}</p></div>
            <ul className="grid gap-4">
              {!posts.length && <li className="text-soft">No posts left in this week.</li>}
              {posts.map((p) => (
                <li key={p.id} className="rounded-2xl border border-line p-5">
                  <p className="hint flex flex-wrap gap-x-4 gap-y-1 mb-1.5"><span>{dayName(p.date)}</span><FormatTag format={p.format} /><PillarTag id={p.pillarId} /></p>
                  <h4 className="font-semibold text-[17px]">{p.title}</h4>
                  <p className="font-serif italic text-[19px] leading-snug my-2">{p.hook}</p>
                  <p>{p.keyMessage}</p>
                  <p className="text-soft mt-2">{p.purpose}</p>
                  <p className="text-soft">CTA: {p.cta}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    {p.added ? <span className="hint">In your {p.added === "calendar" ? "calendar" : "idea library"}</span> : (
                      <>
                        <button className="btn" disabled={busy} onClick={() => add([p.id], "calendar")}><CalendarPlus size={16} />Add to calendar</button>
                        <button className="btn" disabled={busy} onClick={() => add([p.id], "library")}><Lightbulb size={16} />Save as idea</button>
                        <button className="btn btn-icon" title="Remove from plan" aria-label={`Remove ${p.title} from plan`} onClick={() => attempt(() => save("strategies", { ...s, posts: s.posts.filter((x) => x.id !== p.id) }))}><X size={17} /></button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {edit && <EditStrategy s={s} onClose={() => setEdit(false)} />}
    </>
  );
}

function EditStrategy({ s, onClose }: { s: Strategy; onClose: () => void }) {
  const [v, set] = useState({ title: s.title, summary: s.summary, weeks: s.weeks });
  const week = (i: number, p: Partial<Strategy["weeks"][0]>) => set({ ...v, weeks: v.weeks.map((w, j) => (j === i ? { ...w, ...p } : w)) });
  return (
    <Modal wide title="Edit strategy" onClose={onClose}>
      <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => save("strategies", { ...s, ...v, title: v.title.trim() || s.title }), "Strategy saved")) onClose(); }}>
        <label className="block"><span className="label">Title</span><input className="field text-lg" maxLength={200} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} /></label>
        <label className="block"><span className="label">Summary</span><textarea className="field" rows={5} maxLength={3000} value={v.summary} onChange={(e) => set({ ...v, summary: e.target.value })} /></label>
        {v.weeks.map((w, i) => (
          <div key={i} className="grid md:grid-cols-[240px_1fr] gap-3">
            <label className="block"><span className="label">Week {i + 1} theme</span><input className="field" maxLength={150} value={w.theme} onChange={(e) => week(i, { theme: e.target.value })} /></label>
            <label className="block"><span className="label">Focus</span><input className="field" maxLength={600} value={w.focus} onChange={(e) => week(i, { focus: e.target.value })} /></label>
          </div>
        ))}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-main">Save strategy</button></div>
      </form>
    </Modal>
  );
}
