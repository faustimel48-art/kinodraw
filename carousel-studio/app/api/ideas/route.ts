import { aiConfigured, AiError, ask, respond } from "@/lib/ai";
import { complete, demo, finish, outputSchema, prompt, RequestSchema, SYSTEM } from "@/lib/hooks-ideas/tasks";

export const maxDuration = 300;

export async function POST(req: Request) {
  const p = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Something is missing. Check the topic and choose at least one audience." }, { status: 400 });
  const r = p.data;
  return respond(async () => {
    if (!aiConfigured()) {
      const d = demo(r);
      if ("error" in d) throw new AiError(d.error, 409);
      return d;
    }
    return finish(r, await ask(prompt(r), outputSchema(r.task), (v) => complete(r, v), SYSTEM));
  });
}
