import { aiConfigured, ask, respond } from "@/lib/ai";
import { REEL_SYSTEM } from "@/lib/reel/prompt";
import { anyTask } from "@/lib/reel/tasks";

export const maxDuration = 300;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const task = anyTask(body?.task), input = task?.input.safeParse(body.input);
  if (!task || !input?.success) return Response.json({ error: "Something is missing. Check that the reel has a topic and an audience." }, { status: 400 });
  return respond(async () => {
    if (!aiConfigured()) return { demo: true, ...task.demo(input.data) };
    let result: object | null = null;
    await ask(task.prompt(input.data), task.output, (v) => (result = task.finish(v, input.data)) !== null, REEL_SYSTEM);
    return { demo: false, ...result! };
  });
}
