"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useBrand } from "@/lib/hooks";
import { CATEGORIES, FORMATS, LENGTHS, REEL_GOALS, REEL_STATUSES } from "@/lib/reel/options";
import { useList } from "@/lib/reel/store";
import { hasScript } from "@/lib/reel/text";
import { IdeaCard } from "./Ideas";
import { asOptions, Chips } from "./parts";
import { ReelRow } from "./ReelRow";

const SHOW = [{ id: "all", label: "All reels" }, { id: "scripts", label: "Saved scripts" }, { id: "ideas", label: "Ideas" }];
/** In production: everything that is neither finished nor published. */
export const isPlanned = (s: string) => s !== "Completed" && s !== "Published";

export function ReelLibrary() {
  const reels = useList("reels"), ideas = useList("ideas"), brand = useBrand(), router = useRouter(), url = useSearchParams();
  const [f, setF] = useState({ category: "", goal: "", length: "", format: "", q: "" });
  const show = url.get("show") ?? "all", status = url.get("status") ?? "";
  if (!reels.list || !ideas.list || !brand) return null;
  const go = (s: string, st: string) => router.replace(`/reels/library?${new URLSearchParams({ show: s, ...(st && { status: st }) })}`);
  const fits = (x: { category: string; goal: string; length: number; format: string }, text: string) =>
    (!f.category || x.category === f.category) && (!f.goal || x.goal === f.goal) && (!f.length || String(x.length) === f.length) && (!f.format || x.format === f.format) && text.toLowerCase().includes(f.q.trim().toLowerCase());
  const list = reels.list.filter((r) => (show !== "scripts" || hasScript(r)) && (!status || (status === "Planned" ? isPlanned(r.status) : r.status === status)) && fits(r.brief, `${r.title} ${r.brief.topic} ${r.scenes.map((s) => s.spoken).join(" ")}`));
  const ideaList = ideas.list.filter((i) => fits(i, `${i.title} ${i.hook} ${i.problem}`));
  const none = show === "ideas" ? !ideaList.length : !list.length, any = show === "ideas" ? ideas.list.length : reels.list.length;
  const filter = (k: "category" | "goal" | "length" | "format", label: string, options: { id: string; label: string }[]) => (
    <select className="field" aria-label={label} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">{label}: all</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-7"><h1 className="text-4xl">My Reel Projects</h1><Link href="/reels/new" className="btn btn-main">Create New Reel</Link></div>
      <div className="mb-4"><Chips label="Show" options={SHOW} value={[show]} onChange={(s) => go(s, s === "ideas" ? "" : status)} /></div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 mb-6">
        {filter("category", "Category", asOptions(CATEGORIES))}{filter("goal", "Goal", asOptions(REEL_GOALS))}
        {filter("length", "Length", LENGTHS.map((l) => ({ id: String(l), label: `${l} seconds` })))}{filter("format", "Format", FORMATS)}
        <select className="field" aria-label="Status" disabled={show === "ideas"} value={status} onChange={(e) => go(show, e.target.value)}><option value="">Status: all</option><option value="Planned">Planned (in progress)</option>{REEL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <input type="search" className="field" placeholder="Search" aria-label="Search reels" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
      </div>
      {none && <p className="text-soft">{any ? "Nothing matches. Try other filters." : show === "ideas" ? "No ideas saved yet. Generate some under Ideas." : "Nothing here yet. Your first reel will be saved here automatically."}</p>}
      <ul className="divide-y divide-line">{show === "ideas" ? ideaList.map((i) => <IdeaCard key={i.id} idea={i} brand={brand} onChange={ideas.reload} />) : list.map((r) => <ReelRow key={r.id} r={r} onChange={reels.reload} />)}</ul>
    </>
  );
}
