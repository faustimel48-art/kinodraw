"use client";
import { GalleryHorizontalEnd, Image as ImageIcon, CircleDashed, Clapperboard } from "lucide-react";
import { errorText } from "@/lib/hooks";
import { FORMATS } from "@/lib/strategy/data";
import { usePlanner } from "@/lib/strategy/store";
import type { EntryStatus, Format, IdeaStatus } from "@/lib/strategy/types";
import { toast } from "../ui";

export const FORMAT_ICON = { Carousel: GalleryHorizontalEnd, Reel: Clapperboard, Story: CircleDashed, "Static Post": ImageIcon };

export function PillarTag({ id, className = "" }: { id: string; className?: string }) {
  const p = usePlanner((s) => s.pillars.find((x) => x.id === id));
  return <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}><i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p?.color ?? "#d9c8c1" }} /><span className="truncate">{p?.name || "No pillar"}</span></span>;
}
export function FormatTag({ format }: { format: Format }) {
  const Icon = FORMAT_ICON[format];
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Icon size={14} />{format}</span>;
}
const TONE: Record<EntryStatus | IdeaStatus, string> = {
  Idea: "border border-line", New: "border border-line", Planned: "bg-cream border border-line", Scheduled: "bg-cream border border-line",
  "In Progress": "bg-blush border border-blush", Ready: "bg-roseink text-white border border-roseink", Published: "bg-mocha text-white border border-mocha", Used: "bg-mocha text-white border border-mocha",
};
export const StatusTag = ({ status }: { status: EntryStatus | IdeaStatus }) => <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] whitespace-nowrap ${TONE[status]}`}>{status}</span>;

export interface Filter { format: string; pillar: string; status: string }
export const NO_FILTER: Filter = { format: "", pillar: "", status: "" };
export const matches = (x: { format: string; pillarId: string; status: string }, f: Filter) => (!f.format || x.format === f.format) && (!f.pillar || x.pillarId === f.pillar) && (!f.status || x.status === f.status);
export function Filters({ value, onChange, statuses }: { value: Filter; onChange: (f: Filter) => void; statuses: string[] }) {
  const pillars = usePlanner((s) => s.pillars);
  const box = (k: keyof Filter, label: string, options: { id: string; label: string }[]) => (
    <select className="field max-md:flex-1 max-md:min-w-0 md:!w-auto" aria-label={`Filter by ${k}`} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })}>
      <option value="">{label}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
  const plain = (l: string[]) => l.map((x) => ({ id: x, label: x }));
  return (
    <div className="flex flex-wrap gap-2 max-md:w-full">
      {box("format", "All formats", plain(FORMATS))}
      {box("pillar", "All pillars", pillars.map((p) => ({ id: p.id, label: p.name })))}
      {box("status", "All statuses", plain(statuses))}
      {(value.format || value.pillar || value.status) && <button className="btn" onClick={() => onChange(NO_FILTER)}>Clear</button>}
    </div>
  );
}

export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { id: T; label: string }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => <button type="button" key={o.id} className="chip" aria-pressed={value.includes(o.id)} onClick={() => onChange(value.includes(o.id) ? value.filter((x) => x !== o.id) : [...value, o.id])}>{o.label}</button>)}
      </div>
    </div>
  );
}
export const asOptions = <T extends string>(l: readonly T[]) => l.map((id) => ({ id, label: id as string }));
/** Audience chips also show audiences that are not in the standard list. */
export const withOwn = (standard: string[], own: string[]) => asOptions([...new Set([...standard, ...own])]);

export const Empty = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl bg-cream px-6 py-10 md:px-10"><h2 className="text-2xl mb-2">{title}</h2><div className="text-soft max-w-[58ch]">{children}</div></div>
);

/** Runs a saving action and says so when the browser refuses. */
export async function attempt(fn: () => Promise<unknown>, done?: string) {
  try { await fn(); if (done) toast(done); return true; } catch (e) { toast(errorText(e), true); return false; }
}
