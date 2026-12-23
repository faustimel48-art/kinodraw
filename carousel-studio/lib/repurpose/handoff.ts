import { store } from "@/lib/platform";
import { createProject } from "../create";
import { GOALS, MAX_SLIDES, MIN_SLIDES } from "../options";
import { FORMATS as REEL_FORMATS, LENGTHS } from "../reel/options";
import { autoMark, fitSeconds, speakSeconds } from "../reel/text";
import { createReel, put as putReel } from "../reel/store";
import type { Part, ReelBrief, Scene } from "../reel/types";
import { getBrand } from "../storage";
import { linkBack } from "../strategy/handoff";
import { newEntry, save } from "../strategy/store";
import type { Format as PlanFormat } from "../strategy/types";
import { uid, type Extras, type SlideCopy } from "../types";
import { formatOf, get } from "./formats";
import { changeVariation, logExport, planner } from "./store";
import { postText, variationText } from "./text";
import type { FormatId, Link, RepurposeProject, Variation } from "./types";

/** Sends finished variations to the other modules, in the shapes those modules work with. */

const extrasOf = (p: RepurposeProject, v: Variation, cta: string): Extras => ({
  title: titleOf(p, v), caption: get(v, "caption"), altCaption: "", cta, hashtags: get(v, "hashtags"), keywords: p.brief.keywords, firstComment: "",
});
export const titleOf = (p: RepurposeProject, v: Variation) => { const own = v.title.startsWith(formatOf(v.format).label) ? "" : v.title; return (own || p.title).slice(0, 80); };
const topicOf = (p: RepurposeProject) => (p.brief.topic.length > 2 ? p.brief.topic : p.title.padEnd(3, "."));

export async function toCarousel(p: RepurposeProject, v: Variation): Promise<string> {
  const brand = await getBrand();
  const parts = v.sections.filter((s) => ["cover", "slide", "cta"].includes(s.kind));
  let n = 0;
  const slides: SlideCopy[] = parts.map((s) => ({
    kind: s.kind === "cover" ? "hook" : s.kind === "cta" ? "cta" : (["problem", "context"] as const)[n++] ?? "value",
    headline: s.fields.headline.trim(), body: s.fields.body.trim(),
  }));
  const cta = get(v, "cta", "headline");
  const project = await createProject({
    topic: topicOf(p), audience: p.brief.audience, goal: GOALS.includes(p.goal) ? p.goal : GOALS[0], contentType: "Educational", tone: p.brief.tone,
    slides: Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, slides.length)), cta: "Custom CTA", customCta: (p.brief.cta || cta).slice(0, 300), language: p.brief.language,
  }, brand, brand.templateId, { slides, extras: extrasOf(p, v, cta), demo: v.demo });
  await sent(p, v, { module: "carousel", id: project.id, at: Date.now() }, "Carousel Studio");
  return `/projects/${project.id}`;
}

export async function toReel(p: RepurposeProject, v: Variation): Promise<string> {
  const parts = v.sections.filter((s) => ["hook", "scene", "cta"].includes(s.kind)), middle = parts.filter((s) => s.kind === "scene").length;
  let n = 0;
  const part = (kind: string): Part => (kind === "hook" ? "hook" : kind === "cta" ? "cta" : n++ === 0 ? "intro" : n === middle ? "value" : "main");
  const raw: Scene[] = parts.map((s) => ({ id: uid(), part: part(s.kind), seconds: 5, film: s.fields.film.trim(), camera: "", movement: "", spoken: autoMark(s.fields.spoken), overlay: s.fields.overlay.trim(), material: "" }));
  const spoken = raw.reduce((t, s) => t + Math.max(1.6, speakSeconds(s.spoken)), 0);
  const length = LENGTHS.reduce((a, b) => (Math.abs(b - spoken) < Math.abs(a - spoken) ? b : a));
  const cta = get(v, "cta", "spoken");
  const brief: ReelBrief = {
    topic: topicOf(p), category: "Educational Content", goal: p.goal, audience: p.brief.audience, tone: p.brief.tone,
    format: REEL_FORMATS[0].id, length, cta: p.brief.cta || cta, language: p.brief.language, notes: get(v, "concept"),
  };
  const reel = await createReel(brief, { demo: !!v.demo, title: titleOf(p, v), scenes: fitSeconds(raw, length), hooks: [], extras: extrasOf(p, v, cta) });
  // B-roll ideas become extra items on the reel's filming checklist.
  const broll = get(v, "broll").split("\n").map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim()).filter(Boolean);
  if (broll.length) await putReel("reels", { ...reel, ownTasks: broll.map((text) => ({ id: uid(), text: `B-roll: ${text}` })) });
  await sent(p, v, { module: "reel", id: reel.id, at: Date.now() }, "Reel Studio");
  return `/reels/p/${reel.id}`;
}

const PLAN_FORMAT: Record<FormatId, PlanFormat> = { carousel: "Carousel", reel: "Reel", stories: "Story", post: "Static Post", linkedin: "Static Post", snippets: "Static Post" };
const HOOK: Partial<Record<FormatId, [string, string?]>> = { carousel: ["cover", "headline"], reel: ["hook", "spoken"], stories: ["opener"], post: ["overlay"], linkedin: ["opening"] };
const CTA_FIELD: Partial<Record<FormatId, string>> = { carousel: "headline", reel: "spoken" };

export async function toCalendar(p: RepurposeProject, plan: { v: Variation; date: string; pillarId: string }[]) {
  await planner();
  for (const { v, date, pillarId } of plan) {
    const link = (m: Link["module"]) => v.links.findLast((l) => l.module === m)?.id;
    const only = v.format === "linkedin" ? "LinkedIn: " : v.format === "snippets" ? "Short texts: " : "";
    const entry = {
      ...newEntry(date, {
        title: `${only}${titleOf(p, v)}`, topic: topicOf(p), pillarId, format: PLAN_FORMAT[v.format], hook: HOOK[v.format] ? get(v, ...(HOOK[v.format] as [string, string])) : "",
        keyMessage: p.understanding?.message ?? "", goal: p.goal, audience: p.brief.audience, cta: p.brief.cta || get(v, "cta", CTA_FIELD[v.format] ?? "text"),
        purpose: `Repurposed from “${p.title}”`, caption: v.format === "stories" || v.format === "snippets" ? variationText(v) : postText(v),
      }),
      status: v.status === "Ready" ? "Ready" as const : "Planned" as const, projectId: link("carousel"), reelId: link("reel"),
    };
    await save("entries", entry);
    await changeVariation(p.id, v.id, (x) => ({ ...x, pillarId, links: [...x.links, { module: "calendar", id: entry.id, at: Date.now() }] }));
    await logExport(p.id, { what: "Content calendar", variationId: v.id });
  }
}

/** Remembers the link here, and in the calendar entry if there is one already. */
async function sent(p: RepurposeProject, v: Variation, link: Link, what: string) {
  await changeVariation(p.id, v.id, (x) => ({ ...x, links: [...x.links, link] }));
  await logExport(p.id, { what, variationId: v.id });
  const entry = v.links.findLast((l) => l.module === "calendar");
  if (entry) await linkBack({ type: "entry", id: entry.id }, link.module === "carousel" ? { projectId: link.id } : { reelId: link.id });
}

export const linkUrl = (l: Link) => (l.module === "carousel" ? `/projects/${l.id}` : l.module === "reel" ? `/reels/p/${l.id}` : `/strategy?tab=calendar&entry=${l.id}`);
const STORE = { carousel: "projects", reel: "reels", calendar: "entries" } as const;
/** What a variation was sent to may have been deleted there since. */
export const linkAlive = async (l: Link) => !!(await store.get(STORE[l.module], l.id));
