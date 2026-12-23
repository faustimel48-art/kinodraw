"use client";
import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { api, store, type StoreName } from "@/lib/platform";
import { linkBack } from "../strategy/handoff";
import { uid, type Extras, type Source } from "../types";
import { emptyScenes } from "./demo";
import type { TaskInput, TaskName, TaskResult } from "./tasks";
import type { Idea, Reel, ReelBrief, SavedHook } from "./types";

export const runAi = <T extends TaskName>(task: T, input: TaskInput<T>) => api<TaskResult<T>>("/api/reel", { task, input });

/* ---- lists ---- */

type Rows = { reels: Reel; ideas: Idea; hooks: SavedHook };
export const put = <S extends keyof Rows>(s: S, v: Rows[S]) => store.put(s as StoreName, v.id, v);
export const remove = (s: keyof Rows, id: string) => store.del(s, id);
export function useList<S extends keyof Rows>(s: S) {
  const [list, set] = useState<Rows[S][] | null>(null);
  const reload = useCallback(async () => {
    const all = await store.getAll<Rows[S]>(s);
    set(all.sort((a, b) => (s === "reels" ? b.updatedAt - a.updatedAt : b.createdAt - a.createdAt)));
  }, [s]);
  useEffect(() => { reload(); }, [reload]);
  return { list, reload };
}

/* ---- creating reels ---- */

const EMPTY: Extras = { title: "", caption: "", altCaption: "", cta: "", hashtags: "", keywords: "", firstComment: "" };
export async function createReel(brief: ReelBrief, r: TaskResult<"reel"> | null, from?: { source: Source; caption: string; date: string }): Promise<Reel> {
  const now = Date.now();
  const scenes = r?.scenes ?? emptyScenes(brief);
  if (!r && brief.hook) scenes[0].spoken = brief.hook;
  const reel: Reel = {
    id: uid() + uid(), title: r?.title || brief.topic.slice(0, 80), brief, status: r ? "Script Ready" : "Idea", publishDate: from?.date ?? "", source: from?.source, scenes, hooks: r?.hooks ?? [],
    extras: r?.extras ?? { ...EMPTY, caption: from?.caption ?? "" }, overlayStyle: "blush", done: [], hidden: [], ownTasks: [], demo: r?.demo || undefined, createdAt: now, updatedAt: now,
  };
  await put("reels", reel);
  if (from) await linkBack(from.source, { reelId: reel.id }, r?.demo ? "" : reel.extras.caption);
  return reel;
}
export async function duplicateReel(r: Reel) {
  const now = Date.now();
  const copy: Reel = { ...structuredClone(r), id: uid() + uid(), title: `${r.title} (copy)`, source: undefined, status: r.scenes.some((s) => s.spoken || s.overlay) ? "Script Ready" : "Idea", publishDate: "", done: [], createdAt: now, updatedAt: now };
  await put("reels", copy);
  return copy;
}
export const saveHooks = (hooks: { type: SavedHook["type"]; text: string; overlay: string }[], topic: string, fav: boolean, demo?: boolean) => {
  const now = Date.now();
  // Later ones get a slightly older time, so the list keeps the order they came in.
  return Promise.all(hooks.map((h, n) => put("hooks", { ...h, id: uid() + uid(), topic, fav, demo: demo || undefined, createdAt: now - n, updatedAt: now })));
};

/* ---- the open reel ---- */

interface Open { reel: Reel | null; past: Reel[]; saved: "saved" | "saving" | "error" }
export const useOpenReel = create<Open>(() => ({ reel: null, past: [], saved: "saved" }));
const { getState: get, setState: set } = useOpenReel;
let timer: ReturnType<typeof setTimeout> | undefined, lastKey = "", lastAt = 0;

export async function flushReel() {
  if (!timer) return;
  clearTimeout(timer);
  timer = undefined;
  const r = get().reel;
  if (!r) return;
  try { await put("reels", r); if (!timer) set({ saved: "saved" }); } catch { set({ saved: "error" }); }
}
export async function openReel(id: string): Promise<boolean> {
  await flushReel();
  const reel = await store.get<Reel>("reels", id);
  lastKey = "";
  set({ reel: reel ?? null, past: [], saved: "saved" });
  return !!reel;
}
function commit(reel: Reel, past: Reel[]) {
  set({ reel: { ...reel, updatedAt: Date.now() }, past, saved: "saving" });
  clearTimeout(timer);
  timer = setTimeout(flushReel, 500);
}
/** Changes the open reel. Edits with the same key in quick succession become one undo step. */
export function editReel(fn: (r: Reel) => Reel, key = "") {
  const { reel, past } = get();
  if (!reel) return;
  const merge = key !== "" && key === lastKey && Date.now() - lastAt < 900 && past.length > 0;
  lastKey = key; lastAt = Date.now();
  commit(fn(reel), merge ? past : [...past.slice(-60), reel]);
}
/** For AI results: they arrive late, and by then another reel may be open. What was paid for is never lost. */
export async function applyTo(id: string, fn: (r: Reel) => Reel) {
  if (get().reel?.id === id) return editReel(fn);
  const r = await store.get<Reel>("reels", id);
  if (r) await put("reels", { ...fn(r), updatedAt: Date.now() });
}
export function undoReel() {
  const { past } = get(), last = past.at(-1);
  lastKey = "";
  if (last) commit(last, past.slice(0, -1));
}
