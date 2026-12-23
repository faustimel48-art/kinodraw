import { AUDIENCES, CTAS, GOALS, TONES } from "../options";
import type { Content, Format } from "../strategy/types";
import type { Brief } from "../types";
import { nearest } from "./options";
import type { Item } from "./types";

/** The planner and the studios know fewer goals and formats than an idea does. */
const GOAL: Record<string, string> = { Reach: "Brand Awareness", Education: "Education", Engagement: "Engagement", Trust: "Trust", Authority: "Authority", Leads: "Lead Generation", Sales: "Lead Generation" };
const FORMAT: Record<string, Format> = { Reel: "Reel", Story: "Story", "Static post": "Static Post" };
const TYPE: Record<string, string> = {
  "Common mistakes": "Common Mistakes", "Problem and solution": "Problem & Solution", "Myth versus reality": "Myths & Facts", "Practical checklist": "Tips & Tricks", "Before and after": "Before & After Concept",
};

export function toContent(i: Item): Partial<Content> {
  return {
    title: (i.title || i.hook).slice(0, 200), topic: i.topic || i.title, hook: i.hook, keyMessage: i.description, goal: GOALS.includes(GOAL[i.goal]) ? GOAL[i.goal] : "Authority",
    audience: i.audience.length ? i.audience : AUDIENCES, cta: i.cta ? (CTAS.includes(i.cta) ? i.cta : i.cta.slice(0, 300)) : "Save this post", purpose: i.notes.slice(0, 1000), format: FORMAT[i.format] ?? "Carousel",
  };
}

/** The idea in words, for modules whose briefing has one text field. */
export const ideaText = (i: Item) => [i.title === i.hook ? i.topic || i.title : i.title, i.description, i.notes && `Notes: ${i.notes}`].filter(Boolean).join("\n");

/** The briefing a studio's form is filled with. */
export function toBriefing(i: Item): { content: Content; pillar: string; extra: Partial<Brief> } {
  const c = toContent(i), topic = [i.kind === "hook" ? i.topic || i.title : i.title, i.kind === "idea" && i.topic !== i.title && i.topic, i.notes].filter(Boolean).join("\n").slice(0, 1500);
  return {
    content: { title: i.hook || i.title, pillarId: "", format: "Carousel", purpose: "", caption: "", hook: "", goal: "", cta: "", audience: AUDIENCES, ...c, topic, keyMessage: i.description.slice(0, 1000) },
    pillar: i.pillar, extra: { contentType: TYPE[i.angle ?? ""] ?? "Educational", language: i.language, ...(i.tone && { tone: nearest(TONES, i.tone) }) },
  };
}
