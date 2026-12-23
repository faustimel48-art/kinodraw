import { z } from "zod";
import { MAX_SLIDES, MIN_SLIDES } from "./options";

const short = z.string().trim().max(200);
export const BriefSchema = z.object({
  topic: z.string().trim().min(3).max(1500),
  audience: z.array(short).min(1).max(12),
  goal: short, contentType: short, tone: short,
  slides: z.number().int().min(MIN_SLIDES).max(MAX_SLIDES),
  cta: short,
  customCta: z.string().trim().max(300).optional(),
  language: z.enum(["de", "en"]),
  hook: z.string().trim().max(500).optional(),
  keyMessage: z.string().trim().max(1000).optional(),
  pillar: z.string().trim().max(800).optional(),
});
export const KindSchema = z.enum(["hook", "problem", "context", "value", "cta"]);
export const CopySchema = z.object({ kind: KindSchema, headline: z.string().max(3000), body: z.string().max(5000) });
export const RegenSchema = z.object({
  brief: BriefSchema,
  slides: z.array(CopySchema).min(1).max(40),
  index: z.number().int().min(0),
  instruction: z.string().trim().min(1).max(600),
}).refine((v) => v.index < v.slides.length, "index out of range");

export const GeneratedSchema = z.object({
  slides: z.array(z.object({ kind: KindSchema, headline: z.string(), body: z.string() })),
  title: z.string(), caption: z.string(), altCaption: z.string(), cta: z.string(),
  hashtags: z.array(z.string()), keywords: z.array(z.string()), firstComment: z.string(),
});
export const RegeneratedSchema = z.object({ headline: z.string(), body: z.string() });
