import type { Lang } from "../types";

export type Target = "carousel" | "reel" | "strategy" | "repurpose";

/** A saved or generated idea. A single hook is an item too, so it can be filed and transferred the same way. */
export interface Item {
  id: string;
  type: "item";
  kind: "idea" | "hook";
  title: string;
  description: string;
  topic: string;
  audience: string[];
  pillar: string;
  format: string;
  goal: string;
  hook: string;
  cta: string;
  tone: string;
  language: Lang;
  angle?: string;
  hookCategory?: string;
  notes: string;
  collections: string[];
  fav: boolean;
  used: boolean;
  /** Where the item was sent. */
  sent: { to: Target; at: number }[];
  demo?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Collection { id: string; type: "collection"; name: string; hidden?: boolean; createdAt: number; updatedAt: number }
/** Something the user noticed herself. The app never fills this list on its own. */
export interface Theme { id: string; type: "theme"; text: string; source: string; createdAt: number; updatedAt: number }

export type RunKind = "ideas" | "hooks" | "angles";
/** One generation with everything it returned, so nothing is lost before it is saved. */
export interface Run { id: string; kind: RunKind; topic: string; items: Item[]; demo?: boolean; createdAt: number; updatedAt: number }

export interface Message { role: "user" | "assistant"; text: string; items?: Item[] }
export interface Chat { id: "chat"; messages: Message[]; about?: string; createdAt: number; updatedAt: number }
