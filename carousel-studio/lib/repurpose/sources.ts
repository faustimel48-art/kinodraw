import { store } from "@/lib/platform";
import type { Reel } from "../reel/types";
import { ideaText, toContent } from "../hooks-ideas/handoff";
import type { Item } from "../hooks-ideas/types";
import { copyOf } from "../templates";
import { plain, overlayPlain } from "../reel/text";
import type { Entry, Pillar, Strategy } from "../strategy/types";
import type { Project } from "../types";
import type { RepurposeBrief, RepurposeProject, Source } from "./types";

/** Existing Creator OS content as source material. `ref` is "<type>:<id>", also used in /repurpose/new?from=<ref>. */
export interface Loaded { title: string; source: Source; brief: Partial<RepurposeBrief>; pillarId?: string; goal?: string }
export interface Choice { ref: string; label: string }
const lines = (...x: (string | undefined | false)[]) => x.filter(Boolean).join("\n\n").trim();

const fromCarousel = (p: Project): Loaded => ({
  title: p.name, goal: p.brief.goal,
  source: { kind: "project", name: p.name, href: `/projects/${p.id}`, text: lines(...p.slides.map((s) => { const c = copyOf(s); return [c.headline, c.body].filter(Boolean).join("\n"); }), p.extras.caption) },
  brief: { topic: p.brief.topic.slice(0, 500), tone: p.brief.tone, language: p.brief.language, keywords: p.extras.keywords.slice(0, 500) },
});
const fromReel = (r: Reel): Loaded => ({
  title: r.title, goal: r.brief.goal,
  source: { kind: "project", name: r.title, href: `/reels/p/${r.id}`, text: lines(...r.scenes.map((s) => plain(s.spoken) || overlayPlain(s.overlay)), r.extras.caption) },
  brief: { topic: r.brief.topic.slice(0, 500), tone: r.brief.tone, language: r.brief.language, keywords: r.extras.keywords.slice(0, 500) },
});
const fromEntry = (e: Entry): Loaded => ({
  title: e.title, goal: e.goal, pillarId: e.pillarId,
  source: { kind: "project", name: e.title, href: `/strategy?tab=calendar&entry=${e.id}`, text: lines(e.title, e.topic !== e.title && e.topic, e.hook, e.keyMessage, e.caption) },
  brief: { topic: (e.topic || e.title).slice(0, 500), cta: e.cta.slice(0, 300) },
});
/** This module's names for the audiences Hook & Ideas knows. */
const AUDIENCE: Record<string, string> = { "Beauty Studio Owners": "Beauty studio owners", "PMU Artists": "Permanent make-up artists", "Lash & Brow Artists": "Lash and brow artists", "Nail Studios": "Nail studios", "Cosmetic Studios": "Cosmetic studios" };
const OBJECTIVE: Record<string, string> = { Leads: "Lead Generation", Sales: "Lead Generation" };
const fromIdea = (i: Item, pillars: Pillar[]): Loaded => ({
  title: i.title, goal: toContent(i).goal, pillarId: pillars.find((p) => p.name === i.pillar)?.id,
  source: { kind: "project", name: i.title, href: `/ideas/library?item=${i.id}`, text: lines(i.hook !== i.title && i.hook, ideaText(i)) },
  brief: { topic: (i.topic || i.title).slice(0, 500), language: i.language, cta: i.cta.slice(0, 300), ...(i.audience.length && { audience: i.audience.map((a) => AUDIENCE[a] ?? a).slice(0, 12) }), ...(i.tone && { tone: i.tone }), ...(i.goal && { objective: OBJECTIVE[i.goal] ?? i.goal }) },
});
export function fromStrategy(s: Strategy, week = -1): Loaded {
  const w = s.weeks[week], posts = s.posts.filter((p) => week < 0 || p.week === week);
  return {
    title: w?.theme || s.title, goal: s.input.goal,
    source: {
      kind: "theme", name: s.title, href: "/strategy",
      text: lines(w ? `${w.theme}\n${w.focus}` : `${s.title}\n${s.summary}`, !w && s.weeks.map((x) => `${x.theme}: ${x.focus}`).join("\n"), posts.map((p) => `- ${p.title}${p.keyMessage ? `: ${p.keyMessage}` : ""}`).join("\n")),
    },
    brief: { topic: (w?.theme || s.input.focus || s.title).slice(0, 500) },
  };
}

export async function listSources(): Promise<{ projects: { group: string; items: Choice[] }[]; themes: Choice[] }> {
  const by = <T extends { updatedAt: number }>(l: T[]) => l.sort((a, b) => b.updatedAt - a.updatedAt);
  const [p, r, e, s, i] = await Promise.all([store.getAll<Project>("projects"), store.getAll<Reel>("reels"), store.getAll<Entry>("entries"), store.getAll<Strategy>("strategies"), store.getAll<Item>("hooklab")]);
  return {
    projects: [
      { group: "Carousel Studio", items: by(p).map((x) => ({ ref: `carousel:${x.id}`, label: x.name })) },
      { group: "Reel Studio", items: by(r).map((x) => ({ ref: `reel:${x.id}`, label: x.title })) },
      { group: "Hook & Ideas", items: by(i.filter((x) => x.type === "item")).map((x) => ({ ref: `idea:${x.id}`, label: x.title })) },
      { group: "Content calendar", items: by(e).map((x) => ({ ref: `entry:${x.id}`, label: `${x.title} (${x.date})` })) },
    ].filter((g) => g.items.length),
    themes: by(s).flatMap((x) => [{ ref: `strategy:${x.id}`, label: x.title }, ...x.weeks.map((w, i) => ({ ref: `strategy:${x.id}:${i}`, label: `${x.title}, week ${i + 1}: ${w.theme}` }))]),
  };
}
export async function loadSource(ref: string): Promise<Loaded | null> {
  const [type, id, extra] = ref.split(":");
  if (type === "carousel") { const p = await store.get<Project>("projects", id); return p ? fromCarousel(p) : null; }
  if (type === "reel") { const r = await store.get<Reel>("reels", id); return r ? fromReel(r) : null; }
  if (type === "entry") { const e = await store.get<Entry>("entries", id); return e ? fromEntry(e) : null; }
  if (type === "idea") { const i = await store.get<Item>("hooklab", id); return i ? fromIdea(i, await store.getAll<Pillar>("pillars")) : null; }
  if (type === "strategy") { const s = await store.get<Strategy>("strategies", id); return s ? fromStrategy(s, extra === undefined ? -1 : +extra) : null; }
  if (type === "repurpose") { const p = await store.get<RepurposeProject>("repurpose", id); return p ? { title: p.title, source: p.source, brief: p.brief, pillarId: p.pillarId, goal: p.goal } : null; }
  return null;
}
