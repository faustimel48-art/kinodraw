import { aiConfigured, ask, respond } from "@/lib/ai";
import { demoGenerate } from "@/lib/demo";
import { toResult } from "@/lib/generated";
import { generatePrompt } from "@/lib/prompt";
import { BriefSchema, GeneratedSchema } from "@/lib/schemas";

export const maxDuration = 300;

export async function POST(req: Request) {
  const brief = BriefSchema.safeParse(await req.json().catch(() => null));
  if (!brief.success) return Response.json({ error: "The briefing is incomplete. Add a topic and at least one audience." }, { status: 400 });
  return respond(async () => {
    if (!aiConfigured()) return { demo: true, ...demoGenerate(brief.data) };
    const r = await ask(generatePrompt(brief.data), GeneratedSchema, (v) => v.slides.length === brief.data.slides);
    return toResult(r);
  });
}
