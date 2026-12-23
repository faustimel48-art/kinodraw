import { AUDIENCES, CTAS } from "../options";
import { store } from "@/lib/platform";
import { toBriefing } from "../hooks-ideas/handoff";
import { getItem, markSent } from "../hooks-ideas/store";
import type { Brief, Project, Source, Status } from "../types";
import type { Reel, ReelBrief, ReelStatus } from "../reel/types";
import type { Content, Entry, EntryStatus, Idea, Links, Pillar } from "./types";

/** Connects the planner with the studios: the briefing travels there, link and status travel back. */
const COLLECTION = { entry: "entries", idea: "planideas" } as const;

/** Reel Studio has its own ideas under "idea". */
const PARAM = { entry: "entry", idea: "planidea", lab: "lab" } as const;
export const STUDIO = { carousel: "/create", reel: "/reels/new" } as const;
export const briefUrl = (studio: keyof typeof STUDIO, s: Source) => `${STUDIO[studio]}?${PARAM[s.type]}=${s.id}`;
/** Where "Edit Strategy" leads. */
export const strategyUrl = (s: Source) => (s.type === "lab" ? `/ideas/library?item=${s.id}` : s.type === "entry" ? `/strategy?tab=calendar&entry=${s.id}` : `/strategy?tab=ideas&idea=${s.id}`);

/** "lab" is an idea or hook from Hook & Ideas, the others come from the planner. */
export const sourceWords = (s: Source) => (s.type === "lab" ? { place: "Hook & Ideas", edit: "Open idea" } : { place: "your content strategy", edit: "Edit Strategy" });

export function sourceFrom(q: URLSearchParams): Source | null {
  for (const type of ["entry", "idea", "lab"] as const) { const id = q.get(PARAM[type]); if (id) return { type, id }; }
  return null;
}

export interface Handoff { source: Source; content: Content; pillar: string; extra?: Partial<Brief>; /** Planned day, empty for ideas. */ date: string }
export async function loadHandoff(source: Source): Promise<Handoff | null> {
  if (source.type === "lab") { const i = await getItem(source.id); return i ? { source, date: "", ...toBriefing(i) } : null; }
  const content = await store.get<Entry | Idea>(COLLECTION[source.type], source.id);
  if (!content) return null;
  const pillar = await store.get<Pillar>("pillars", content.pillarId);
  return { source, content, date: "date" in content ? content.date : "", pillar: pillar ? `${pillar.name}${pillar.purpose ? ` (${pillar.purpose})` : ""}`.slice(0, 700) : "" };
}

const TYPE_OF_GOAL: Record<string, string> = { Education: "Educational", "Problem Solving": "Problem & Solution", Authority: "Website Advice", "Lead Generation": "Business Advice" };
export function toBrief({ content: c, pillar, extra }: Handoff): Partial<Brief> {
  const known = CTAS.includes(c.cta) && c.cta !== "Custom CTA";
  return {
    topic: (c.topic || c.title).slice(0, 1500), audience: c.audience.length ? c.audience : AUDIENCES, goal: c.goal,
    contentType: TYPE_OF_GOAL[c.goal] ?? "Tips & Tricks", ...(c.cta && { cta: known ? c.cta : "Custom CTA", customCta: known ? "" : c.cta }),
    hook: c.hook, keyMessage: c.keyMessage, pillar, ...extra,
  };
}

const REEL_CATEGORY: Record<string, string> = { "Problem Solving": "Beauty Business Problems", Authority: "Website Tips", Trust: "Behind the Scenes", "Lead Generation": "Lead Generation", "Brand Awareness": "Branding" };
/** Key message and pillar travel in the notes, which the AI reads and the user can edit. */
export const toReelBrief = ({ source, content: c, pillar, extra }: Handoff): Partial<ReelBrief> => ({
  topic: (c.topic || c.title).slice(0, 1500), audience: c.audience.length ? c.audience : AUDIENCES, goal: source.type === "lab" && c.goal === "Brand Awareness" ? "Reach" : c.goal, category: REEL_CATEGORY[c.goal] ?? "Educational Content",
  ...(c.cta && { cta: c.cta }), hook: c.hook.slice(0, 300),
  notes: [c.keyMessage && `Key message: ${c.keyMessage}`, pillar && `Content pillar: ${pillar}`].filter(Boolean).join("\n").slice(0, 2000),
  ...(extra?.language && { language: extra.language }), ...(extra?.tone && { tone: extra.tone }),
});

/** After a studio created something from a briefing: remember it there and move the entry along. */
export async function linkBack(source: Source, link: Links, caption = "") {
  if (source.type === "lab") return markSent(source.id, link.reelId ? "reel" : "carousel");
  const now = Date.now(), kind = COLLECTION[source.type];
  if (source.type === "entry") {
    const e = await store.get<Entry>(kind, source.id);
    if (e) await store.put(kind, e.id, { ...e, ...link, caption: e.caption || caption, status: e.status === "Idea" || e.status === "Planned" ? "In Progress" : e.status, updatedAt: now } satisfies Entry);
  } else {
    const i = await store.get<Idea>(kind, source.id);
    if (i) await store.put(kind, i.id, { ...i, ...link, caption: i.caption || caption, status: "Used", updatedAt: now } satisfies Idea);
  }
}

const FROM_PROJECT: Partial<Record<Status, EntryStatus>> = { "In Progress": "In Progress", Completed: "Ready", Published: "Published" };
const FROM_REEL: Partial<Record<ReelStatus, EntryStatus>> = { "Script Ready": "In Progress", "Ready to Film": "In Progress", Filmed: "In Progress", Editing: "In Progress", Completed: "Ready", Published: "Published" };
async function follow(source: Source | undefined, status?: EntryStatus, date?: string) {
  if (source?.type !== "entry") return;
  const e = await store.get<Entry>("entries", source.id);
  if (!e) return;
  const next = { ...e, status: status ?? e.status, date: date || e.date };
  if (next.status !== e.status || next.date !== e.date) await store.put("entries", e.id, { ...next, updatedAt: Date.now() });
}
/** Call when the user changes status or date in a studio, so the calendar shows the same. */
export const followStatus = (p: Pick<Project, "source" | "status">) => follow(p.source, FROM_PROJECT[p.status]);
export const followReel = (r: Pick<Reel, "source" | "status" | "publishDate">) => follow(r.source, FROM_REEL[r.status], r.publishDate);
