import type { z } from "zod";
import { MIN_SLIDES, outline } from "./options";
import type { GeneratedSchema } from "./schemas";

/** Turns the AI's answer into the shape the app stores. Each slide's job follows from its position. */
export function toResult(r: z.infer<typeof GeneratedSchema>) {
  const { slides, hashtags, keywords, ...rest } = r;
  const kinds = outline(Math.max(MIN_SLIDES, slides.length));
  return {
    demo: false,
    slides: slides.map((s, i) => ({ ...s, kind: kinds[i] })),
    extras: { ...rest, hashtags: hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "), keywords: keywords.join(", ") },
  };
}
