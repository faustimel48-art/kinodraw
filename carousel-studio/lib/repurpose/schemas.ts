import { z } from "zod";
import { FORMATS, formatOf, type KindSpec } from "./formats";
import { MAX_SOURCE } from "./options";
import type { FormatId } from "./types";

const short = z.string().trim().max(300);
const ContextSchema = z.object({
  source: z.string().trim().min(3).max(MAX_SOURCE),
  brief: z.object({
    topic: z.string().trim().max(500), audience: z.array(short).min(1).max(12), objective: short, tone: short,
    keywords: z.string().trim().max(500), cta: short, language: z.enum(["de", "en"]),
  }),
  understanding: z.object({ message: z.string().max(3000), points: z.array(z.string().max(1500)).max(20), limits: z.string().max(2000) }).nullable(),
  brand: z.object({ handle: short, tone: short, positioning: z.string().max(3000), voice: z.string().max(5000).optional() }),
  pillar: z.string().max(1000).optional(),
});
const format = z.enum(FORMATS.map((f) => f.id) as [FormatId, ...FormatId[]]);
const SectionSchema = z.object({ id: z.string(), kind: z.string().max(40), fields: z.record(z.string(), z.string().max(8000)), edited: z.boolean().optional() });

export const RequestSchema = z.discriminatedUnion("task", [
  z.object({ task: z.literal("analyse"), context: ContextSchema, pillars: z.array(short).max(20) }),
  z.object({ task: z.literal("generate"), context: ContextSchema, format }),
  z.object({
    task: z.literal("rewrite"), context: ContextSchema, format, sections: z.array(SectionSchema).min(1).max(40),
    instruction: z.string().trim().min(1).max(1000), target: z.number().int().min(0).optional(),
  }).refine((r) => r.sections.every((s) => formatOf(r.format).kinds.some((k) => k.key === s.kind)) && (r.target === undefined || r.target < r.sections.length), "unknown part"),
]);
export type RepurposeRequest = z.infer<typeof RequestSchema>;

export const AnalysisSchema = z.object({ topic: z.string(), message: z.string(), points: z.array(z.string()), limits: z.string(), pillar: z.string() });
export const kindSchema = (k: KindSpec) => z.object(Object.fromEntries(k.fields.map((f) => [f.key, z.string()])));
export const answerSchema = (id: FormatId) => z.object(Object.fromEntries(formatOf(id).kinds.map((k) => [k.key, k.min ? z.array(kindSchema(k)) : kindSchema(k)])));
