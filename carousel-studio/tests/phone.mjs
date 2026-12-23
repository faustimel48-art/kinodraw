// Phone app in an emulated iPhone, inside a sandboxed frame like Claude's, with stand-ins for Claude's page functions.
// npm run build:phone && node tests/phone.mjs [output folder]
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { reelAnswer } from "./reel-answers.mjs";
import { repurposeAnswer } from "./repurpose-answers.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "test-output";
fs.mkdirSync(OUT, { recursive: true });
const app = fs.readFileSync(new URL("../phone-dist/index.html", import.meta.url));
const docs = new Map(), blobs = new Map(), saves = [], prompts = [];
const srv = http.createServer((q, r) => {
  const cors = { "access-control-allow-origin": "*" };
  if (q.url === "/app") return r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(app);
  if (q.url.startsWith("/_blob/")) { const b = blobs.get(q.url.slice(7)); return r.writeHead(b ? 200 : 404, { ...cors, "content-type": "image/png" }).end(b); }
  r.writeHead(200, { "content-type": "text/html" }).end(`<meta name=viewport content="width=device-width"><style>body{margin:0}iframe{border:0;width:100vw;height:100dvh;display:block}</style><iframe id=f sandbox="${q.url === "/opaque" ? "allow-scripts" : "allow-scripts allow-same-origin"}" src="/app"></iframe>`);
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const browser = await chromium.launch();
const errors = [];
async function phone(where) {
  const c = await browser.newContext({ ...devices["iPhone 13"], defaultBrowserType: undefined, ...(where === "/" && { viewport: { width: 360, height: 640 } }) }); // the second round is a small phone
  await c.exposeFunction("__set", (k, v) => { docs.set(k, v); });
  await c.exposeFunction("__list", (s) => [...docs].filter(([k]) => k.startsWith(s + "/")).map(([, v]) => v));
  await c.exposeFunction("__up", (b64) => { const id = "b" + blobs.size; blobs.set(id, Buffer.from(b64, "base64")); return id; });
  await c.exposeFunction("__save", (name, b64) => { saves.push({ name, data: Buffer.from(b64, "base64") }); });
  await c.exposeFunction("__ask", (p) => { prompts.push(p); if (p.includes("Reels for Bylunalistudio")) return reelAnswer(p.split("\n\n---\n\n")[1]);
    if (p.startsWith("You repurpose content")) return repurposeAnswer(p);
    const post = (i) => ({ title: `Beitrag ${i}`, topic: `Thema ${i}`, pillar: i % 2 ? "Expertise" : "Education", format: "Carousel", hook: `Hook ${i}`, keyMessage: "Kern", goal: "Trust", cta: "Save this post", purpose: "Zweck" });
    if (/Write a content strategy/.test(p)) return { title: "KI Plan", summary: "Kurz", weeks: Array.from({ length: 4 }, (_, w) => ({ theme: `Thema ${w}`, focus: "Fokus", posts: [0, 1, 2].map((i) => post(w * 3 + i)) })) };
    if (/^[^]*Develop exactly 3 content ideas/.test(p)) return { ideas: [1, 2, 3].map((i) => ({ title: `Idee ${i}`, description: "D", topic: "T", audience: ["PMU Artists"], pillar: "Expertise", format: "Reel", goal: "Trust", hook: `Ideen-Hook ${i}`, cta: "C", angle: "Common mistakes" })) };
    if (/Her message:/.test(p)) return { reply: "KI Antwort", posts: [post(99)] };
    const n = +(p.match(/exactly (\d+) slides/)?.[1] ?? 0);
    return n ? { slides: Array.from({ length: n }, (_, i) => ({ kind: "value", headline: `Überschrift ${i + 1}`, body: `Text ${i + 1}` })), title: "KI Titel", caption: "Cap", altCaption: "Alt", cta: "C", hashtags: ["pmu"], keywords: ["k"], firstComment: "F" } : { headline: "Neuer Hook", body: "Neu" }; });
  await c.addInitScript(() => {
    const b64 = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
    const ns = {
      db: { doc: (k) => ({ set: (v) => window.__set(k, v) }), collection: (s) => ({ get: async () => ({ metadata: { fromCache: false }, docs: (await window.__list(s)).map((v) => ({ data: () => v })) }) }) },
      assets: { upload: async (b) => ({ id: await window.__up(await b64(b)) }) },
      sample: Object.assign(async () => {}, { json: (p) => window.__ask(p) }),
      downloads: { save: async ({ filename, data }) => { await window.__save(filename, await b64(data)); return { status: "saved" }; } },
    };
    window.claude = { use: async (n) => ns[n] ?? null };
  });
  const p = await c.newPage(); p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && !/favicon/.test(m.location().url) && errors.push(m.text()));
  await p.goto(base + where);
  return { p, f: p.frameLocator("#f"), shot: (n) => p.screenshot({ path: `${OUT}/${n}.png` }) };
}
/** Taps a page in the bar at the bottom, or in the menu behind "More". */
const go = async (f, n) => { const at = f.locator("nav:visible").getByText(n, { exact: true }); if (!(await at.count())) await f.getByRole("button", { name: "More", exact: true }).tap(); await at.last().tap(); };
const step = async (n, fn) => { await fn(); console.log("ok  ", n); };
const size = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];
const project = () => JSON.parse([...docs].filter(([k, v]) => k.startsWith("projects/") && !v.deleted).at(-1)[1].json);
const T = (s, r) => s.els.find((e) => e.role === r)?.text;
let a;
try {
  for (const where of process.argv[3] ? [process.argv[3]] : ["/opaque", "/"]) {
    docs.clear(); blobs.clear(); saves.length = 0;
    const tag = where === "/" ? "normal" : "opaque";
    a = await phone(where); const { p, f, shot } = a;
    const b = (name) => f.getByRole("button", { name, exact: true });
    await step(`${tag}: home, no sideways scrolling`, async () => {
      await f.getByRole("heading", { name: "Welcome to your studio" }).waitFor(); await p.waitForTimeout(700); await shot(`${tag}-1-home`);
      for (const n of ["Strategy", "Ideas", "Repurpose", "Templates", "Brand Kit", "Settings", "My Projects", "Create Carousel"]) { await go(f, n); await p.waitForTimeout(250); assert.ok(await f.locator("html").evaluate((e) => e.scrollWidth <= innerWidth), `${n} is too wide`); }
    });
    await step(`${tag}: Claude writes the carousel`, async () => {
      await f.getByLabel("Topic").fill("Mehr Buchungen"); await shot(`${tag}-2-create`);
      await b("Generate My Carousel").tap(); await f.getByTestId("stage").waitFor(); await p.waitForTimeout(800); await shot(`${tag}-3-editor`);
      const head = await f.locator("header").boundingBox(); assert.ok(head.height < 115, `editor header is ${head.height}px high`);
      assert.equal(project().slides.length, 8); assert.equal(project().name, "KI Titel"); assert.match(prompts.at(-1), /Mehr Buchungen/); assert.match(prompts.at(-1), /Bylunalistudio/);
    });
    await step(`${tag}: select on the canvas, rewrite with AI`, async () => {
      const h = project().slides[0].els.find((e) => e.role === "headline"), box = await f.getByTestId("stage").boundingBox(), k = box.width / 1080;
      await p.touchscreen.tap(box.x + (h.x + 80) * k, box.y + (h.y + 40) * k); await f.getByRole("combobox", { name: "Font", exact: true }).waitFor(); await p.waitForTimeout(400); await shot(`${tag}-4-panel`);
      await b("AI").tap(); await b("Generate a stronger hook").tap(); await f.getByText("Slide 1 rewritten").waitFor(); await p.waitForTimeout(700);
      assert.equal(T(project().slides[0], "headline"), "Neuer Hook"); assert.equal(T(project().slides[1], "headline"), "Überschrift 2");
      await b("AI").tap(); await b("Move slide down").tap(); await p.waitForTimeout(700); assert.equal(T(project().slides[1], "headline"), "Neuer Hook");
    });
    await step(`${tag}: Claude plans, the plan is in the database, the assistant answers`, async () => {
      const rows = (k) => [...docs].filter(([d, v]) => d.startsWith(k + "/") && !v.deleted).map(([, v]) => JSON.parse(v.json));
      const d = await phone(where), g = d.f, h = (name) => g.getByRole("button", { name, exact: true });
      await g.locator("nav:visible").getByText("Strategy", { exact: true }).tap(); await g.getByRole("link", { name: "Create content plan" }).first().tap();
      await g.getByLabel("Campaign or monthly focus").fill("Mehr Anfragen"); await h("Generate 12 posts").tap(); await g.getByRole("heading", { name: "KI Plan" }).waitFor(); await d.shot(`${tag}-8-plan`);
      assert.match(prompts.at(-1), /JSON Schema/); await h("Add all 12 to calendar").tap(); await g.getByRole("link", { name: "See the calendar" }).waitFor(); await d.p.waitForTimeout(300);
      assert.equal(rows("entries").length, 12); assert.equal(rows("pillars").length, 6); assert.equal(rows("strategies")[0].title, "KI Plan");
      await g.getByRole("link", { name: "Assistant", exact: true }).tap(); await h("What should I post this week?").tap(); await g.getByText("KI Antwort").waitFor(); assert.match(prompts.at(-1), /KI Plan/); assert.match(prompts.at(-1), /Beitrag 3/);
      await h("Create Carousel").tap(); await g.getByText("Briefing taken from “Beitrag 99”").waitFor(); assert.equal(await g.getByRole("textbox", { name: /^Hook/ }).inputValue(), "Hook 99");
      await d.p.close();
      const e = await phone(where); await e.f.locator("nav:visible").getByText("Strategy", { exact: true }).tap(); await e.f.getByRole("heading", { name: "KI Plan" }).waitFor(); await e.p.close();
    });
    await step(`${tag}: a text becomes a carousel and a reel, and stays in the database`, async () => {
      const rows = () => [...docs].filter(([k, v]) => k.startsWith("repurpose/") && !v.deleted).map(([, v]) => JSON.parse(v.json));
      const d = await phone(where), g = d.f, h = (name) => g.getByRole("button", { name, exact: true });
      await go(g, "Repurpose"); await g.getByRole("link", { name: "New project" }).first().tap();
      await g.getByLabel("Original content").fill("Ein Ab-Preis hilft beiden Seiten.\nDie Kundin weiß, worauf sie sich einlässt."); await h("Generate variations").tap();
      await g.getByRole("tab", { name: "Instagram Reel" }).waitFor(); await g.getByRole("tab", { name: "Instagram Carousel" }).waitFor(); await d.shot(`${tag}-9-repurpose`);
      assert.ok(await g.locator("html").evaluate((e) => e.scrollWidth <= innerWidth), "too wide");
      await h("Shorten").tap(); await g.getByText("Shorten: done").waitFor(); await d.p.waitForTimeout(500);
      const [r] = rows(); assert.deepEqual(r.variations.map((v) => v.format), ["carousel", "reel"]); assert.equal(r.understanding.message, "KI Kernaussage");
      const n = saves.length; await h("Export").tap(); await g.getByRole("button", { name: "Download PDF" }).tap(); await g.getByText("PDF downloaded").waitFor(); assert.equal(saves.length, n + 1); assert.equal(saves[n].data.subarray(0, 4).toString(), "%PDF"); await g.getByRole("dialog").getByRole("button", { name: "Close" }).tap(); saves.length = n;
      await d.p.close();
    });
    await step(`${tag}: Hook & Ideas: Claude writes ideas, saving reaches the database, one opens in the studio`, async () => {
      const d = await phone(where), g = d.f, h = (name) => g.getByRole("button", { name, exact: true });
      await g.locator("nav:visible").getByText("Ideas", { exact: true }).tap(); await g.getByRole("link", { name: "Generate Ideas" }).first().tap(); await g.getByLabel("Number of ideas").selectOption("3"); await h("Generate Ideas").tap();
      await g.getByText("Ideen-Hook 3").waitFor(); assert.match(prompts.at(-1), /content strategist/); await d.shot(`${tag}-9-ideas`);
      await h("Create Carousel").first().tap(); await g.getByText("in Hook & Ideas").waitFor(); assert.equal(await g.getByRole("textbox", { name: /^Hook/ }).inputValue(), "Ideen-Hook 1"); await d.p.waitForTimeout(300);
      assert.ok([...docs].some(([k, v]) => k.startsWith("hooklab/") && /Ideen-Hook 1/.test(v.json)));
      for (const [to, field] of [["Create Reel", "Hook to start with"], ["Repurpose Content", /^Text from your project/]]) {
        await go(g, "Hook & Ideas"); await g.getByRole("link", { name: "Library", exact: true }).tap(); await h(to).first().tap(); await g.getByLabel(field).waitFor(); await d.p.waitForTimeout(400); assert.match(await g.getByLabel(field).inputValue(), /Ideen-Hook 1/); await d.shot(`${tag}-9-${to.split(" ")[1].toLowerCase()}`);
      }
      await d.p.close();
    });
    await step(`${tag}: photo`, async () => {
      await b("Images").tap(); const [fc] = await Promise.all([p.waitForEvent("filechooser"), b("Upload image").tap()]); await fc.setFiles(new URL("../public/bl-logo.png", import.meta.url).pathname);
      await f.getByLabel(/^Zoom/).waitFor(); await p.waitForTimeout(800); assert.equal(blobs.size, 1); await shot(`${tag}-5-photo`);
    });
    await step(`${tag}: save slide and ZIP`, async () => {
      await b("Export").tap(); await f.getByRole("img", { name: "Slide 8" }).last().waitFor(); await p.waitForTimeout(700); await shot(`${tag}-6-export`);
      await b("Download slide 1 as PNG").tap(); await p.waitForTimeout(700); assert.deepEqual(size(saves[0].data), [1080, 1350]);
      await b("Download all as ZIP").tap(); await f.getByText("ZIP downloaded").waitFor(); assert.match(saves[1].name, /\.zip$/);
      await b("Save as PDF").tap(); await p.waitForTimeout(1200); assert.match(saves[2].name, /\.pdf$/); await b("Close").tap();
    });
    await step(`${tag}: a second device sees project and photo; deleting sticks`, async () => {
      const d = await phone(where); await d.f.getByText("Welcome back").waitFor(); await d.p.waitForTimeout(900); await d.shot(`${tag}-7-second-device`);
      await d.f.getByRole("link", { name: /KI Titel/ }).first().tap(); await d.f.getByTestId("stage").waitFor(); await d.f.getByRole("button", { name: "Images", exact: true }).tap(); await d.f.getByRole("button", { name: /^Use bl-logo/ }).waitFor();
      await d.f.getByLabel("Back to My Projects").tap(); await d.f.getByRole("button", { name: /^Delete KI/ }).tap(); await d.f.getByRole("button", { name: "Delete project" }).tap(); await d.f.getByText("Project deleted").waitFor(); await d.p.waitForTimeout(300);
      await p.reload(); await f.getByRole("heading", { name: "Welcome to your studio" }).waitFor();
    });
    await step(`${tag}: reel studio, from idea to PDF`, async () => {
      const wide = async (n) => assert.ok(await f.locator("html").evaluate((e) => e.scrollWidth <= innerWidth), `${n} is too wide`), nav = (n) => f.locator("nav:visible").getByText(n, { exact: true }).last().tap();
      const reel = () => JSON.parse([...docs].filter(([k, v]) => k.startsWith("reels/") && !v.deleted).at(-1)[1].json);
      await nav("Reels"); await f.getByRole("heading", { name: "Reel Studio" }).waitFor(); await wide("dashboard");
      for (const n of ["Projects", "Hooks", "Create", "Ideas"]) { await nav(n); await p.waitForTimeout(250); await wide(n); }
      await b("Generate Ideas").tap(); await f.getByText("6 new ideas saved").waitFor(); await shot(`${tag}-8-ideas`); await wide("idea list");
      await b("Write the script").first().tap(); await f.getByRole("tab", { name: "Scenes" }).waitFor(); await p.waitForTimeout(700); assert.equal(reel().title, "KI Reel"); assert.ok(!reel().demo); await shot(`${tag}-9-script`);
      for (const t of ["Scenes", "Voiceover", "Text overlays", "Caption", "Checklist", "Details", "Script"]) { await f.getByRole("tab", { name: t }).tap(); await p.waitForTimeout(200); await wide(t); await shot(`${tag}-tab-${t.replace(" ", "-")}`); }
      saves.length = 0; await b("Export").tap();
      for (const x of ["Storyboard as PDF", "Script document as PDF", "Scene checklist as PDF", "Script as TXT"]) { await b(`Download ${x}`).tap(); await p.waitForTimeout(900); }
      assert.deepEqual(saves.map((x) => x.data.subarray(0, 4).toString("latin1") === "%PDF"), [true, true, true, false]); await b("Close").tap();
      const d = await phone(where); await d.f.locator("nav:visible").getByText("Reels", { exact: true }).tap(); await d.f.getByText("KI Reel").first().waitFor();
    });
  }
  await step("no browser errors", async () => assert.deepEqual(errors, []));
  console.log("\nAll phone checks passed.");
} catch (e) { await a?.shot("FAILED-phone"); console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); srv.close(); }
