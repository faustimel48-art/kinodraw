"use client";
import { create } from "zustand";
import { api, store } from "@/lib/platform";
import type { Reel } from "../reel/types";
import { getBrand, listProjects } from "../storage";
import { uid, type BrandKit, type Project } from "../types";
import { contentOf, DEFAULT_PILLARS, EMPTY_CONTENT } from "./data";
import { addDays, postDate, today } from "./dates";
import type { AiPost, TaskInput, TaskName, TaskOutput } from "./tasks";
import type { Collections, Content, Entry, Idea, Links, Pillar, PlannedPost, PlannerSettings, Strategy, StrategyInput } from "./types";

type Kind = keyof Collections;
/** Reel Studio keeps its own ideas under "ideas". */
const storeOf = (k: Kind) => (k === "ideas" ? "planideas" : k);
interface State {
  phase: "loading" | "ready" | "error";
  pillars: Pillar[]; strategies: Strategy[]; entries: Entry[]; ideas: Idea[];
  projects: Project[]; reels: Reel[];
  settings: PlannerSettings;
  brand: BrandKit | null;
}
export const usePlanner = create<State>(() => ({ phase: "loading", pillars: [], strategies: [], entries: [], ideas: [], projects: [], reels: [], settings: { monthlyGoal: 12 }, brand: null }));
const { getState: get, setState: set } = usePlanner;

const ORDER: { [K in Kind]: (a: Collections[K], b: Collections[K]) => number } = {
  pillars: (a, b) => a.order - b.order || a.createdAt - b.createdAt,
  strategies: (a, b) => b.createdAt - a.createdAt,
  entries: (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt,
  ideas: (a, b) => b.createdAt - a.createdAt,
};

export async function loadPlanner() {
  try {
    const [pillars, strategies, entries, ideas, saved, projects, brand, reels] = await Promise.all([
      store.getAll<Pillar>("pillars"), store.getAll<Strategy>("strategies"), store.getAll<Entry>("entries"), store.getAll<Idea>("planideas"),
      store.get<PlannerSettings>("kv", "planner"), listProjects(), getBrand(), store.getAll<Reel>("reels"),
    ]);
    const settings = { monthlyGoal: 12, ...saved };
    // The suggested pillars are added once; deleting them all is respected.
    if (!settings.seeded && !pillars.length) {
      for (const p of DEFAULT_PILLARS) await store.put("pillars", p.id, p);
      pillars.push(...DEFAULT_PILLARS);
    }
    if (!settings.seeded) { settings.seeded = true; await store.put("kv", "planner", settings); }
    set({ phase: "ready", pillars: pillars.sort(ORDER.pillars), strategies: strategies.sort(ORDER.strategies), entries: entries.sort(ORDER.entries), ideas: ideas.sort(ORDER.ideas), settings, projects, reels, brand });
  } catch (e) {
    console.error(e);
    set({ phase: "error" });
  }
}

/** Changes a carousel or reel where it is stored now, not as it was when the planner opened. */
async function change<T extends { id: string; updatedAt: number }>(kind: "projects" | "reels", id: string | undefined, fn: (x: T) => T) {
  const old = id ? await store.get<T>(kind, id) : undefined, next = old && fn(old);
  if (!next || next === old) return;
  const done = { ...next, updatedAt: Date.now() };
  await store.put(kind, done.id, done);
  set({ [kind]: (get()[kind] as unknown as T[]).map((x) => (x.id === done.id ? done : x)) } as Partial<State>);
}

/** Stores items (new or changed) and shows them. Throws when the browser refuses, so callers can say so. */
export async function save<K extends Kind>(kind: K, ...items: Collections[K][]) {
  const now = Date.now(), next = items.map((i) => ({ ...i, updatedAt: now }));
  for (const i of next) await store.put(storeOf(kind), i.id, i);
  if (kind === "entries") for (const e of next as unknown as Entry[]) await change<Reel>("reels", e.reelId, (r) => (r.source?.id === e.id && r.publishDate !== e.date ? { ...r, publishDate: e.date } : r));
  const ids = new Set(next.map((i) => i.id)), old = get()[kind] as Collections[K][];
  set({ [kind]: [...old.filter((i) => !ids.has(i.id)), ...next].sort(ORDER[kind]) } as Partial<State>);
}
export async function remove(kind: Kind, id: string) {
  await store.del(storeOf(kind), id);
  set({ [kind]: (get()[kind] as { id: string }[]).filter((i) => i.id !== id) } as Partial<State>);
}
export async function saveSettings(p: Partial<PlannerSettings>) {
  const settings = { ...get().settings, ...p };
  await store.put("kv", "planner", settings);
  set({ settings });
}

const fresh = () => { const now = Date.now(); return { id: uid() + uid(), createdAt: now, updatedAt: now }; };
export const newContent = (p: Partial<Content> = {}): Content => {
  const { pillars, brand } = get(), first = pillars.find((x) => x.id === p.pillarId) ?? pillars[0];
  const cta = brand?.cta === "Custom CTA" ? brand.customCta : brand?.cta;
  return { ...EMPTY_CONTENT, pillarId: first?.id ?? "", format: first?.formats[0] ?? "Carousel", audience: first?.audience.length ? first.audience : EMPTY_CONTENT.audience, cta: cta || EMPTY_CONTENT.cta, ...p };
};
export const newEntry = (date: string, c: Content = newContent()): Entry => ({ ...contentOf(c), ...fresh(), date, status: "Planned" });
export const newIdea = (c: Content = newContent()): Idea => ({ ...contentOf(c), ...fresh(), status: "New", favorite: false });
export const newPillar = (color: string): Pillar => ({ ...fresh(), name: "", description: "", purpose: "", color, audience: EMPTY_CONTENT.audience, formats: ["Carousel"], order: Math.max(-1, ...get().pillars.map((p) => p.order)) + 1 });
/** A copy is a new piece of content: it does not share the original's carousel or reel. */
export const duplicate = <T extends Links & { id: string; title: string }>(x: T): T => ({ ...x, ...fresh(), title: `${x.title} (copy)`, projectId: undefined, reelId: undefined });
export const duplicateStrategy = (s: Strategy): Strategy => ({ ...s, ...fresh(), title: `${s.title} (copy)`, posts: s.posts.map((p) => ({ ...p, id: uid() + uid(), added: undefined })) });

/** Falls back to the newest one, e.g. after the current strategy was deleted. */
export const currentStrategy = (s: State) => s.strategies.find((x) => x.id === s.settings.strategyId) ?? s.strategies[0];

/** Marks an entry as published, together with what was made from it. */
export async function publish(e: Entry) {
  await save("entries", { ...e, status: "Published" });
  await change<Project>("projects", e.projectId, (p) => ({ ...p, status: "Published" }));
  await change<Reel>("reels", e.reelId, (r) => ({ ...r, status: "Published" }));
}

/** Gives an idea a date. A carousel or reel already made from it belongs to the entry from then on. */
export async function scheduleIdea(i: Idea, date: string): Promise<Entry> {
  const { projects, reels } = get(), projectId = projects.find((p) => p.id === i.projectId && p.source?.id === i.id)?.id, reelId = reels.find((r) => r.id === i.reelId && r.source?.id === i.id)?.id;
  const e: Entry = { ...newEntry(date, i), projectId, reelId, status: projectId || reelId ? "In Progress" : "Planned" }, source = { type: "entry" as const, id: e.id };
  await change<Project>("projects", projectId, (p) => ({ ...p, source }));
  await change<Reel>("reels", reelId, (r) => ({ ...r, source }));
  await save("entries", e);
  if (i.status === "New") await save("ideas", { ...i, status: "Scheduled" });
  return e;
}

/* ---- AI ---- */

const run = <T extends TaskName>(task: T, input: TaskInput<T>) => api<TaskOutput<T>>(`/api/strategy/${task}`, input);
const brandInput = () => { const b = get().brand!; return { positioning: b.positioning, tone: b.tone, language: b.language }; };
const pillarInput = (p: Pillar[]) => p.map(({ name, description, purpose }) => ({ name, description, purpose }));
const pillarName = (id: string) => get().pillars.find((p) => p.id === id)?.name ?? "No pillar";

export function fromAi(p: AiPost, audience: string[], pillars = get().pillars): Content {
  const { pillar, ...rest } = p, key = pillar.trim().toLowerCase();
  return { ...EMPTY_CONTENT, ...rest, audience, pillarId: (pillars.find((x) => x.name.trim().toLowerCase() === key) ?? pillars[0])?.id ?? "" };
}

export async function generateStrategy(input: StrategyInput): Promise<Strategy> {
  const { pillars, entries } = get(), chosen = pillars.filter((p) => input.pillarIds.includes(p.id));
  const { focus, audience, goal, perWeek, weeks, formats, season, start } = input;
  const r = await run("plan", { ...brandInput(), focus, audience, goal, perWeek, weeks, formats, season, start, pillars: pillarInput(chosen), existing: entries.slice(-60).map((e) => e.title.slice(0, 200)) });
  const posts: PlannedPost[] = r.weeks.flatMap((w, wi) => w.posts.slice(0, perWeek).map((p, i) =>
    ({ ...fromAi(p, audience, chosen), id: uid() + uid(), week: wi, date: postDate(start, perWeek, wi * perWeek + i) })));
  if (!posts.length) throw new Error("The AI returned an empty plan. Try again.");
  const s: Strategy = { ...fresh(), title: r.title || focus.slice(0, 70), summary: r.summary, input, weeks: r.weeks.map(({ theme, focus }) => ({ theme, focus })), posts, demo: r.demo || undefined };
  await save("strategies", s);
  await saveSettings({ strategyId: s.id });
  return s;
}

/** Moves proposed posts into the calendar or the idea library, each at most once. */
export async function addPosts(s: Strategy, ids: string[], to: "calendar" | "library") {
  const posts = s.posts.filter((p) => ids.includes(p.id) && !p.added);
  if (to === "calendar") await save("entries", ...posts.map((p) => ({ ...newEntry(p.date, p), strategyId: s.id })));
  else await save("ideas", ...posts.map((p) => newIdea(p)));
  const now = new Set(posts.map((p) => p.id));
  await save("strategies", { ...s, posts: s.posts.map((p) => (now.has(p.id) ? { ...p, added: to } : p)) });
  return posts.length;
}

export async function writeCaption(c: Content) {
  const { title, topic, format, hook, keyMessage, goal, audience, cta } = c;
  return (await run("caption", { ...brandInput(), title, topic: topic || title, format, hook, keyMessage, goal, audience, cta, pillar: pillarName(c.pillarId) })).caption;
}

export interface ChatMessage { id: string; role: "user" | "assistant"; text: string; posts: (Content & { id: string; ideaId?: string; entryId?: string })[]; demo?: boolean }
/** The conversation lives as long as the page is open. */
export const useChat = create<{ messages: ChatMessage[]; busy: boolean; error: string; draft: string }>(() => ({ messages: [], busy: false, error: "", draft: "" }));

export async function askAssistant(question: string) {
  const { messages, busy } = useChat.getState();
  if (busy || !question.trim()) return;
  const mine: ChatMessage = { id: uid(), role: "user", text: question.trim(), posts: [] };
  useChat.setState({ messages: [...messages, mine], busy: true, error: "", draft: "" });
  try {
    const s = get(), cur = currentStrategy(s);
    const from = addDays(today(), -35), to = addDays(today(), 45);
    const r = await run("assistant", {
      ...brandInput(), question: mine.text, today: today(), monthlyGoal: s.settings.monthlyGoal, pillars: pillarInput(s.pillars),
      history: messages.slice(-8).map((m) => ({ role: m.role, text: `${m.text}${m.posts.length ? `\nSuggested posts: ${m.posts.map((p) => p.title).join("; ")}` : ""}`.slice(0, 4000) })),
      strategy: cur ? { title: cur.title, summary: cur.summary, audience: cur.input.audience, goal: cur.input.goal, weeks: cur.weeks.map((w, i) => `Week ${i + 1}: ${w.theme}. ${w.focus}`.slice(0, 1000)) } : null,
      entries: s.entries.filter((e) => e.date >= from && e.date <= to).slice(0, 90).map((e) => ({ date: e.date, title: e.title.slice(0, 300), pillar: pillarName(e.pillarId), format: e.format, status: e.status })),
      ideas: s.ideas.slice(0, 60).map((i) => i.title.slice(0, 200)),
    });
    const audience = cur?.input.audience ?? EMPTY_CONTENT.audience;
    useChat.setState((c) => ({ busy: false, messages: [...c.messages, { id: uid(), role: "assistant", text: r.reply, demo: r.demo, posts: r.posts.map((p) => ({ ...fromAi(p, audience), id: uid() })) }] }));
  } catch (e) {
    // The question goes back into the input, so trying again is one tap.
    useChat.setState({ messages, busy: false, draft: mine.text, error: e instanceof Error ? e.message : "Something went wrong. Try again." });
  }
}
