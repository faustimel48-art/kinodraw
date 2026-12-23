import { AUDIENCES, CTAS } from "../options";
import { store } from "@/lib/platform";
import type { Brief, Project, Source, Status } from "../types";
import type { Content, Entry, EntryStatus, Idea, Links, Pillar } from "./types";

/** Connects the planner with the studios: the briefing travels there, link and status travel back. */
const COLLECTION = { entry: "entries", idea: "planideas" } as const;

export const briefUrl = (studio: "/create", s: Source) => `${studio}?${s.type}=${s.id}`;
/** Where "Edit Strategy" leads. */
export const strategyUrl = (s: Source) => (s.type === "entry" ? `/strategy?tab=calendar&entry=${s.id}` : `/strategy?tab=ideas&idea=${s.id}`);

export function sourceFrom(q: URLSearchParams): Source | null {
  for (const type of ["entry", "idea"] as const) { const id = q.get(type); if (id) return { type, id }; }
  return null;
}

export interface Handoff { source: Source; content: Content; pillar: string }
export async function loadHandoff(source: Source): Promise<Handoff | null> {
  const content = await store.get<Entry | Idea>(COLLECTION[source.type], source.id);
  if (!content) return null;
  const pillar = await store.get<Pillar>("pillars", content.pillarId);
  return { source, content, pillar: pillar ? `${pillar.name}${pillar.purpose ? ` (${pillar.purpose})` : ""}`.slice(0, 700) : "" };
}

const TYPE_OF_GOAL: Record<string, string> = { Education: "Educational", "Problem Solving": "Problem & Solution", Authority: "Website Advice", "Lead Generation": "Business Advice" };
export function toBrief({ content: c, pillar }: Handoff): Partial<Brief> {
  const known = CTAS.includes(c.cta) && c.cta !== "Custom CTA";
  return {
    topic: (c.topic || c.title).slice(0, 1500), audience: c.audience.length ? c.audience : AUDIENCES, goal: c.goal,
    contentType: TYPE_OF_GOAL[c.goal] ?? "Tips & Tricks", ...(c.cta && { cta: known ? c.cta : "Custom CTA", customCta: known ? "" : c.cta }),
    hook: c.hook, keyMessage: c.keyMessage, pillar,
  };
}

/** After a studio created something from a briefing: remember it there and move the entry along. */
export async function linkBack(source: Source, link: Links, caption = "") {
  const now = Date.now(), kind = COLLECTION[source.type];
  if (source.type === "entry") {
    const e = await store.get<Entry>(kind, source.id);
    if (e) await store.put(kind, e.id, { ...e, ...link, caption: e.caption || caption, status: e.status === "Idea" || e.status === "Planned" ? "In Progress" : e.status, updatedAt: now } satisfies Entry);
  } else {
    const i = await store.get<Idea>(kind, source.id);
    if (i) await store.put(kind, i.id, { ...i, ...link, caption: i.caption || caption, status: "Used", updatedAt: now } satisfies Idea);
  }
}

const ENTRY_STATUS: Partial<Record<Status, EntryStatus>> = { "In Progress": "In Progress", Completed: "Ready", Published: "Published" };
/** Call when the user changes a project's status in a studio, so the calendar shows the same. */
export async function followStatus(p: Pick<Project, "source" | "status">) {
  const status = ENTRY_STATUS[p.status];
  if (p.source?.type !== "entry" || !status) return;
  const e = await store.get<Entry>("entries", p.source.id);
  if (e && e.status !== status) await store.put("entries", e.id, { ...e, status, updatedAt: Date.now() });
}
