import { aiConfigured, ask, respond } from "@/lib/ai";
import { demoRegenerate } from "@/lib/demo";
import { regeneratePrompt } from "@/lib/prompt";
import { RegenSchema, RegeneratedSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const p = RegenSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "This slide can’t be regenerated. Check that the briefing has a topic." }, { status: 400 });
  const { brief, slides, index, instruction } = p.data;
  return respond(async () => {
    if (!aiConfigured()) return { demo: true, ...demoRegenerate(brief, slides, index, instruction) };
    return { demo: false, ...(await ask(regeneratePrompt(brief, slides, index, instruction), RegeneratedSchema)) };
  });
}
