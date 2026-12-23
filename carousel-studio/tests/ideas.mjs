// Hook & Ideas, without a key (demo) and with a stand-in for the AI service. Run "npm run build" first, then: node tests/ideas.mjs [output folder]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "test-output";
fs.mkdirSync(OUT, { recursive: true });

/* ---- the AI service ---- */
const prompts = [], systems = [];
let fail = 0;
const idea = (n, extra = {}) => ({ title: `Titel ${n}`, description: `Beschreibung ${n}`, topic: "Terminbuchung", audience: ["PMU artists"], pillar: "expertise", format: "Reels", goal: "trust", hook: `KI-Hook ${n}`, cta: `CTA ${n}`, angle: "Common mistakes", ...extra });
function answer(p) {
  const n = +(p.match(/exactly (\d+)/)?.[1] ?? 0), many = (f) => Array.from({ length: n }, (_, i) => f(i + 1));
  if (/content ideas\./.test(p) && /^Develop/.test(p)) return { ideas: many((i) => idea(i)) };
  if (/^Write exactly/.test(p)) return { hooks: many((i) => ({ text: `Hook-Zeile ${i}`, category: "curiosity" })) };
  if (/^Show how/.test(p)) return { ideas: many((i) => idea(i, { format: i % 2 ? "Carousel" : "Reel" })) };
  if (/^Rework/.test(p)) return { versions: [{ text: "Neue Fassung A", change: "kürzer" }, { text: "Neue Fassung B", change: "konkreter" }] };
  if (/^Write a carousel/.test(p)) return { slides: many((i) => ({ kind: "value", headline: `Folie ${i}`, body: "Text" })), title: "KI Karussell", caption: "c", altCaption: "a", cta: "x", hashtags: ["#pmu"], keywords: ["k"], firstComment: "f" };
  return { reply: "Hier sind zwei Ideen.", ideas: [idea("Chat")], hooks: [{ text: "Chat-Hook", category: "Myth" }] };
}
const ai = http.createServer(async (q, r) => {
  let body = ""; for await (const c of q) body += c;
  const j = JSON.parse(body), p = j.messages[0].content;
  prompts.push(p); systems.push(typeof j.system === "string" ? j.system : JSON.stringify(j.system));
  if (fail) { fail = 0; return r.writeHead(429, { "content-type": "application/json", "x-should-retry": "false" }).end(JSON.stringify({ type: "error", error: { type: "rate_limit_error", message: "slow down" } })); }
  r.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (type, d) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  ev("message_start", { message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: JSON.stringify(answer(p)) } });
  ev("content_block_stop", { index: 0 }); ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }); ev("message_stop", {}); r.end();
}).listen(0);
await new Promise((ok) => ai.on("listening", ok));
const start = (port, env) => { const e = { ...process.env, ...env }; for (const k of ["APP_PASSWORD", "VERCEL"]) delete e[k]; return spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", port], { env: e, stdio: "ignore" }); };
const servers = [start("3101", { ANTHROPIC_API_KEY: "" }), start("3102", { ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://localhost:${ai.address().port}` })];
const DEMO = "http://localhost:3101", AI = "http://localhost:3102";
for (const u of [DEMO, AI]) for (let i = 0; ; i++) { if (await fetch(`${u}/api/status`).then((r) => r.ok, () => false)) break; assert.ok(i < 80, "server did not start"); await new Promise((r) => setTimeout(r, 250)); }

const browser = await chromium.launch();
async function group(name, viewport, body) {
  const context = await browser.newContext({ viewport }), page = await context.newPage(); page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && !/40[09]|429/.test(m.text()) && errors.push(m.text()));
  const step = async (n, fn) => { try { await fn(); console.log("ok  ", name, "|", n); } catch (e) { await page.screenshot({ path: `${OUT}/FAILED-${name}.png` }); console.log("FAIL", name, "|", n); throw e; } };
  const btn = (n) => page.getByRole("button", { name: n, exact: true });
  const shot = (n, fullPage = false) => page.screenshot({ path: `${OUT}/ideas-${n}.png`, fullPage });
  const rows = (s) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), s);
  const items = async () => (await rows("hooklab")).filter((r) => r.type === "item");
  const card = (n = 0) => page.locator("article").nth(n);
  const icon = (c, n) => c.getByRole("button", { name: n, exact: true });
  await body({ page, step, btn, shot, rows, items, card, icon, toast: (t) => page.getByText(t).first().waitFor() });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
  await context.close();
}

const demo = () => group("demo", { width: 1440, height: 900 }, async ({ page, step, btn, shot, rows, items, card, icon, toast }) => {
  await step("overview, empty", async () => { await page.goto(DEMO); await page.locator("aside").getByRole("link", { name: "Hook & Ideas" }).click(); await page.getByRole("heading", { name: "Hook & Ideas" }).waitFor(); await page.waitForTimeout(600); await shot("01-empty", true); });
  await step("sample ideas are marked and survive a reload", async () => {
    await page.getByRole("link", { name: "Generate Ideas" }).first().click(); await page.getByLabel("Number of ideas").selectOption("5"); await btn("Generate Ideas").click();
    await card().waitFor(); assert.equal(await page.locator("article").count(), 5); await card().getByText("Sample text").waitFor(); assert.match(page.url(), /run=/);
    await page.reload(); await card().waitFor(); await shot("02-generate", true); assert.equal((await items()).length, 0);
  });
  await step("favourite saves; edit with notes and a new collection", async () => {
    await icon(card(), "Save as favourite").click(); await toast("Saved to favourites"); await icon(card(1), "Save Idea").click(); await card(1).getByText("Saved", { exact: true }).waitFor(); assert.equal((await items()).length, 2);
    await icon(card(), "Edit, notes and collections").click(); const d = page.getByRole("dialog");
    await d.getByLabel(/^Hook/).fill("Mein eigener Hook"); await d.getByLabel("Notes").fill("Bis Freitag"); await d.getByRole("button", { name: "Branding", exact: true }).click();
    await d.getByLabel("New collection").fill("Januar"); await d.getByRole("button", { name: "Add" }).click(); await d.getByRole("button", { name: "Januar" }).waitFor(); await shot("03-edit");
    await d.getByRole("button", { name: "Cancel" }).click(); await btn("Discard changes").waitFor(); await page.getByRole("dialog", { name: "Discard changes?" }).getByRole("button", { name: "Cancel" }).click();
    await d.getByRole("button", { name: "Save changes" }).click(); await card().getByText("Mein eigener Hook").waitFor(); await card().getByText("Bis Freitag").waitFor(); await card().getByText("In Branding, Januar").waitFor();
  });
  await step("library: search, filters, duplicate, used, delete", async () => {
    await page.goto(`${DEMO}/ideas/library`); await card().waitFor(); assert.equal(await page.locator("article").count(), 2);
    await page.getByLabel("Search the library").fill("freitag"); await page.waitForTimeout(150); assert.equal(await page.locator("article").count(), 1);
    await icon(card(), "Duplicate").click(); await toast("Duplicated"); assert.equal(await page.locator("article").count(), 2);
    const copy = page.locator("article", { hasText: "(copy)" }); await icon(copy, "Mark as used").click(); await copy.getByText("Used", { exact: true }).waitFor(); await btn("Used").click(); await page.waitForTimeout(150); assert.equal(await page.locator("article").count(), 1);
    await icon(copy, "Delete").click(); await btn("Cancel").click(); assert.equal((await items()).length, 3); await icon(copy, "Delete").click(); await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(); await toast("Nothing matches"); assert.equal((await items()).length, 2);
    await btn("Clear search and filters").click(); const f = (await items())[0].format; await page.getByLabel("Filter by format").selectOption(f); await page.waitForTimeout(150); assert.equal(await page.locator("article").count(), (await items()).filter((i) => i.format === f).length);
    await page.goto(`${DEMO}/ideas/library`); await page.getByRole("button", { name: /^Branding\s*1/ }).click(); await page.waitForTimeout(200); assert.equal(await page.locator("article").count(), 1); await shot("04-library");
    await btn("Delete Branding").click(); await btn("Delete collection").last().click(); await toast("Collection deleted"); assert.equal((await items()).length, 2); assert.equal(await page.getByRole("button", { name: /^Branding/ }).count(), 0);
    await btn("Write one myself").click(); await page.waitForTimeout(300); assert.equal((await items()).length, 3);
  });
  await step("an edit elsewhere is not overwritten without asking", async () => {
    await icon(card(), "Edit, notes and collections").click(); const d = page.getByRole("dialog", { name: "Edit idea" }); await d.getByLabel("Title").fill("Von hier");
    const other = await page.context().newPage(); await other.goto(`${DEMO}/ideas/library`); const o = other.locator("article").first(); await o.getByRole("button", { name: "Save as favourite" }).click(); await o.getByRole("button", { name: "Remove from favourites" }).waitFor(); await other.close();
    await d.getByRole("button", { name: "Save changes" }).click(); await btn("Overwrite").click(); await toast("Saved"); await card().getByText("Von hier").first().waitFor();
  });
  await step("themes, recent topics", async () => {
    await page.goto(`${DEMO}/ideas`); await page.getByLabel("Theme", { exact: true }).fill("Neue Hygiene-Reels"); await page.getByLabel("Where you saw it").fill("Fachmesse"); await btn("Add theme").click(); await page.getByRole("link", { name: "Neue Hygiene-Reels" }).waitFor(); await page.waitForTimeout(3300); await shot("05-overview", true);
  });
  await step("Create Carousel carries topic, audience, goal, CTA and hook", async () => {
    await page.goto(`${DEMO}/ideas/library`); const c = page.locator("article", { hasText: "Mein eigener Hook" }); const it = (await items()).find((i) => i.hook === "Mein eigener Hook");
    await icon(c, "Create Carousel").click(); await page.getByText("in Hook & Ideas").waitFor();
    assert.equal(await page.getByRole("textbox", { name: /^Hook/ }).inputValue(), "Mein eigener Hook"); const topic = await page.getByLabel(/^Topic/).inputValue(); assert.ok(topic.includes(it.title) && topic.includes("Bis Freitag")); assert.equal(await page.getByRole("textbox", { name: "Key message" }).inputValue(), it.description); assert.equal(await page.getByRole("textbox", { name: "Custom CTA" }).inputValue(), it.cta); await shot("06-carousel");
    await btn("Generate My Carousel").click(); await page.getByTestId("stage").waitFor(); await page.waitForTimeout(500);
    const p = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction("projects").objectStore("projects").getAll(); q.onsuccess = () => ok(q.result[0]); }; }));
    assert.equal(p.slides[0].els.find((e) => e.role === "headline").text, "Mein eigener Hook"); const after = (await items()).find((i) => i.id === it.id); assert.ok(after.used); assert.equal(after.sent[0].to, "carousel"); assert.equal(p.source.type, "lab");
    await page.getByRole("link", { name: "Open idea" }).click(); await card().getByText("Mein eigener Hook").waitFor(); assert.equal(await page.locator("article").count(), 1); await card().getByText("Used: Carousel Studio").waitFor();
  });
  await step("Add to Content Strategy: on a day, and without one", async () => {
    await icon(card(), "Add to Content Strategy").click(); await page.getByLabel("Post on").fill("2027-01-11"); await shot("12-strategy"); await btn("Add to calendar").click(); await toast("Added to your calendar"); await card().getByText("Used: Carousel Studio, Content Strategy").waitFor();
    const it = (await items()).find((i) => i.hook === "Mein eigener Hook"), [e] = await rows("entries"); const pillar = (await rows("pillars")).find((p) => p.id === e.pillarId);
    assert.deepEqual([e.date, e.hook, e.title, e.keyMessage, e.cta, pillar.name], ["2027-01-11", it.hook, it.title, it.description, it.cta, it.pillar]);
    await icon(card(), "Add to Content Strategy").click(); await page.getByText(/already in your strategy/).waitFor(); await btn("No date yet, add to planner ideas").click(); await toast("Added to the planner"); assert.equal((await rows("planideas")).length, 1);
  });
  await step("Create Reel: the whole briefing arrives, and the idea remembers it", async () => {
    const it = (await items()).find((i) => i.hook === "Mein eigener Hook"); await page.goto(`${DEMO}/ideas/library?item=${it.id}`); await icon(card(), "Create Reel").click(); await page.getByText("in Hook & Ideas").waitFor();
    const topic = await page.getByLabel(/^Topic/).inputValue(); assert.ok(topic.includes(it.title) && topic.includes("Bis Freitag")); assert.equal(await page.getByLabel("Hook to start with").inputValue(), it.hook); assert.equal(await page.getByLabel("Your CTA").inputValue(), it.cta);
    const notes = await page.getByLabel("Notes and structure").inputValue(); assert.ok(notes.includes(it.description) && notes.includes(it.pillar)); for (const a of it.audience) assert.equal(await page.getByRole("button", { name: a, exact: true }).getAttribute("aria-pressed"), "true"); await shot("13-reel");
    await btn("Generate My Reel").click(); await page.waitForURL(/reels\/p\//); const [r] = await rows("reels"); assert.deepEqual([r.source.type, r.source.id, r.brief.hook], ["lab", it.id, it.hook]);
    await page.getByRole("link", { name: "Open idea" }).click(); await card().getByText("Used: Carousel Studio, Content Strategy, Reel Studio").waitFor();
  });
  await step("Repurpose Content: opens the studio filled in, and the idea remembers it", async () => {
    const it = (await items()).find((i) => i.hook === "Mein eigener Hook"); await icon(card(), "Repurpose Content").click(); await page.getByRole("heading", { name: "What do you want to reuse?" }).waitFor();
    await page.waitForFunction(() => document.querySelector("form textarea")?.value.includes("Mein eigener Hook")); const text = await page.locator("form textarea").first().inputValue(); for (const x of [it.title, it.description, "Bis Freitag"]) assert.ok(text.includes(x), x);
    assert.equal(await page.getByLabel(/^Call to action/).inputValue(), it.cta); assert.equal(await page.getByLabel("Content pillar").evaluate((e) => e.selectedOptions[0].textContent), it.pillar); await shot("14-repurpose");
    await btn("Generate variations").click(); await page.waitForURL(/repurpose\/p\//); await page.goto(`${DEMO}/ideas/library?item=${it.id}`); await card().getByText(/Used: .*Content Repurposing/).waitFor(); assert.equal((await rows("repurpose")).length, 1);
  });
  await step("without AI, rewriting and assistant say so", async () => { await page.goto(`${DEMO}/ideas/improve`); await page.getByText(/Demo mode can’t rewrite/).waitFor(); assert.ok(await btn("Make it shorter").isDisabled()); await page.goto(`${DEMO}/ideas/assistant`); await page.getByText(/runs in demo mode/).waitFor(); assert.ok(await btn("Send").isDisabled()); });
  await step("backup carries the library", async () => {
    await page.goto(`${DEMO}/settings`); const [d] = await Promise.all([page.waitForEvent("download"), btn("Download backup").click()]); const file = `${OUT}/ideas-backup.json`; await d.saveAs(file);
    const n = (await items()).length, c = await browser.newContext(), p2 = await c.newPage(); await p2.goto(`${DEMO}/settings`); await p2.locator("input[type=file]").setInputFiles(file); await p2.getByText(/saved ideas or collections/).waitFor(); await p2.goto(`${DEMO}/ideas/library`); await p2.locator("article").first().waitFor(); assert.equal(await p2.locator("article").count(), n); await c.close();
  });
});

const real = () => group("ai", { width: 1440, height: 900 }, async ({ page, step, btn, shot, items, card, icon, toast }) => {
  await step("brand voice reaches the AI; ideas are normalised", async () => {
    await page.goto(`${AI}/brand`); await page.getByLabel("Your voice in your own words").fill("Ich sage nie Kundschaft"); await btn("Save Brand Kit").click(); await toast("Brand Kit saved");
    await page.goto(`${AI}/ideas/generate`); await page.getByLabel(/^Topic/).fill("Terminbuchung"); await page.getByLabel("Number of ideas").selectOption("20"); await btn("Generate Ideas").click(); await card(19).waitFor();
    assert.match(prompts.at(-1), /Ich sage nie Kundschaft/); assert.match(prompts.at(-1), /Topic or keyword: Terminbuchung/); assert.match(systems.at(-1), /content strategist/);
    await icon(card(), "Save Idea").click(); await card().getByText("Saved", { exact: true }).waitFor(); const [i] = await items(); assert.deepEqual([i.format, i.goal, i.pillar, i.audience[0], i.demo], ["Reel", "Trust", "Expertise", "PMU Artists", undefined]);
  });
  await step("next generation avoids what exists", async () => { await btn("Generate Ideas").click(); await page.waitForTimeout(800); assert.match(prompts.at(-1), /already has these[^]*Titel 1/); });
  await step("an AI error is shown, the form stays", async () => { fail = 1; await page.goto(`${AI}/ideas/hooks`); await page.getByLabel(/^Topic/).fill("Website am Handy"); await btn("Generate Hooks").click(); await page.getByText(/rate limit/).waitFor(); assert.equal(await page.getByLabel(/^Topic/).inputValue(), "Website am Handy"); });
  await step("hooks", async () => { await page.getByLabel("Hook category").selectOption("Myth"); await page.getByLabel("Desired emotion").selectOption("Relief"); await btn("Generate Hooks").click(); await card(7).waitFor(); await card().getByText("Myth hook").waitFor(); assert.match(prompts.at(-1), /Relief/); assert.match(prompts.at(-1), /Category: Myth/); await icon(card(), "Save hook").click(); await toast("Saved to your library"); });
  await step("ten angles", async () => { await page.goto(`${AI}/ideas/angles?topic=Preise`); await btn("Find angles").click(); await card(9).waitFor(); await card(9).getByText("Opinion or perspective").waitFor(); await page.getByText("5 × Carousel, 5 × Reel").waitFor(); await shot("07-angles"); });
  await step("improve: side by side, replacing asks first", async () => {
    await page.goto(`${AI}/ideas/library?show=hook`); await card().getByRole("link", { name: "Improve the hook" }).click(); await page.waitForFunction(() => document.querySelector("textarea")?.value === "Hook-Zeile 1");
    await btn("Make it shorter").click(); await page.getByText("Neue Fassung B").waitFor(); await shot("08-improve"); await btn("Replace saved hook").first().click(); assert.ok((await items()).some((i) => i.hook === "Hook-Zeile 1")); await btn("Replace hook").click(); await toast("Hook replaced");
    assert.ok((await items()).some((i) => i.hook === "Neue Fassung A") && !(await items()).some((i) => i.hook === "Hook-Zeile 1")); await btn("Save as new hook").nth(1).click(); await toast("Saved to your library"); assert.ok((await items()).some((i) => i.hook === "Neue Fassung B"));
  });
  await step("assistant with cards, memory and context", async () => {
    await page.goto(`${AI}/ideas/library?show=idea`); await icon(card(), "Ask the assistant").click(); await btn("Turn this idea into an educational carousel concept.").click(); await page.getByText("Hier sind zwei Ideen.").waitFor(); assert.match(prompts.at(-1), /idea she has open[^]*Titel 1/); await icon(card(), "Save Idea").click(); await toast("Saved to your library");
    await page.reload(); await page.getByText("Hier sind zwei Ideen.").waitFor(); await page.getByLabel("Your message").fill("Und noch eine"); await page.keyboard.press("Enter"); await page.getByText("Hier sind zwei Ideen.").nth(1).waitFor(); assert.match(prompts.at(-1), /Turn this idea[^]*KI-Hook Chat[^]*Und noch eine/); await page.waitForTimeout(500); await shot("09-assistant");
    await btn("Start over").click(); await btn("Delete conversation").click(); await page.reload(); await page.getByText("For example").waitFor();
  });
  await step("the carousel is written around the hook", async () => { await page.goto(`${AI}/ideas/library?show=hook`); await icon(card(), "Create Carousel").click(); await btn("Generate My Carousel").click(); await page.getByTestId("stage").waitFor(); assert.match(prompts.at(-1), /Headline of slide 1, already decided[^\n]*Neue Fassung/); });
});

const small = () => group("phone", { width: 360, height: 700 }, async ({ page, step, btn, shot, card }) => {
  await step("no sideways scrolling", async () => {
    await page.goto(`${DEMO}/ideas/generate`); await btn("Generate Ideas").click(); await card(7).waitFor(); await btn("Save all").click(); await page.waitForTimeout(400); await shot("10-phone-results");
    for (const p of ["", "/generate", "/hooks", "/angles", "/improve", "/library", "/assistant"]) { await page.goto(`${DEMO}/ideas${p}`); await page.waitForTimeout(400); await shot(`11-phone${p.replace("/", "-")}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${p} is too wide`); }
  });
});
const done = await Promise.allSettled([demo(), real(), small()]);
await browser.close(); servers.forEach((s) => s.kill()); ai.close(); ai.closeAllConnections();
const failed = done.filter((d) => d.status === "rejected"); failed.forEach((f) => console.error(f.reason));
console.log(failed.length ? `\n${failed.length} group(s) failed.` : "\nAll checks passed."); process.exit(failed.length ? 1 : 0);
