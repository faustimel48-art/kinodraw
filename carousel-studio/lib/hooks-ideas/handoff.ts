import { AUDIENCES } from "../options";
import type { Brief } from "../types";
import type { Item } from "./types";

const GOAL: Record<string, string> = { Reach: "Brand Awareness", Engagement: "Engagement", Education: "Education", Trust: "Authority", Authority: "Authority", Leads: "Lead Generation", Sales: "Lead Generation" };
const TYPE: Record<string, string> = {
  "Common mistakes": "Common Mistakes", "Problem and solution": "Problem & Solution", "Myth versus reality": "Myths & Facts", "Practical checklist": "Tips & Tricks", "Before and after": "Before & After Concept",
};

/** The idea in words, for modules whose briefing has one text field. */
export const ideaText = (i: Item) => [i.title === i.hook ? i.topic || i.title : i.title, i.description, i.notes && `Notes: ${i.notes}`].filter(Boolean).join("\n");

export function toCarousel(i: Item): { brief: Partial<Brief>; other: string } {
  return {
    brief: {
      topic: ideaText(i).slice(0, 1500), hook: i.hook.slice(0, 300), audience: i.audience.filter((a) => AUDIENCES.includes(a)), goal: GOAL[i.goal] ?? "Education",
      contentType: TYPE[i.angle ?? ""] ?? "Educational", language: i.language, ...(i.tone && { tone: i.tone }), ...(i.cta && { cta: "Custom CTA", customCta: i.cta.slice(0, 300) }),
    },
    other: i.audience.filter((a) => !AUDIENCES.includes(a)).join(", "),
  };
}
