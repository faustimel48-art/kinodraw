import { aiConfigured, ask, respond } from "@/lib/ai";
import { taskNamed } from "@/lib/strategy/tasks";

export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ task: string }> }) {
  const task = taskNamed((await params).task);
  if (!task) return Response.json({ error: "Unknown AI task." }, { status: 404 });
  const input = task.input.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Some details are missing or too long. Check the fields and try again." }, { status: 400 });
  return respond(async () => {
    if (!aiConfigured()) return { demo: true, ...task.demo(input.data) };
    const r = await ask(task.prompt(input.data), task.output, (o) => task.check(o, input.data), task.system);
    return { demo: false, ...(r as object) };
  });
}
