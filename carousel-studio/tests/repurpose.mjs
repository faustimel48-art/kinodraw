// Content Repurposing, from pasted text to studio, calendar and export: with a stand-in for the AI service, then in demo mode.
// Run "npm run build" first, then: node tests/repurpose.mjs [output folder]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { repurposeAnswer } from "./repurpose-answers.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright"), JSZip = require("jszip"), { PDFDocument } = require("pdf-lib");
const OUT = process.argv[2] ?? "test-output";
fs.mkdirSync(OUT, { recursive: true });

const asked = []; let failOn = "", slow = 0;
const ai = http.createServer(async (q, r) => {
  let raw = ""; for await (const c of q) raw += c;
  const j = JSON.parse(raw), p = j.messages[0].content;
  asked.push({ p, system: j.system });
  if (failOn && p.includes(failOn)) return r.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "no" } }));
  if (slow) await new Promise((ok) => setTimeout(ok, slow));
  const text = JSON.stringify(repurposeAnswer(p));
  r.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (type, d) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  ev("message_start", { message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  ev("content_block_delta", { index: 0, delta: { type: "text_delta", text } });
  ev("content_block_stop", { index: 0 }); ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }); ev("message_stop", {}); r.end();
}).listen(4020);
const servers = [];
async function serve(port, env) {
  const s = spawn("node_modules/.bin/next", ["start", "-p", String(port)], { env: { ...process.env, ANTHROPIC_API_KEY: "", ...env }, stdio: "ignore" });
  servers.push(s);
  for (let i = 0; i < 80; i++) { if (await fetch(`http://localhost:${port}/api/status`).then((r) => r.ok, () => false)) return `http://localhost:${port}`; await new Promise((r) => setTimeout(r, 250)); }
  throw new Error("server did not start");
}
const browser = await chromium.launch();
const SOURCE = "Viele Studios schreiben „Preis auf Anfrage“ auf ihre Website.\nDas kostet sie Anfragen, weil neue Kundinnen nicht gern nachfragen.\nEin Ab-Preis hilft beiden Seiten.\nDie Kundin weiß, worauf sie sich einlässt. Das Studio bekommt passendere Anfragen.";

async function open(url, name) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await c.newPage(); page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/status of (409|502)/.test(m.text()) && errors.push(m.text()));
  const shot = (n, fullPage = false) => page.screenshot({ path: `${OUT}/repurpose-${n}.png`, fullPage });
  return {
    page, errors, shot, url,
    step: async (n, fn) => { try { await fn(); console.log("ok  ", name, "|", n); } catch (e) { await shot(`FAILED-${name}`); console.log("FAIL", name, "|", n); throw e; } },
    btn: (n, exact = true) => page.getByRole("button", { name: n, exact }),
    link: (n, exact = true) => page.getByRole("link", { name: n, exact }),
    part: (n) => page.getByRole("group", { name: n, exact: true }),
    toast: (t) => page.getByText(t).first().waitFor(),
    clip: () => page.evaluate(() => navigator.clipboard.readText()),
    all: (s) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), s),
    grab: async (click) => { const [d] = await Promise.all([page.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; },
  };
}

async function withAi(url) {
  const t = await open(url, "ai"), { page, step, btn, link, part, toast, clip, all, grab, shot, errors } = t;
  const settled = async () => { await page.getByText("Saved", { exact: true }).first().waitFor(); };
  const project = async () => { await settled(); return (await all("repurpose")).sort((a, b) => b.updatedAt - a.updatedAt)[0]; };
  const variation = async (f) => (await project()).variations.find((v) => v.format === f);
  const tab = (n) => page.getByRole("tab", { name: n, exact: true });

  await step("empty dashboard, reached through the navigation", async () => {
    await page.goto(url); await link("Content Repurposing").click(); await page.getByRole("heading", { name: "Start with something you already have" }).waitFor(); await page.waitForTimeout(400); await shot("01-empty");
  });
  await step("form checks its fields, unsent text survives a reload", async () => {
    await link("New project").click(); await btn("Generate variations").click(); await toast("Add your original content first.");
    await page.getByLabel("Original content").fill(SOURCE); await page.reload(); await page.getByLabel("Original content").waitFor();
    await page.waitForFunction((s) => document.querySelector("textarea")?.value === s, SOURCE);
  });
  await step("all six formats, one fails and is retried", async () => {
    for (const f of ["Instagram Stories", "Static Post", "LinkedIn Post", "Short-form Text"]) await btn(f, false).click();
    await page.getByLabel("Keywords (optional)").fill("PMU Website"); await shot("02-new", true);
    failOn = "this format: LinkedIn Post"; slow = 1500;
    await btn("Generate variations").click(); await page.getByText("Reading your content").waitFor(); await shot("03-working");
    await tab("Short-form Text").waitFor(); await page.getByRole("alert").filter({ hasText: "LinkedIn Post" }).waitFor();
    failOn = ""; slow = 0; await btn("Try again").click(); await tab("LinkedIn Post").waitFor();
    const p = await project();
    assert.deepEqual(p.variations.map((v) => v.format), ["carousel", "reel", "stories", "post", "linkedin", "snippets"]);
    assert.equal(p.status, "In Progress"); assert.equal(p.title, "Preise auf der Website"); assert.equal(p.pillarId, "expertise"); assert.equal(p.understanding.message, "KI Kernaussage");
  });
  await step("the AI got source, message, brand and pillar", async () => {
    const first = asked[0], reel = asked.find((a) => a.p.includes("this format: Instagram Reel"));
    assert.match(first.p, /Read this source/); assert.match(JSON.stringify(first.system), /added numbers/);
    for (const x of ["Preis auf Anfrage", "KI Kernaussage", "PMU Website", "Permanent make-up artists", "Brand positioning: Bylunalistudio", "Content pillar it supports: Expertise", "@bylunalistudio"]) assert.ok(reel.p.includes(x), x);
  });
  await step("edit, and AI asks before replacing the edit", async () => {
    await tab("Instagram Carousel").click(); await part("Cover hook").getByLabel("Headline").fill("Mein eigener Hook"); await shot("04-carousel", true);
    const before = asked.length;
    await btn("Stronger hook").first().click(); await page.getByText("Replace your own edits?").waitFor(); await btn("Cancel").click();
    assert.equal(asked.length, before); assert.equal((await variation("carousel")).sections[0].fields.headline, "Mein eigener Hook");
    await btn("Stronger hook").first().click(); await btn("Replace").click(); await toast("Stronger hook: done");
    const v = await variation("carousel"); assert.match(v.sections[0].fields.headline, /^Neu headline/); assert.match(asked.at(-1).p, /Rewrite only the part marked/); assert.match(asked.at(-1).p, /Mein eigener Hook/);
    await btn("Undo AI change").click(); await toast("Switched to the other version"); assert.equal((await variation("carousel")).sections[0].fields.headline, "Mein eigener Hook");
  });
  await step("rewrite one part only", async () => {
    const before = await variation("carousel");
    await btn("Rewrite Slide 2").click(); await part("Slide 2").getByRole("button", { name: "Shorten" }).click(); await toast("Slide 2 rewritten");
    const after = await variation("carousel"); assert.notDeepEqual(after.sections[1].fields, before.sections[1].fields);
    assert.deepEqual(after.sections.filter((_, i) => i !== 1), before.sections.filter((_, i) => i !== 1));
  });
  await step("tone, expand and own instruction for the whole variation", async () => {
    await tab("Static Post").click();
    await page.getByLabel("Change tone", { exact: true }).selectOption("Friendly"); await toast("Tone changed to friendly"); assert.match(asked.at(-1).p, /Change the tone to: Friendly/);
    await btn("Expand").first().click(); await toast("Expand: done");
    await page.getByLabel("Your instruction").fill("Erwähne den Bio-Link"); await btn("Rewrite with this instruction").click(); await page.getByText("Rewritten", { exact: true }).waitFor(); assert.match(asked.at(-1).p, /Erwähne den Bio-Link/);
  });
  await step("a failed rewrite keeps the text", async () => {
    const before = await variation("post"); failOn = "Rewrite it as a whole"; await btn("Regenerate").first().click(); await page.getByRole("alert").filter({ hasText: "error" }).waitFor(); failOn = "";
    assert.deepEqual((await variation("post")).sections, before.sections); await btn("Close").first().click();
  });
  await step("add and remove a part, duplicate, draft, delete", async () => {
    await tab("Instagram Stories").click(); await btn("Add story").click(); await part("Story 3").getByLabel("Story text").fill("Eigene Story");
    assert.deepEqual((await variation("stories")).sections.map((s) => s.kind), ["opener", "story", "story", "cta", "poll", "box"]);
    await btn("Remove Story 3").click(); await toast("Story 3 removed"); assert.equal((await variation("stories")).sections.length, 5);
    await btn("Duplicate").click(); await tab("Instagram Stories (copy)").waitFor(); await btn("Save as draft").click(); await toast("Saved as draft");
    assert.equal((await project()).variations.find((v) => v.title.endsWith("(copy)")).status, "Draft");
    await btn("Delete").click(); await btn("Delete variation").click(); await toast("Variation deleted"); assert.equal((await project()).variations.length, 6);
    await tab("Instagram Stories").click(); await shot("05-stories", true); await btn("Save as draft").click();
  });
  await step("copy one part, one variation, everything", async () => {
    await tab("LinkedIn Post").click(); await btn("Copy text").click(); const v = await variation("linkedin"); assert.equal(await clip(), v.sections.map((s) => s.fields.text).join("\n\n"));
    await tab("Instagram Reel").click(); await btn("Copy Caption").click(); assert.equal(await clip(), (await variation("reel")).sections.find((s) => s.kind === "caption").fields.text); await shot("06-reel", true);
  });
  await step("carousel opens in Carousel Studio with the edited text", async () => {
    await tab("Instagram Carousel").click(); await btn("Open in Carousel Studio").click(); await page.getByTestId("stage").waitFor(); await page.waitForTimeout(700); await shot("07-carousel-studio");
    const c = (await all("projects"))[0], v = (await all("repurpose"))[0].variations[0], text = (i, r) => c.slides[i].els.find((e) => e.role === r)?.text;
    assert.equal(text(0, "headline"), "Mein eigener Hook"); assert.equal(c.slides.length, 5); assert.deepEqual(c.slides.map((s) => s.kind), ["hook", "problem", "context", "value", "cta"]);
    assert.equal(c.extras.hashtags, "#pmu #lash"); assert.equal(c.extras.caption, v.sections.find((s) => s.kind === "caption").fields.text); assert.deepEqual(v.links.map((l) => l.id), [c.id]);
    await page.goBack(); await link("Open in Carousel Studio").waitFor();
  });
  await step("reel opens in Reel Studio with its scenes", async () => {
    await tab("Instagram Reel").click(); await btn("Open in Reel Studio").click(); await page.getByRole("tab", { name: "Scenes" }).waitFor(); await page.waitForTimeout(500); await shot("08-reel-studio");
    const r = (await all("reels"))[0], v = (await all("repurpose"))[0].variations.find((x) => x.format === "reel");
    assert.deepEqual(r.scenes.map((s) => s.part), ["hook", "intro", "main", "value", "cta"]); assert.equal(r.scenes[0].spoken, v.sections.find((s) => s.kind === "hook").fields.spoken); assert.equal(r.scenes.reduce((a, s) => a + s.seconds, 0), r.brief.length);
    assert.equal(r.ownTasks.length, 1); assert.equal(r.extras.caption, v.sections.find((s) => s.kind === "caption").fields.text);
    await page.goBack();
  });
  await step("spread over the calendar, linked both ways", async () => {
    await tab("Static Post").click(); await page.getByLabel("Pillar of this variation").selectOption("education"); await btn("Mark as ready").click();
    await btn("Add to calendar").click(); await page.getByLabel("First post").fill("2027-02-01"); await page.getByLabel("Then").selectOption("3"); await page.getByRole("checkbox").last().uncheck(); await shot("09-calendar-dialog");
    await btn("Add 5 to calendar").click(); await toast("5 posts added to the calendar");
    const e = (await all("entries")).sort((a, b) => a.date.localeCompare(b.date));
    assert.deepEqual(e.map((x) => x.date), ["2027-02-01", "2027-02-04", "2027-02-07", "2027-02-10", "2027-02-13"]); assert.deepEqual(e.map((x) => x.format), ["Carousel", "Reel", "Story", "Static Post", "Static Post"]);
    assert.deepEqual(e.map((x) => x.pillarId), ["expertise", "expertise", "expertise", "education", "expertise"]); assert.ok(e[0].projectId && e[1].reelId); assert.equal(e[3].status, "Ready"); assert.equal(e[0].hook, "Mein eigener Hook"); assert.ok(e[4].caption);
    await btn("Stay here").click(); await link("In the calendar").click(); await page.waitForURL(/strategy\?tab=calendar&entry=/); await page.waitForTimeout(700); await shot("10-in-planner"); await page.goBack();
  });
  await step("export as PDF, Markdown and TXT", async () => {
    await btn("Export").click(); await shot("11-export");
    const pdf = await grab(() => btn("Download PDF").click()); assert.match(pdf.name, /^preise-auf-der-website\.pdf$/); assert.ok((await PDFDocument.load(pdf.data)).getPageCount() >= 2); fs.writeFileSync(`${OUT}/repurpose.pdf`, pdf.data);
    const md = await grab(() => btn("Download Markdown").click()); assert.match(md.data.toString(), /^# Preise auf der Website\n[\s\S]*## Instagram Carousel\n[\s\S]*Mein eigener Hook/);
    const txt = await grab(() => btn("Download TXT").click()); assert.match(txt.data.toString(), /Mein eigener Hook[\s\S]*Original content/);
    await btn("Copy").last().click(); assert.match(await clip(), /Mein eigener Hook/); await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await page.getByLabel("Project status").selectOption("Completed"); await settled();
  });
  await step("dashboard: overview, drafts, exported, search, filter, favorite, duplicate, delete", async () => {
    await link("Content Repurposing").first().click(); await page.getByRole("heading", { name: "Recent projects" }).waitFor(); await page.getByText("Content pillars you support").waitFor(); await page.waitForTimeout(300); await shot("12-dashboard", true);
    await btn("Drafts 1", false).click(); await page.waitForFunction(() => document.querySelectorAll('main a[href*="?v="]').length === 1); await btn(/^Exported/).click(); await page.getByText(/^PDF,/).waitFor(); assert.ok(await page.getByText(/^Reel Studio,/).count());
    await btn(/^Projects/).click(); await btn("Duplicate Preise auf der Website").click(); await link(/\(copy\)/).waitFor();
    await btn("Add Preise auf der Website (copy) to favorites").click(); await btn("Favorites").click(); await page.waitForFunction(() => document.querySelectorAll("main li").length === 1); await btn("Favorites").click();
    await page.getByLabel("Search projects").fill("gibt es nicht"); await page.getByText("No project matches").waitFor(); await page.getByLabel("Search projects").fill("eigener hook"); await link(/\(copy\)/).waitFor();
    await page.getByLabel("Status", { exact: true }).selectOption("Draft"); await page.getByText("No project matches").waitFor(); await page.getByLabel("Status", { exact: true }).selectOption("All");
    await btn("Delete Preise auf der Website (copy)").click(); await btn("Delete project").click(); await toast("Project deleted"); assert.equal((await all("repurpose")).length, 1);
  });
  await step("leaving while the AI writes loses nothing", async () => {
    await btn(/^Original content/).click(); await link("Use again").click(); await page.waitForFunction((s) => document.querySelector("textarea")?.value === s, SOURCE); slow = 1500; await btn("Generate variations").click(); await page.waitForURL(/\/p\//); await link("Content Repurposing").first().click();
    await page.waitForFunction(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction("repurpose").objectStore("repurpose").getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.length === 2 && q.result.every((p) => p.variations.length >= 2)); }; }; }), null, { polling: 400 }); slow = 0;
  });
  await step("backup and restore include repurposing projects", async () => {
    await page.goto(`${url}/settings`); const b = await grab(() => btn("Download backup").click()); const d = JSON.parse(b.data); assert.equal(d.repurpose.length, 2); assert.equal(d.reels.length, 1); assert.equal(d.planner.entries.length, 5);
    const c = await open(url, "restore"); await c.page.goto(`${url}/settings`); await c.page.locator("input[type=file]").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: b.data }); await c.toast("Backup restored"); assert.equal((await c.all("repurpose")).length, 2); assert.equal((await c.all("entries")).length, 5); await c.page.close();
  });
  await step("sources: carousel, reel, calendar entry, deleted item", async () => {
    await page.goto(`${url}/repurpose/new`); await btn("From Creator OS").click(); const sel = page.locator("select:has(optgroup)"); await sel.waitFor();
    for (const kind of ["carousel", "reel", "entry"]) { const v = await sel.locator(`option[value^="${kind}:"]`).first().getAttribute("value"); await sel.selectOption(v); await page.waitForFunction(() => document.querySelector("textarea")?.value?.length > 20); assert.ok((await page.getByLabel("Text from your project").inputValue()).length > 20, kind); await page.getByLabel("Text from your project").fill(""); }
    await btn("Monthly theme").click(); await page.getByText("There is no strategy yet").waitFor();
    await page.goto(`${url}/repurpose/new?from=carousel:gone`); await toast("isn’t there any more");
  });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
}

async function demo(url) {
  const { page, step, btn, link, part, toast, all, shot, errors } = await open(url, "demo");
  await step("one monthly theme becomes several posts", async () => {
    await page.goto(`${url}/strategy`); await link("Create content plan").first().click(); await page.getByLabel("Campaign or monthly focus").fill("Preise zeigen"); await btn("Generate 12 posts").click(); await page.waitForTimeout(1500);
    const s = (await all("strategies"))[0]; assert.ok(s, "strategy exists");
    await page.goto(`${url}/repurpose/new`); await btn("Monthly theme").click(); await page.getByLabel("Strategy or week").selectOption(`strategy:${s.id}:1`); await page.waitForFunction((t) => document.querySelector("textarea")?.value?.startsWith(t), s.weeks[1].theme);
    await btn("LinkedIn Post", false).click(); await btn("Generate variations").click(); await page.getByRole("tab", { name: "LinkedIn Post" }).waitFor(); await page.getByText("Demo: your own sentences").waitFor();
  });
  await step("Word document, umlauts intact", async () => {
    const z = new JSZip(); z.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Schöne Brauen &amp; klare Preise.</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Zweiter </w:t></w:r><w:hyperlink><w:r><w:t>Absatz.</w:t></w:r></w:hyperlink></w:p></w:body></w:document>`);
    await page.goto(`${url}/repurpose/new`); await btn("Upload").click();
    const put = (name, buffer) => page.getByLabel("Document", { exact: true }).setInputFiles({ name, mimeType: "application/octet-stream", buffer });
    const has = (t) => page.waitForFunction((t) => document.querySelector("textarea")?.value === t, t);
    await put("text.docx", await z.generateAsync({ type: "nodebuffer" })); await has("Schöne Brauen & klare Preise.\nZweiter Absatz.");
    await put("alt.txt", Buffer.from("Schöne Grüße aus Köln", "latin1")); await has("Schöne Grüße aus Köln");
    await put("x.pdf", Buffer.from("%PDF")); await toast("isn’t supported"); await put("kaputt.docx", Buffer.from("nope")); await toast("can’t be read");
  });
  await step("saved for later, then demo texts use only the source", async () => {
    await page.getByLabel("Text from your document").fill(SOURCE); await btn("Save for later").click(); await page.getByRole("heading", { name: "Nothing written yet" }).waitFor(); await shot("13-saved");
    await btn("Generate 2 variations").click(); await page.getByRole("tab", { name: "Instagram Carousel" }).waitFor(); await page.getByRole("tab", { name: "Instagram Reel" }).waitFor();
    await page.reload(); await page.getByRole("tab", { name: "Instagram Reel" }).waitFor(); // right after the answer: nothing may be lost
    const p = (await all("repurpose")).sort((a, b) => b.updatedAt - a.updatedAt)[0]; assert.ok(p);
    assert.match(await part("Slide 2").getByLabel("Text").inputValue(), /\S/);
    await btn("Shorten").first().click(); await page.getByRole("alert").filter({ hasText: "Connect the AI in Settings" }).waitFor();
  });
  await step("an idea from Hook & Ideas becomes a repurposing project and a reel", async () => {
    await page.goto(`${url}/ideas/generate`); await btn("Generate Ideas").click(); const card = page.locator("article").first(); await card.waitFor(); const name = await card.getAttribute("aria-label");
    await card.getByRole("button", { name: "Repurpose Content" }).click(); await page.waitForFunction((n) => document.querySelector("textarea")?.value?.includes(n), name);
    await btn("Save for later").click(); await page.getByRole("heading", { name: "Nothing written yet" }).waitFor();
    const it = (await all("hooklab")).find((i) => i.title === name); assert.ok(it.used); assert.equal(it.sent[0].to, "repurpose");
    await page.goto(`${url}/reels/new?lab=${it.id}`); await page.getByText("in Hook & Ideas").waitFor(); assert.ok(await page.evaluate((h) => [...document.querySelectorAll("input,textarea")].some((e) => e.value === h), it.hook), "hook travels to the reel form");
  });
  await step("phone width: no sideways scrolling, menu reaches every module", async () => {
    await page.setViewportSize({ width: 375, height: 740 });
    const made = (await all("repurpose")).find((p) => p.variations.length); await page.goto(`${url}/repurpose/p/${made.id}`); await page.getByRole("tab").first().waitFor();
    const wide = async (n) => { const [a, b] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(a <= b, `${n}: ${a} > ${b}`); };
    await wide("project"); await shot("14-phone-project", true);
    await btn("Add to calendar").click(); await wide("calendar dialog"); await shot("15-phone-calendar"); await btn("Cancel").click();
    for (const [path, h] of [["/repurpose", "Content Repurposing"], ["/repurpose?view=projects", "Content Repurposing"], ["/repurpose/new", "What do you want to reuse?"]]) { await page.goto(url + path); await page.getByRole("heading", { name: h }).waitFor(); await page.waitForTimeout(300); await wide(path); await shot(`16-phone-${path.replace(/\W+/g, "-")}`, true); }
    await btn("More").click(); await page.getByRole("dialog").getByRole("link", { name: "Create Carousel" }).click(); await page.getByRole("heading", { name: "What is this carousel about?" }).waitFor();
  });
  await step("bad requests are refused", async () => { const r = await fetch(`${url}/api/repurpose`, { method: "POST", body: JSON.stringify({ task: "generate", format: "x" }) }); assert.equal(r.status, 400); });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
}

try {
  const [a, b] = await Promise.all([serve(3021, { ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: "http://localhost:4020" }), serve(3022, {})]);
  const r = await Promise.allSettled([withAi(a), demo(b)]), bad = r.filter((x) => x.status === "rejected");
  for (const x of bad) console.error(x.reason);
  if (bad.length) process.exitCode = 1; else console.log("\nAll repurposing checks passed.");
} finally { await browser.close(); servers.forEach((s) => s.kill()); ai.close(); ai.closeAllConnections(); }
