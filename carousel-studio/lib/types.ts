export const W = 1080;
export const H = 1350;

export type SlideKind = "hook" | "problem" | "context" | "value" | "cta";
export type Layout = "auto" | "top" | "middle" | "bottom" | "photo";
export type Status = "Idea" | "In Progress" | "Completed" | "Published";
export type Lang = "de" | "en";

interface BaseEl {
  id: string;
  /** Set on elements a template created. Elements without a role are the user's own and survive template changes. */
  role?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  opacity?: number;
}

export interface TextEl extends BaseEl {
  type: "text";
  text: string;
  font: string;
  size: number;
  weight: number;
  italic?: boolean;
  color: string;
  align: "left" | "center" | "right";
  lineHeight: number;
  tracking?: number;
}

export interface ShapeEl extends BaseEl {
  type: "shape";
  shape: "rect" | "ellipse" | "arch" | "line";
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  /** Width follows the slide's position in the carousel. */
  progress?: boolean;
}

export interface ImageEl extends BaseEl {
  type: "image";
  /** "asset:<id>" for uploads, or a public path. Empty = a tinted panel waiting for a picture. */
  src?: string;
  fill?: string;
  radius?: number;
  arch?: boolean;
  focusX?: number;
  focusY?: number;
  zoom?: number;
}

export type El = TextEl | ShapeEl | ImageEl;

export interface Background {
  color: string;
  image?: string;
  focusX?: number;
  focusY?: number;
  /** 0–1 strength of the colour laid over the picture so text stays readable. */
  overlay?: number;
}

export interface Slide {
  id: string;
  kind: SlideKind;
  layout: Layout;
  bg: Background;
  els: El[];
  /** The user placed or resized template text by hand, so text edits no longer re-flow it. */
  touched?: boolean;
}

export interface SlideCopy {
  kind: SlideKind;
  headline: string;
  body: string;
}

export interface Extras {
  title: string;
  caption: string;
  altCaption: string;
  cta: string;
  hashtags: string;
  keywords: string;
  firstComment: string;
}

export interface Brief {
  topic: string;
  audience: string[];
  goal: string;
  contentType: string;
  tone: string;
  slides: number;
  cta: string;
  customCta?: string;
  language: Lang;
  /** A finished opening line that goes on slide 1 word for word. */
  hook?: string;
  /** From the content planner. */
  keyMessage?: string;
  pillar?: string;
}

/** The calendar entry or idea something was made from. */
export interface Source { type: "entry" | "idea" | "lab"; id: string }

export interface Project {
  id: string;
  name: string;
  brief: Brief;
  status: Status;
  templateId: string;
  slides: Slide[];
  extras: Extras;
  demo?: boolean;
  source?: Source;
  createdAt: number;
  updatedAt: number;
}

export interface BrandKit {
  colors: { blush: string; rose: string; mocha: string; white: string; cream: string };
  logo: string;
  handle: string;
  fontPair: string;
  templateId: string;
  layout: Layout;
  cta: string;
  customCta: string;
  tone: string;
  language: Lang;
  logoOnCta: boolean;
  /** Who the studio is for and what it stands for. Context for the planner's AI. */
  positioning: string;
  /** Her own words on how she sounds. */
  voice?: string;
}

export const uid = () => crypto.randomUUID().slice(0, 8);
