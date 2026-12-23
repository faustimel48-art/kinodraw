"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { today } from "@/lib/strategy/dates";
import { loadPlanner, usePlanner } from "@/lib/strategy/store";
import { Assistant } from "./Assistant";
import { Calendar } from "./Calendar";
import { ContentDialog } from "./ContentDialog";
import { Ideas } from "./Ideas";
import { Overview } from "./Overview";
import { Pillars } from "./Pillars";
import { Strategies } from "./Strategies";

const TABS = [
  { id: "overview", label: "Overview", view: Overview },
  { id: "calendar", label: "Calendar", view: Calendar },
  { id: "plans", label: "Strategies", view: Strategies },
  { id: "ideas", label: "Ideas", view: Ideas },
  { id: "pillars", label: "Pillars", view: Pillars },
  { id: "assistant", label: "Assistant", view: Assistant },
];

/** Address of a planner view. Open dialogs are part of the address too, so the studios can link straight to an entry. */
export const plannerUrl = (tab: string, extra: Record<string, string> = {}) => `/strategy?${new URLSearchParams({ tab, ...extra })}`;

export function Planner() {
  const phase = usePlanner((s) => s.phase), q = useSearchParams(), router = useRouter();
  const tab = TABS.find((t) => t.id === q.get("tab")) ?? TABS[0], View = tab.view;
  // The studios change entries too, so what is still in memory from the last visit is not shown.
  const [fresh, setFresh] = useState(false);
  useEffect(() => { loadPlanner().then(() => setFresh(true)); }, []);
  const entry = q.get("entry"), idea = q.get("idea");
  const keep = () => { const p = Object.fromEntries(q); delete p.entry; delete p.idea; delete p.date; delete p.tab; return p; };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-4xl">Content Strategy</h1>
        <div className="flex gap-2">
          <Link href={plannerUrl("calendar", { entry: "new", date: today() })} className="btn">New entry</Link>
          <Link href={plannerUrl("plans", { new: "1" })} className="btn btn-main">Create content plan</Link>
        </div>
      </div>
      <nav aria-label="Content Strategy" className="flex gap-1 border-b border-line mb-8 overflow-x-auto max-md:-mx-5 max-md:px-3">
        {TABS.map((t) => (
          <Link key={t.id} href={plannerUrl(t.id)} aria-current={t === tab ? "page" : undefined}
            className={`px-3 py-2.5 whitespace-nowrap border-b-2 -mb-px ${t === tab ? "border-mocha font-semibold" : "border-transparent text-soft hover:text-mocha"}`}>{t.label}</Link>
        ))}
      </nav>
      {!fresh || phase === "loading" ? (
        <div role="status" aria-label="Loading your content strategy" className="grid gap-4 animate-pulse"><div className="h-28 rounded-2xl bg-cream" /><div className="h-64 rounded-2xl bg-cream" /></div>
      ) : phase === "error" ? (
        <div role="alert" className="rounded-2xl bg-cream p-8"><h2 className="text-2xl mb-2">Your content strategy couldn’t be loaded</h2><p className="text-soft mb-5">Nothing was deleted. The browser didn’t hand over the saved data. Close other tabs of this app and try again.</p>
          <button className="btn btn-main" onClick={() => { usePlanner.setState({ phase: "loading" }); loadPlanner(); }}>Try again</button></div>
      ) : (
        <>
          <View />
          {(entry || idea) && <ContentDialog key={entry ?? idea} kind={entry ? "entries" : "ideas"} id={(entry ?? idea)!} date={q.get("date") ?? today()} onClose={() => router.replace(plannerUrl(tab.id, keep()))} />}
        </>
      )}
    </>
  );
}
