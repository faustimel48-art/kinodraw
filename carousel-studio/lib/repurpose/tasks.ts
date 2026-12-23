import type { z } from "zod";
import { demoAnalyse, demoFormat } from "./demo";
import { complete, kindOf, type Answer } from "./formats";
import { analysePrompt, formatPrompt, REPURPOSE_SYSTEM, rewritePrompt } from "./prompt";
import { AnalysisSchema, answerSchema, kindSchema, RequestSchema, type RepurposeRequest } from "./schemas";

/** How a text gets written: the server uses the API key, the phone app the viewer's own Claude. */
export type Writer = <T extends z.ZodType>(system: string, prompt: string, schema: T, check: (v: z.infer<T>) => boolean) => Promise<z.infer<T>>;

export const BAD_REQUEST = "Something is missing or too long. Check the original content and choose at least one audience.";
export const NEEDS_AI = "Rewriting needs the AI, and demo mode only arranges your own sentences. Connect the AI in Settings.";

export interface Analysis { topic: string; message: string; points: string[]; limits: string; pillar: string }
export type TaskResult = { demo: boolean } & ({ analysis: Analysis } | { answer: Answer } | { fields: Record<string, string> });

export const parseRequest = (body: unknown) => RequestSchema.safeParse(body).data ?? null;

/** Returns null when the task can't be done without the AI. */
export async function runTask(r: RepurposeRequest, write: Writer | null): Promise<TaskResult | null> {
  const c = r.context;
  if (r.task === "analyse")
    return write ? { demo: false, analysis: await write(REPURPOSE_SYSTEM, analysePrompt(c, r.pillars), AnalysisSchema, (v) => !!v.message.trim() && v.points.length > 0) } : { demo: true, analysis: demoAnalyse(c) };
  if (r.task === "generate")
    return write ? { demo: false, answer: (await write(REPURPOSE_SYSTEM, formatPrompt(c, r.format), answerSchema(r.format), (v) => complete(r.format, v as Answer))) as Answer } : { demo: true, answer: demoFormat(c, r.format) };
  if (!write) return null;
  const prompt = rewritePrompt(c, r.format, r.sections, r.instruction, r.target);
  if (r.target === undefined)
    return { demo: false, answer: (await write(REPURPOSE_SYSTEM, prompt, answerSchema(r.format), (v) => complete(r.format, v as Answer))) as Answer };
  const kind = kindOf(r.format, r.sections[r.target].kind)!;
  return { demo: false, fields: (await write(REPURPOSE_SYSTEM, prompt, kindSchema(kind), (v) => Object.values(v).some((x) => String(x).trim()))) as Record<string, string> };
}
