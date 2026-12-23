"use client";
import { useCallback, useEffect, useState } from "react";
import { store } from "@/lib/platform";
import { getBrand } from "@/lib/storage";
import { api } from "@/lib/platform";
import { DEFAULT_PILLARS } from "../strategy/data";
import { loadPlanner, newContent, newEntry, newIdea, save, usePlanner } from "../strategy/store";
import { uid } from "../types";
import { toContent } from "./handoff";
import { COLLECTIONS } from "./options";
import type { Context, Request, Result } from "./tasks";
import type { Chat, Collection, Item, Run, RunKind, Target, Theme } from "./types";

type Row = Item | Collection | Theme;
const LAB = "hooklab", RUNS = "hookruns", KEEP_RUNS = 60;
const newest = <T extends { updatedAt: number }>(a: T, b: T) => b.updatedAt - a.updatedAt;

export const newId = () => uid() + uid();
export const getItem = async (id: string) => { const r = await store.get<Row>(LAB, id); return r?.type === "item" ? r : undefined; };
export const saveItem = async (i: Item) => { const v = { ...i, updatedAt: Date.now() }; await store.put(LAB, v.id, v); return v; };
export const deleteRow = (id: string) => store.del(LAB, id);
export const saveTheme = (text: string, source: string) => { const now = Date.now(), id = newId(); return store.put(LAB, id, { id, type: "theme", text, source, createdAt: now, updatedAt: now } satisfies Theme); };
export const saveCollection = async (c: { id?: string; name: string; hidden?: boolean }) => {
  const now = Date.now(), id = c.id ?? newId();
  await store.put(LAB, id, { id, type: "collection", name: c.name, hidden: c.hidden, createdAt: now, updatedAt: now } satisfies Collection);
  return id;
};
export const duplicateItem = (i: Item) => {
  const now = Date.now();
  return saveItem({ ...structuredClone(i), id: newId(), title: `${i.title} (copy)`, used: false, sent: [], createdAt: now, updatedAt: now });
};
/** Remembers that an item was sent to another module; that also counts as used. */
export async function markSent(id: string, to: Target) {
  const i = await getItem(id);
  if (i) await saveItem({ ...i, used: true, sent: [...i.sent.filter((s) => s.to !== to), { to, at: Date.now() }] });
}

/** The suggested collections exist until they are renamed or removed; only that is stored. */
const SUGGESTED: Collection[] = COLLECTIONS.map((name) => ({ id: `c-${name.toLowerCase().replace(/\W+/g, "-")}`, type: "collection", name, createdAt: 0, updatedAt: 0 }));

export interface Library { items: Item[]; collections: Collection[]; themes: Theme[] }
export async function loadLibrary(): Promise<Library> {
  const rows = await store.getAll<Row>(LAB);
  const own = rows.filter((r) => r.type === "collection");
  return {
    items: rows.filter((r) => r.type === "item").sort((a, b) => b.createdAt - a.createdAt),
    collections: [...SUGGESTED.filter((s) => !own.some((o) => o.id === s.id)), ...own.filter((o) => !o.hidden)].sort((a, b) => a.name.localeCompare(b.name)),
    themes: rows.filter((r) => r.type === "theme").sort(newest),
  };
}
export async function deleteCollection(c: Collection) {
  const { items } = await loadLibrary();
  for (const i of items) if (i.collections.includes(c.id)) await saveItem({ ...i, collections: i.collections.filter((x) => x !== c.id) });
  if (SUGGESTED.some((s) => s.id === c.id)) await saveCollection({ ...c, hidden: true }); else await deleteRow(c.id);
}

function useLoad<T>(load: () => Promise<T>) {
  const [data, set] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(() => load().then((d) => { set(d); setError(false); }, (e) => { console.error(e); setError(true); }), [load]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}
export const useLibrary = () => useLoad(loadLibrary);

const isRun = (r: Run | Chat): r is Run => r.id !== "chat";
export const listRuns = async () => (await store.getAll<Run | Chat>(RUNS)).filter(isRun).sort(newest);
export const useRuns = () => useLoad(listRuns);
export const getRun = (id: string) => store.get<Run>(RUNS, id);
export async function saveRun(kind: RunKind, topic: string, r: Result): Promise<Run> {
  const now = Date.now(), run: Run = { id: newId(), kind, topic, items: r.items, demo: r.demo || undefined, createdAt: now, updatedAt: now };
  await store.put(RUNS, run.id, run);
  for (const old of (await listRuns()).slice(KEEP_RUNS)) await store.del(RUNS, old.id);
  return run;
}
export const getChat = () => store.get<Chat>(RUNS, "chat");
export const saveChat = (c: Pick<Chat, "messages" | "about">) => store.put(RUNS, "chat", { ...c, id: "chat", createdAt: Date.now(), updatedAt: Date.now() } satisfies Chat);

/** Topics worked with lately, newest first. */
export const recentTopics = (runs: Run[], items: Item[]) =>
  [...new Set([...runs.map((r) => ({ t: r.topic, at: r.updatedAt })), ...items.filter((i) => i.used).map((i) => ({ t: i.topic, at: i.updatedAt }))]
    .filter((x) => x.t.trim()).sort((a, b) => b.at - a.at).map((x) => x.t.trim()))].slice(0, 10);

const PILLARS = DEFAULT_PILLARS.map((p) => p.name);
/** The pillars belong to the Content Strategy planner. */
export async function loadPillars(): Promise<string[]> {
  await loadPlanner();
  const own = usePlanner.getState().pillars.map((p) => p.name).filter((n) => n.trim());
  return own.length ? own : PILLARS;
}
/** Puts an item into the planner: on a day in the calendar, or without a date into its idea library. */
export async function addToStrategy(i: Item, date: string) {
  await loadPlanner();
  const { phase, pillars } = usePlanner.getState();
  if (phase === "error") throw new Error("The Content Strategy planner couldn’t be opened. Try again.");
  const pillar = pillars.find((p) => p.name.toLowerCase() === i.pillar.toLowerCase());
  const content = newContent({ ...toContent(i), ...(pillar && { pillarId: pillar.id }) });
  if (date) await save("entries", newEntry(date, content)); else await save("ideas", newIdea(content));
  await markSent(i.id, "strategy");
}
export function usePillars() {
  const [p, set] = useState<string[]>(PILLARS);
  useEffect(() => { loadPillars().then(set); }, []);
  return p;
}

type Input = Request extends infer R ? (R extends Request ? Omit<R, "context"> : never) : never;
/** Runs an AI task with what the app knows about the brand: voice, pillars, noted themes and what already exists. */
export async function runTask(input: Input, over: Partial<Pick<Context, "tone" | "language">> = {}): Promise<Result> {
  const [brand, lib, runs, pillars] = await Promise.all([getBrand(), loadLibrary(), listRuns(), loadPillars()]);
  const cut = (s: string) => s.slice(0, 290);
  const known = [...lib.items, ...runs.slice(0, 5).flatMap((r) => r.items)];
  const avoid = input.task === "ideas" ? known.filter((i) => i.kind === "idea").map((i) => i.title) : input.task === "hooks" ? known.map((i) => i.hook) : [];
  const context: Context = {
    tone: brand.tone, language: brand.language, cta: cut(brand.cta === "Custom CTA" && brand.customCta ? brand.customCta : brand.cta), voice: brand.voice ?? "", positioning: brand.positioning,
    pillars: pillars.map(cut).slice(0, 20), themes: lib.themes.slice(0, 20).map((t) => ({ text: cut(t.text), source: cut(t.source) })),
    avoid: [...new Set(avoid.map(cut))].slice(0, 60), ...over,
  };
  return api<Result>("/api/ideas", { ...input, context });
}
