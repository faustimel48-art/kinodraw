import type { Lang } from "../types";

export type FormatId = "carousel" | "reel" | "stories" | "post" | "linkedin" | "snippets";
export type SourceKind = "text" | "idea" | "caption" | "article" | "file" | "project" | "theme";
export type RepurposeStatus = "Draft" | "In Progress" | "Completed";
export type VariationStatus = "Generated" | "Draft" | "Ready";

/** One editable part of a variation: a slide, a scene, a caption. `kind` points into the format's spec. */
export interface Section {
  id: string;
  kind: string;
  fields: Record<string, string>;
  /** Changed by hand since the AI wrote it. AI actions ask before replacing it. */
  edited?: boolean;
}

/** Where a variation went: a project in another module, or an entry in the content calendar. */
export interface Link { module: "carousel" | "reel" | "calendar"; id: string; at: number }

export interface Variation {
  id: string;
  format: FormatId;
  title: string;
  status: VariationStatus;
  sections: Section[];
  /** State before the last AI action, for one step back. */
  before?: Section[];
  /** Overrides the project's pillar. */
  pillarId?: string;
  links: Link[];
  demo?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Source {
  kind: SourceKind;
  text: string;
  /** File name, or name of the Creator OS project the text came from. */
  name?: string;
  /** Path of that project inside the app. */
  href?: string;
}

export interface RepurposeBrief {
  topic: string;
  audience: string[];
  objective: string;
  tone: string;
  keywords: string;
  cta: string;
  language: Lang;
}

/** What the AI took from the source. Shown to the user and editable; every variation is written from it. */
export interface Understanding { message: string; points: string[]; limits: string }

export interface ExportEntry { at: number; what: string; variationId?: string }

export interface RepurposeProject {
  id: string;
  title: string;
  source: Source;
  brief: RepurposeBrief;
  understanding: Understanding | null;
  formats: FormatId[];
  variations: Variation[];
  pillarId: string;
  goal: string;
  status: RepurposeStatus;
  fav: boolean;
  exports: ExportEntry[];
  createdAt: number;
  updatedAt: number;
}
