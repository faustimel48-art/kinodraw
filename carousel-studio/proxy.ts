import { NextResponse, type NextRequest } from "next/server";

/** One shared password for the whole app when APP_PASSWORD is set. Any user name works. */
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  const [scheme, value] = (req.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && value) {
    try {
      const plain = new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)));
      if (plain.slice(plain.indexOf(":") + 1) === password) return NextResponse.next();
    } catch { /* malformed header: ask again */ }
  }
  return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Carousel Studio", charset="UTF-8"' } });
}
