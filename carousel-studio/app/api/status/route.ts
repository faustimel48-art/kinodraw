import { aiConfigured, aiLocked, MODEL } from "@/lib/ai";

export const dynamic = "force-dynamic";

export function GET() {
  const ai = aiConfigured();
  return Response.json({ mode: !ai ? "demo" : aiLocked() ? "locked" : "ai", model: ai ? MODEL : null, password: !!process.env.APP_PASSWORD });
}
