import type { Extras, Lang, Source } from "../types";

export type Format = "talking" | "voiceover" | "broll" | "tutorial" | "screen" | "story" | "beforeafter";
export type Part = "hook" | "intro" | "main" | "value" | "cta";
export type HookType = "problem" | "curiosity" | "educational" | "contrarian" | "mistake" | "question" | "story" | "authority";
export type ReelStatus = "Idea" | "Script Ready" | "Ready to Film" | "Filmed" | "Editing" | "Completed" | "Published";
export type OverlayStyle = "blush" | "mocha" | "serif";

/** Scenes are the only place where a reel's text lives. Script, voiceover, overlays and exports are views of them. */
export interface Scene {
  id: string;
  part: Part;
  seconds: number;
  film: string;
  camera: string;
  movement: string;
  /** Marked up for speaking: *emphasis*, | short pause, || long pause. Use plain() for the bare text. */
  spoken: string;
  /** At most two short lines, *highlighted words*. */
  overlay: string;
  material: string;
}

export interface Hook { type: HookType; text: string; overlay: string }
export interface SavedHook extends Hook { id: string; topic: string; fav: boolean; createdAt: number; updatedAt: number; demo?: boolean }

export interface Idea {
  id: string;
  title: string; hook: string; audience: string; problem: string;
  /** What the viewer takes away. */
  value: string;
  category: string; goal: string; format: Format; length: number; cta: string;
  fav: boolean; demo?: boolean;
  createdAt: number; updatedAt: number;
}

export interface ReelBrief {
  topic: string;
  category: string;
  goal: string;
  audience: string[];
  tone: string;
  format: Format;
  length: number;
  cta: string;
  language: Lang;
  hook?: string;
  /** Notes from the idea or the template: problem, takeaway, structure. */
  notes?: string;
}

export interface Reel {
  id: string;
  title: string;
  brief: ReelBrief;
  status: ReelStatus;
  /** YYYY-MM-DD, empty = not planned yet. */
  publishDate: string;
  scenes: Scene[];
  hooks: Hook[];
  extras: Extras;
  overlayStyle: OverlayStyle;
  /** Checklist: keys of finished and removed items, plus the user's own ones. The rest follows from the scenes. */
  done: string[];
  hidden: string[];
  ownTasks: { id: string; text: string }[];
  demo?: boolean;
  source?: Source;
  createdAt: number;
  updatedAt: number;
}
