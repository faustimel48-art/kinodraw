import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { SYSTEM } from "./prompt";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-6";
export const aiConfigured = () => !!process.env.ANTHROPIC_API_KEY;
/** On a public host the key must not be usable by strangers. */
export const aiLocked = () => !!process.env.VERCEL && !process.env.APP_PASSWORD;

export class AiError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

export async function ask<T extends z.ZodType>(prompt: string, schema: T, check: (v: z.infer<T>) => boolean = () => true, system = SYSTEM): Promise<z.infer<T>> {
  const client = new Anthropic();
  try {
    // The output occasionally misses the schema or the slide count; one more try usually fixes it.
    for (let attempt = 0; attempt < 2; attempt++) {
      const msg = await client.beta.messages
        .stream({
          model: MODEL,
          max_tokens: 32000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system,
          output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
          messages: [{ role: "user", content: prompt }],
        })
        .finalMessage();
      if (msg.stop_reason === "refusal") throw new AiError("The AI declined this topic. Rephrase it and try again.", 422);
      if (msg.stop_reason !== "end_turn") continue;
      const raw = msg.content.findLast((b) => b.type === "text")?.text ?? "";
      const parsed = schema.safeParse(JSON.parse(raw));
      if (parsed.success && check(parsed.data)) return parsed.data;
    }
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new AiError("The API key was rejected. Check ANTHROPIC_API_KEY on the server.");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("The AI is at its rate limit. Wait a minute and try again.", 429);
    if (e instanceof Anthropic.APIConnectionError) throw new AiError("The AI service can’t be reached. Check the internet connection.");
    if (e instanceof Anthropic.APIError) {
      console.error(e);
      throw new AiError(/credit balance/i.test(e.message) ? "Your Anthropic account has no credit left. Top it up in the Claude Console." : "The AI service returned an error. Try again in a moment.");
    }
    if (!(e instanceof SyntaxError)) throw e;
  }
  throw new AiError("The AI returned an incomplete result. Try again.");
}

export async function respond(run: () => Promise<object>): Promise<Response> {
  try {
    if (aiConfigured() && aiLocked())
      throw new AiError("AI is locked: this app is online without a password. Set APP_PASSWORD on the server.", 403);
    return Response.json(await run());
  } catch (e) {
    if (e instanceof AiError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
  }
}
