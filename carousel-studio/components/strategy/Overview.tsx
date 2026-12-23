"use client";
import { CalendarDays, List, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FORMATS } from "@/lib/strategy/data";
import { dayName, monthName, monthOf, today } from "@/lib/strategy/dates";
import { askAssistant, currentStrategy, saveSettings, usePlanner } from "@/lib/strategy/store";
import { attempt, FormatTag, PillarTag, StatusTag } from "./parts";
import { plannerUrl } from "./Planner";

function Bar({ label, n, max, color }: { label: React.ReactNode; n: number; max: number; color: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,178px)_1fr_28px] items-center gap-3 py-1.5">
      <span className="min-w-0 truncate">{label}</span>
      <span className="h-2.5 rounded-full bg-cream overflow-hidden"><i className="block h-full rounded-full" style={{ width: `${max ? (n / max) * 100 : 0}%`, background: color }} /></span>
      <span className="text-right tabular-nums">{n}</span>
    </li>
  );
}

export function Overview() {
  const s = usePlanner(), router = useRouter(), now = today(), month = monthOf(now);
  const [goal, setGoal] = useState(String(s.settings.monthlyGoal));
  const mine = s.entries.filter((e) => monthOf(e.date) === month), published = mine.filter((e) => e.status === "Published").length;
  const planned = mine.filter((e) => e.status !== "Published" && e.status !== "Idea").length;
  const { monthlyGoal } = s.settings, strategy = currentStrategy(s);
  const next = s.entries.filter((e) => e.date >= now && e.status !== "Published").slice(0, 6), late = s.entries.filter((e) => e.date < now && e.status !== "Published" && e.status !== "Idea");
  const byFormat = FORMATS.map((f) => mine.filter((e) => e.format === f).length), byPillar = s.pillars.map((p) => mine.filter((e) => e.pillarId === p.id).length);
  const neglected = mine.length ? s.pillars.filter((_, i) => !byPillar[i]) : [];
  const share = (n: number) => `${Math.min(100, monthlyGoal ? (n / monthlyGoal) * 100 : 0)}%`;
  const ask = (q: string) => { askAssistant(q); router.push(plannerUrl("assistant")); };
  const saveGoal = () => { const n = Math.round(Number(goal)); if (n >= 1 && n <= 99) { if (n !== monthlyGoal) attempt(() => saveSettings({ monthlyGoal: n }), "Monthly goal saved"); setGoal(String(n)); } else setGoal(String(monthlyGoal)); };

  return (
    <div className="grid lg:grid-cols-[1.35fr_1fr] gap-x-14 gap-y-12">
      <section className="lg:col-span-2 rounded-2xl bg-cream p-6 md:p-8 grid lg:grid-cols-[1.35fr_1fr] gap-x-14 gap-y-8">
        <div>
          <p className="hint mb-1">Current strategy</p>
          {strategy ? (
            <>
              <h2 className="text-3xl mb-3">{strategy.title}</h2>
              <p className="line-clamp-4 max-w-[62ch] mb-4">{strategy.summary}</p>
              <Link href={plannerUrl("plans", { id: strategy.id })} className="underline underline-offset-4">Open strategy</Link>
            </>
          ) : (
            <>
              <h2 className="text-3xl mb-3">No plan yet. Let’s change that.</h2>
              <p className="max-w-[56ch] mb-5">Name one focus for the month. You get weekly themes and finished post ideas with hooks and calls to action.</p>
              <Link href={plannerUrl("plans", { new: "1" })} className="btn btn-main"><Sparkles size={17} />Create content plan</Link>
            </>
          )}
        </div>
        <div>
          <p className="hint mb-1">{monthName(month)}</p>
          <p className="font-serif font-semibold text-5xl leading-none mb-3">{published} <span className="text-2xl font-normal text-soft">of {monthlyGoal} published</span></p>
          <div className="h-3 rounded-full bg-white flex overflow-hidden mb-3" role="img" aria-label={`${published} published and ${planned} planned of ${monthlyGoal}`}><i className="bg-mocha" style={{ width: share(published) }} /><i className="bg-rose" style={{ width: share(planned) }} /></div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span><b>{planned}</b> planned</span><span><b>{published}</b> published</span>
            <label className="flex items-center gap-2 ml-auto">Monthly goal<input type="number" min={1} max={99} className="field !w-18" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={saveGoal} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></label>
          </div>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-2xl">Upcoming content</h2>
          <div className="flex gap-2"><Link href={plannerUrl("calendar", { view: "month" })} className="btn"><CalendarDays size={16} />Calendar</Link><Link href={plannerUrl("calendar", { view: "list" })} className="btn"><List size={16} />List</Link></div>
        </div>
        {late.length > 0 && <p className="mb-2 text-roseink"><Link href={plannerUrl("calendar", { view: "list", month: monthOf(late[0].date) })} className="underline underline-offset-4">{late.length} {late.length === 1 ? "post is" : "posts are"} past the planned date</Link> and not published yet.</p>}
        {next.length ? (
          <ul className="divide-y divide-line">
            {next.map((e) => (
              <li key={e.id}><Link href={plannerUrl("overview", { entry: e.id })} className="grid grid-cols-[92px_1fr_auto] gap-3 items-center py-3 group">
                <span className="text-soft">{e.date === now ? "Today" : dayName(e.date)}</span>
                <span className="min-w-0"><span className="block font-semibold truncate group-hover:underline underline-offset-4">{e.title}</span><span className="hint flex gap-3 min-w-0"><FormatTag format={e.format} /><PillarTag id={e.pillarId} /></span></span>
                <StatusTag status={e.status} />
              </Link></li>
            ))}
          </ul>
        ) : <p className="text-soft">Nothing is scheduled from today on. Create a plan, or take something from your <Link href={plannerUrl("ideas")} className="underline underline-offset-4">idea library</Link>.</p>}
      </section>

      <div className="grid gap-10 content-start">
        <section>
          <h2 className="text-2xl mb-3">Formats this month</h2>
          <ul>{FORMATS.map((f, i) => <Bar key={f} label={<FormatTag format={f} />} n={byFormat[i]} max={Math.max(...byFormat)} color="var(--color-rose)" />)}</ul>
        </section>
        <section>
          <div className="flex items-baseline justify-between mb-3"><h2 className="text-2xl">Content pillars</h2><Link href={plannerUrl("pillars")} className="underline underline-offset-4">Edit</Link></div>
          {s.pillars.length ? <ul>{s.pillars.map((p, i) => <Bar key={p.id} label={p.name} n={byPillar[i]} max={Math.max(...byPillar)} color={p.color} />)}</ul> : <p className="text-soft">No pillars yet.</p>}
          {neglected.length > 0 && <p className="mt-3 text-soft">Nothing this month for {neglected.map((p) => p.name).join(", ")}.</p>}
          {s.pillars.length > 0 && <button className="btn mt-4" onClick={() => ask(neglected.length ? "Which content pillars am I neglecting? Suggest posts that close the gap." : "Improve this month's content mix.")}><Sparkles size={16} />{neglected.length ? "Close the gap" : "Improve this month’s mix"}</button>}
        </section>
      </div>
    </div>
  );
}
