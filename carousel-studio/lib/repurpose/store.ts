"use client";
import { create } from "zustand";
import { api, store } from "@/lib/platform";
import { getBrand } from "../storage";
import { loadPlanner, usePlanner } from "../strategy/store";
import { uid } from "../types";
import { formatOf, toSections } from "./formats";
import type { Context } from "./prompt";
import type { RepurposeRequest } from "./schemas";
import type { Analysis } from "./tasks";
import type { Answer } from "./formats";
import type { ExportEntry, FormatId, RepurposeBrief, RepurposeProject, Section, Source, Variation } from "./types";

/* ---- saved projects ---- */

export async function listRepurpose(): Promise<RepurposeProject[]> {
  return (await store.getAll<RepurposeProject>("repurpose")).sort((a, b) => b.updatedAt - a.updatedAt);
}
const put = (p: RepurposeProject) => store.put("repurpose", p.id, p);
export const removeRepurpose = (id: string) => inOrder(() => store.del("repurpose", id));

export interface NewProject { title: string; source: Source; brief: RepurposeBrief; formats: FormatId[]; pillarId: string; goal: string }
export async function createRepurpose(n: NewProject): Promise<RepurposeProject> {
  const now = Date.now();
  const p: RepurposeProject = { ...n, title: n.title.trim() || n.brief.topic.trim().slice(0, 80) || firstLine(n.source.text), id: uid() + uid(), understanding: null, variations: [], status: "Draft", fav: false, exports: [], createdAt: now, updatedAt: now };
  await put(p);
  return p;
}
const firstLine = (s: string) => { const l = s.trim().split("\n")[0]; return l.length > 80 ? `${l.slice(0, 77)}…` : l; };

/** A copy starts fresh: it isn't linked to what the original was sent to. */
export async function duplicateRepurpose(p: RepurposeProject) {
  const now = Date.now();
  const copy: RepurposeProject = { ...structuredClone(p), id: uid() + uid(), title: `${p.title} (copy)`, fav: false, exports: [], createdAt: now, updatedAt: now };
  copy.variations = copy.variations.map((v) => ({ ...v, id: uid() + uid(), links: [] }));
  await put(copy);
  return copy;
}

/* ---- the open project: autosaved ---- */

interface Open { project: RepurposeProject | null; saved: "saved" | "saving" | "error" }
export const useRepurpose = create<Open>(() => ({ project: null, saved: "saved" }));
const { getState: get, setState: set } = useRepurpose;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Reading, changing and writing a project happens one at a time, so parallel AI results can't undo each other. */
let last: Promise<unknown> = Promise.resolve();
function inOrder<T>(fn: () => Promise<T>): Promise<T> {
  const p = last.catch(() => {}).then(fn);
  last = p;
  return p;
}

export async function flushRepurpose() {
  if (!timer) return;
  clearTimeout(timer);
  timer = undefined;
  const p = get().project;
  if (!p) return;
  try { await put(p); if (!timer) set({ saved: "saved" }); } catch { set({ saved: "error" }); }
}
export const openRepurpose = (id: string) => inOrder(async () => {
  await flushRepurpose();
  const p = await store.get<RepurposeProject>("repurpose", id);
  set({ project: p ?? null, saved: "saved" });
  return !!p;
});
export const closeRepurpose = () => inOrder(async () => { await flushRepurpose(); set({ project: null }); });

/** Changes a project whether or not it is still open. AI results arrive late, and what was paid for is never lost. */
export function change(id: string, fn: (p: RepurposeProject) => RepurposeProject): Promise<void> {
  if (get().project?.id === id) {
    set({ project: { ...fn(get().project!), updatedAt: Date.now() }, saved: "saving" });
    clearTimeout(timer);
    timer = setTimeout(flushRepurpose, 300);
    return Promise.resolve();
  }
  return inOrder(async () => {
    // It may have been opened while this change was waiting.
    if (get().project?.id === id) return void change(id, fn);
    const p = await store.get<RepurposeProject>("repurpose", id);
    if (p) await put({ ...fn(p), updatedAt: Date.now() });
  });
}
export const changeVariation = (id: string, vid: string, fn: (v: Variation) => Variation) =>
  change(id, (p) => ({ ...p, variations: p.variations.map((v) => (v.id === vid ? { ...fn(v), updatedAt: Date.now() } : v)) }));
export const logExport = (id: string, e: Omit<ExportEntry, "at">) => change(id, (p) => ({ ...p, exports: [{ ...e, at: Date.now() }, ...p.exports].slice(0, 50) }));

export const editField = (id: string, vid: string, sid: string, key: string, value: string) =>
  changeVariation(id, vid, (v) => ({ ...v, sections: v.sections.map((s) => (s.id === sid ? { ...s, edited: true, fields: { ...s.fields, [key]: value } } : s)) }));
/** Steps back over the last AI action. A second call returns to the newer text, so nothing is lost. */
export const swapBefore = (id: string, vid: string) => changeVariation(id, vid, (v) => (v.before ? { ...v, sections: v.before, before: v.sections } : v));

/* ---- AI ---- */

interface Jobs { busy: Record<string, true>; errors: Record<string, string> }
/** Running AI work and its errors, by project, format, variation or part. Lives outside the page, so leaving it doesn't stop anything. */
export const useJobs = create<Jobs>(() => ({ busy: {}, errors: {} }));
export const jobKey = (...parts: string[]) => parts.join(":");
export const dismissError = (key: string) => useJobs.setState((s) => { const errors = { ...s.errors }; delete errors[key]; return { errors }; });
async function job(key: string, run: () => Promise<void>): Promise<boolean> {
  if (useJobs.getState().busy[key]) return false;
  dismissError(key);
  useJobs.setState((s) => ({ busy: { ...s.busy, [key]: true } }));
  // An AI result is written to disk at once instead of with the next autosave: a reload right after it must not lose it.
  try { await run(); await flushRepurpose(); return true; } catch (e) {
    useJobs.setState((s) => ({ errors: { ...s.errors, [key]: e instanceof Error ? e.message : "Something went wrong. Try again." } }));
    return false;
  } finally {
    useJobs.setState((s) => { const busy = { ...s.busy }; delete busy[key]; return { busy }; });
  }
}
const call = <T,>(r: RepurposeRequest) => api<T & { demo: boolean }>("/api/repurpose", r);
const read = async (id: string) => (get().project?.id === id ? get().project : await store.get<RepurposeProject>("repurpose", id)) ?? null;

export async function planner() {
  if (usePlanner.getState().phase !== "ready") await loadPlanner();
  return usePlanner.getState();
}
async function contextOf(p: RepurposeProject, v?: Variation): Promise<Context> {
  const [brand, { pillars }] = await Promise.all([getBrand(), planner()]);
  const pillar = pillars.find((x) => x.id === (v?.pillarId || p.pillarId));
  return {
    source: p.source.text, brief: p.brief, understanding: p.understanding, brand: { handle: brand.handle, tone: brand.tone, positioning: brand.positioning.slice(0, 3000), voice: brand.voice?.slice(0, 5000) },
    pillar: pillar && `${pillar.name}${pillar.purpose ? ` (${pillar.purpose})` : ""}`.slice(0, 1000),
  };
}

/** Reads the source first, unless that has been done already. */
export const analyse = (id: string) => job(jobKey(id, "analyse"), async () => {
  const p = await read(id);
  if (!p) return;
  const { pillars } = await planner();
  const { analysis: a } = await call<{ analysis: Analysis }>({ task: "analyse", context: await contextOf(p), pillars: pillars.map((x) => x.name.slice(0, 300)).slice(0, 20) });
  const pillarId = pillars.find((x) => x.name.trim().toLowerCase() === a.pillar.trim().toLowerCase())?.id ?? "";
  await change(id, (q) => ({
    ...q, understanding: { message: a.message, points: a.points, limits: a.limits }, pillarId: q.pillarId || pillarId,
    brief: q.brief.topic ? q.brief : { ...q.brief, topic: a.topic },
    // A title that was only cut from the pasted text gives way to the real topic.
    title: q.title === firstLine(q.source.text) && a.topic ? a.topic : q.title,
  }));
});

/** Every format is its own request, so one that fails doesn't take the others with it. */
export async function generate(id: string, formats: FormatId[]) {
  if (!(await read(id))?.understanding && !(await analyse(id))) return;
  await Promise.all(formats.map((format) => job(jobKey(id, format), async () => {
    const p = await read(id);
    if (!p) return;
    const r = await call<{ answer: Answer }>({ task: "generate", context: await contextOf(p), format });
    const now = Date.now();
    await change(id, (q) => {
      const n = q.variations.filter((v) => v.format === format).length;
      const v: Variation = { id: uid() + uid(), format, title: `${formatOf(format).label}${n ? ` ${n + 1}` : ""}`, status: "Generated", sections: toSections(format, r.answer), links: [], demo: r.demo || undefined, createdAt: now, updatedAt: now };
      const order = (x: Variation) => formatRank(x.format);
      return { ...q, formats: q.formats.includes(format) ? q.formats : [...q.formats, format], status: q.status === "Draft" ? "In Progress" : q.status, variations: [...q.variations, v].sort((a, b) => order(a) - order(b)) };
    });
  })));
}
const RANK: FormatId[] = ["carousel", "reel", "stories", "post", "linkedin", "snippets"];
const formatRank = (f: FormatId) => RANK.indexOf(f);

/** Rewrites one part, or the whole variation. The caller asks first when hand-made edits would be replaced. */
export const rewrite = (id: string, vid: string, instruction: string, sid?: string) => job(sid ? jobKey(vid, sid) : vid, async () => {
  const p = await read(id), v = p?.variations.find((x) => x.id === vid);
  if (!p || !v) return;
  const target = sid ? v.sections.findIndex((s) => s.id === sid) : undefined;
  if (target === -1) return;
  const r = await call<{ answer?: Answer; fields?: Record<string, string> }>({ task: "rewrite", context: await contextOf(p, v), format: v.format, sections: v.sections, instruction, target });
  await changeVariation(id, vid, (x) => {
    const sections: Section[] = r.answer ? toSections(x.format, r.answer) : x.sections.map((s) => (s.id === sid ? { ...s, edited: undefined, fields: { ...s.fields, ...r.fields } } : s));
    return { ...x, before: x.sections, sections, demo: undefined };
  });
});
