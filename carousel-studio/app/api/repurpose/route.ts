import { aiConfigured, AiError, ask, respond } from "@/lib/ai";
import { BAD_REQUEST, NEEDS_AI, parseRequest, runTask } from "@/lib/repurpose/tasks";

export const maxDuration = 300;

export async function POST(req: Request) {
  const r = parseRequest(await req.json().catch(() => null));
  if (!r) return Response.json({ error: BAD_REQUEST }, { status: 400 });
  return respond(async () => {
    const result = await runTask(r, aiConfigured() ? (system, prompt, schema, check) => ask(prompt, schema, check, system) : null);
    if (!result) throw new AiError(NEEDS_AI, 409);
    return result;
  });
}
