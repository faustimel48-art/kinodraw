"use client";
import { create } from "zustand";
import { saveProject } from "./storage";
import { growToFit } from "./templates";
import { uid, type BrandKit, type El, type Project, type Slide } from "./types";

interface EditorState {
  project: Project | null;
  brand: BrandKit | null;
  index: number;
  selected: string | null;
  past: Project[];
  future: Project[];
  saved: "saved" | "saving" | "error";
}
export const useEditor = create<EditorState>(() => ({ project: null, brand: null, index: 0, selected: null, past: [], future: [], saved: "saved" }));
const { getState: get, setState: set } = useEditor;

let timer: ReturnType<typeof setTimeout> | undefined;
let lastKey = "", lastAt = 0;

export async function flush() {
  if (!timer) return;
  clearTimeout(timer);
  timer = undefined;
  const p = get().project;
  if (!p) return;
  try {
    await saveProject(p);
    if (!timer) set({ saved: "saved" });
  } catch { set({ saved: "error" }); }
}
function commit(p: Project, extra: Partial<EditorState> = {}) {
  set({ project: { ...p, updatedAt: Date.now() }, saved: "saving", ...extra });
  clearTimeout(timer);
  timer = setTimeout(flush, 500);
}

export function openEditor(project: Project, brand: BrandKit) {
  lastKey = "";
  set({ project, brand, index: 0, selected: null, past: [], future: [], saved: "saved" });
}

/** Changes the project. Edits with the same key in quick succession become one undo step. */
export function edit(fn: (p: Project) => Project, key = "") {
  const { project, past } = get();
  if (!project) return;
  const next = fn(project);
  if (next === project) return;
  const merge = key !== "" && key === lastKey && Date.now() - lastAt < 900 && past.length > 0;
  lastKey = key;
  lastAt = Date.now();
  commit(next, { past: merge ? past : [...past.slice(-99), project], future: [] });
}

function travel(from: "past" | "future", to: "past" | "future") {
  const s = get();
  const target = s[from].at(-1);
  if (!target || !s.project) return;
  lastKey = "";
  commit(target, { [from]: s[from].slice(0, -1), [to]: [...s[to], s.project], index: Math.min(s.index, target.slides.length - 1), selected: null });
}
export const undo = () => travel("past", "future");
export const redo = () => travel("future", "past");

export const selectSlide = (index: number) => set({ index, selected: null });
export const select = (selected: string | null) => set({ selected });

export const editSlides = (fn: (s: Slide[]) => Slide[], key?: string) => edit((p) => ({ ...p, slides: fn(p.slides) }), key);
export const editSlide = (fn: (s: Slide) => Slide, key?: string) => {
  const i = get().index;
  editSlides((ss) => ss.map((s, j) => (j === i ? fn(s) : s)), key);
};

const REFLOW = ["font", "size", "weight", "italic", "lineHeight", "tracking", "text", "w"];
const GEOMETRY = ["x", "y", "w", "h", "size", "font", "weight", "italic", "lineHeight", "tracking", "rotation"];

export function patchEl(id: string, patch: Partial<El>, key?: string) {
  editSlide((s) => {
    let touched = s.touched;
    const els = s.els.map((e) => {
      if (e.id !== id) return e;
      const n = { ...e, ...patch } as El;
      if ((e.role === "headline" || e.role === "body") && GEOMETRY.some((k) => k in patch)) touched = true;
      return n.type === "text" && !("h" in patch) && REFLOW.some((k) => k in patch) ? growToFit(n) : n;
    });
    return { ...s, els, touched };
  }, key ? `${id}:${key}` : "");
}

export function addEl(el: El) {
  editSlide((s) => ({ ...s, els: [...s.els, el] }));
  select(el.id);
}
export function removeEl(id: string) {
  editSlide((s) => ({ ...s, els: s.els.filter((e) => e.id !== id) }));
  select(null);
}
export function duplicateEl(id: string) {
  const e = currentSlide()?.els.find((x) => x.id === id);
  if (e) addEl({ ...e, id: uid(), role: undefined, x: e.x + 40, y: e.y + 40 });
}
export function reorderEl(id: string, to: "front" | "back" | 1 | -1) {
  editSlide((s) => {
    const i = s.els.findIndex((e) => e.id === id);
    const els = [...s.els];
    const [e] = els.splice(i, 1);
    els.splice(to === "front" ? els.length : to === "back" ? 0 : Math.max(0, Math.min(els.length, i + to)), 0, e);
    return { ...s, els };
  });
}
export const currentSlide = () => { const s = get(); return s.project?.slides[s.index]; };

export function moveSlide(from: number, to: number) {
  const n = get().project?.slides.length ?? 0;
  if (to < 0 || to >= n || from === to) return;
  editSlides((ss) => { const c = [...ss]; const [s] = c.splice(from, 1); c.splice(to, 0, s); return c; });
  selectSlide(to);
}
export function insertSlide(at: number, s: Slide) {
  editSlides((ss) => [...ss.slice(0, at), s, ...ss.slice(at)]);
  selectSlide(at);
}
export function duplicateSlide(i: number) {
  const s = get().project!.slides[i];
  insertSlide(i + 1, { ...structuredClone(s), id: uid(), els: s.els.map((e) => ({ ...e, id: uid() })) });
}
export function deleteSlide(i: number) {
  if (get().project!.slides.length < 2) return;
  editSlides((ss) => ss.filter((_, j) => j !== i));
  const { index, project } = get();
  selectSlide(Math.min(i < index ? index - 1 : index, project!.slides.length - 1));
}
