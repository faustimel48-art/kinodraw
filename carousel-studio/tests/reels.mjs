// Walks through Reel Studio. Demo mode: start the app without a key, then: node tests/reels.mjs [url] [output folder]
// Real AI path: node tests/reels.mjs ai starts a stand-in for the Claude API on port 4010; start the app with
// ANTHROPIC_API_KEY=test ANTHROPIC_BASE_URL=http://localhost:4010 on port 3001 first.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { reelAnswer } from "./reel-answers.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { PDFDocument } = require("pdf-lib");

if (process.argv[2] === "ai") await aiPath(); else await demo(process.argv[2] ?? "http://localhost:3000", process.argv[3] ?? "test-output");

async function aiPath() {
  const seen = [];
  const srv = http.createServer(async (q, r) => {
    let raw = ""; for await (const c of q) raw += c;
    const body = JSON.parse(raw); seen.push(body);
    const text = JSON.stringify(reelAnswer(body.messages[0].content));
    r.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type, d) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
    send("message_start", { message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text } });
    send("content_block_stop", { index: 0 });
    send("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } });
    send("message_stop", {}); r.end();
  }).listen(4010);
  const brief = { topic: "Preise zeigen", category: "Website Tips", goal: "Education", audience: ["PMU Artists"], tone: "Direct", format: "talking", length: 30, cta: "Save this post", language: "de" };
  const post = async (task, input) => { const r = await fetch("http://localhost:3001/api/reel", { method: "POST", body: JSON.stringify({ task, input }) }); return [r.status, await r.json()]; };
  try {
    const [, reel] = await post("reel", { brief });
    assert.equal(reel.demo, false, JSON.stringify(reel)); assert.equal(reel.scenes.length, 6); assert.equal(reel.scenes.reduce((n, s) => n + s.seconds, 0), 30); assert.ok(reel.hooks.length >= 5);
    assert.match(seen[0].system, /Reels for Bylunalistudio/); assert.match(seen[0].messages[0].content, /Preise zeigen/); assert.ok(seen[0].output_config.format.schema);
    const scenes = reel.scenes;
    for (const [task, input, key, n] of [
      ["ideas", { topic: "", categories: ["Website Tips"], count: 6, audience: ["PMU Artists"], language: "de", avoid: [] }, "ideas", 6], ["hooks", { brief, types: ["question"], avoid: [] }, "hooks", 8],
      ["rewrite", { brief, scenes, index: 1, instruction: "kürzer" }, "options", 3], ["overlays", { brief, scenes }, "overlays", 6], ["shots", { brief, scenes }, "shots", 6],
    ]) { const [s, r] = await post(task, input); assert.equal(s, 200, `${task}: ${JSON.stringify(r)}`); assert.equal(r[key].length, n, task); console.log("ok   ai |", task); }
    const [, c] = await post("caption", { brief, scenes, current: "" }); assert.equal(c.extras.hashtags, "#pmu #lash");
    assert.equal((await post("reel", { brief: { ...brief, length: 45, topic: "WRONG COUNT" } }))[0], 502);
    assert.equal((await post("reel", { brief: { ...brief, topic: "" } }))[0], 400); assert.equal((await post("constructor", {}))[0], 400);
    console.log("All AI path checks passed.");
  } catch (e) { console.error(e); process.exitCode = 1; } finally { srv.close(); }
}

async function demo(URL_, OUT) {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage(); page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const shot = (n, fullPage = false) => page.screenshot({ path: `${OUT}/reel-${n}.png`, fullPage });
  const btn = (name, exact = true) => page.getByRole("button", { name, exact }), tab = (name) => page.getByRole("tab", { name }).click();
  const db = (s = "reels") => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), s);
  const reel = async () => { await page.getByText("Saved", { exact: true }).waitFor(); return (await db()).sort((a, b) => b.updatedAt - a.updatedAt)[0]; };
  const grab = async (click) => { const [d] = await Promise.all([page.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  const step = async (name, fn) => { try { await fn(); console.log("ok  ", name); } catch (e) { await shot("FAILED"); console.log("FAIL", name); throw e; } };
  try {
    await step("an existing carousel database is upgraded and keeps its data", async () => {
      await page.route("**/seed", (r) => r.fulfill({ contentType: "text/html", body: "x" })); await page.goto(`${URL_}/seed`);
      await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio", 1); r.onupgradeneeded = () => { r.result.createObjectStore("projects", { keyPath: "id" }); r.result.createObjectStore("assets", { keyPath: "id" }); r.result.createObjectStore("kv"); }; r.onsuccess = () => { const t = r.result.transaction("assets", "readwrite"); t.objectStore("assets").put({ id: "old", name: "alt" }); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
      await page.goto(`${URL_}/reels`); await page.getByRole("heading", { name: "Reel Studio" }).waitFor(); await shot("01-dashboard-empty");
      assert.equal((await db("assets"))[0].id, "old"); assert.equal((await db()).length, 0);
    });
    await step("ideas: generate, edit, favourite, filter, delete", async () => {
      await page.goto(`${URL_}/reels/ideas`); await btn("Generate Ideas").click(); await page.getByText("6 new ideas saved (demo)").waitFor();
      const ideas = await db("ideas"); assert.equal(ideas.length, 6);
      for (const k of ["title", "hook", "audience", "problem", "value", "category", "goal", "format", "length", "cta"]) assert.ok(ideas.every((i) => i[k]), k);
      await shot("02-ideas");
      await btn(/^Edit /).first().click(); await page.getByRole("textbox", { name: "Title", exact: true }).fill("Mein eigener Titel"); await btn("Save idea").click(); await page.getByRole("heading", { name: "Mein eigener Titel" }).waitFor();
      await btn("Favourite Mein eigener Titel").click(); await btn("Favourites").click(); await page.waitForTimeout(200); assert.equal(await page.getByRole("listitem").count(), 1); await btn("Favourites").click();
      await btn(/^Delete /).last().click(); await page.getByText("Idea deleted").waitFor(); assert.equal((await db("ideas")).length, 5);
    });
    await step("idea to full script in one click", async () => {
      await btn("Write the script").first().click(); await page.getByRole("tab", { name: "Script" }).waitFor();
      const r = await reel(); assert.equal(r.status, "Script Ready"); assert.equal(r.brief.topic, "Mein eigener Titel"); assert.deepEqual([...new Set(r.scenes.map((s) => s.part))], ["hook", "intro", "main", "value", "cta"]); assert.ok(r.demo);
    });
    await step("all formats and lengths fill the planned time", async () => {
      const formats = ["Talking Head", "Voiceover", "B-Roll Reel", "Tutorial", "Screen Recording", "Storytelling", "Before & After"], lengths = [15, 30, 45, 60, 90, 30, 30];
      for (const [i, f] of formats.entries()) {
        await page.goto(`${URL_}/reels/new`); await page.getByLabel("Topic").fill(`Test ${f}`); await page.getByRole("radio", { name: f }).click(); await btn(String(lengths[i])).click();
        if (!i) await shot("03-create", true);
        await btn("Generate My Reel").click(); await page.getByRole("tab", { name: "Script" }).waitFor();
        const r = await reel(); assert.equal(r.scenes.reduce((n, s) => n + s.seconds, 0), lengths[i], f); assert.ok(r.scenes.every((s) => s.film && s.camera && s.movement && s.overlay && (f === "B-Roll Reel" ? !s.spoken : s.spoken)), f);
      }
    });
    await step("script: edit keeps marks elsewhere, undo", async () => {
      await page.waitForTimeout(300); await shot("04-script");
      const before = (await reel()).scenes[0].spoken; assert.match(before, /\*/);
      const f = page.getByLabel("Hook, scene 1"); await f.press("End"); await f.pressSequentially(" Oder doch?"); await f.blur();
      const after = (await reel()).scenes[0].spoken; assert.equal(after, `${before} Oder doch?`);
      await btn("Undo").click(); assert.equal((await reel()).scenes[0].spoken, before);
    });
    await step("hooks: regenerate, use one, save as favourite", async () => {
      const old = (await reel()).hooks; assert.ok(old.length >= 5);
      await btn("New hooks").click(); await page.getByText("Demo: sample text inserted").first().waitFor(); const now = (await reel()).hooks; assert.ok(now.length >= 5); assert.notDeepEqual(now, old);
      await page.locator("aside[aria-label=Hooks] li button").first().click(); assert.equal((await reel()).scenes[0].spoken, now[0].text);
      await btn(`Save hook ${now[0].text}`).click(); await page.getByText("Saved to your hooks").waitFor(); assert.ok((await db("hooks"))[0].fav);
    });
    await step("other wordings", async () => {
      await btn("Other wordings for scene 2").click(); await btn("Make it shorter").click(); await btn("Use wording 2").click(); const r = await reel(); assert.match(r.scenes[1].spoken, /^Kurz und knapp/);
    });
    await step("scenes: edit every field, add, move, duplicate, delete, fit, new shots", async () => {
      await tab("Scenes"); const one = page.getByRole("listitem", { name: "Scene 1", exact: true });
      await one.getByLabel("What you film").fill("Mein Motiv"); await one.getByRole("textbox", { name: "Camera", exact: true }).fill("Froschperspektive"); await one.getByLabel("Movement").fill("Schwenk"); await one.getByLabel("What you need").fill("Ringlicht, Blumen"); await one.getByLabel("Seconds of scene 1").fill("9");
      let r = await reel(); assert.deepEqual([r.scenes[0].film, r.scenes[0].camera, r.scenes[0].movement, r.scenes[0].material, r.scenes[0].seconds], ["Mein Motiv", "Froschperspektive", "Schwenk", "Ringlicht, Blumen", 9]);
      await page.waitForTimeout(200); await shot("05-scenes");
      const n = r.scenes.length, ids = r.scenes.map((s) => s.id);
      await btn("Move scene 1 down").click(); assert.equal((await reel()).scenes[1].id, ids[0]); await btn("Move scene 2 up").click();
      await btn("Duplicate scene 1").click(); assert.equal((await reel()).scenes.length, n + 1); await btn("Delete scene 2").click(); await btn("Add scene").click(); assert.equal((await reel()).scenes.length, n + 1); await btn(`Delete scene ${n + 1}`).click();
      r = await reel(); assert.deepEqual(r.scenes.map((s) => s.id), ids);
      await btn("Fit to 30 s").click(); assert.equal((await reel()).scenes.reduce((a, s) => a + s.seconds, 0), 30);
      await btn("New shot ideas").click(); await page.getByText("Demo: sample text inserted").last().waitFor(); assert.notEqual((await reel()).scenes[0].film, "Mein Motiv");
    });
    await step("voiceover: edit, emphasis, pauses, copy, export", async () => {
      await tab("Voiceover"); const f = page.getByLabel("Voiceover scene 1"); await f.fill("Das ist wichtig. Merk dir das.");
      await f.evaluate((e) => e.setSelectionRange(8, 15)); await btn("Emphasis in scene 1").click(); await btn("Add pauses").click();
      assert.equal((await reel()).scenes[0].spoken, "Das ist *wichtig*. || Merk dir das."); await page.waitForTimeout(200); await shot("06-voiceover");
      await btn("Copy").click(); assert.match(await clip(), /^Das ist wichtig\. Merk dir das\./);
      const t = await grab(() => btn("TXT").click()); assert.match(t.name, /voiceover\.txt$/); assert.match(t.data.toString(), /\*wichtig\*/);
    });
    await step("text overlays: edit, warning, style, regenerate", async () => {
      await tab("Text overlays"); await page.getByLabel("Overlay of scene 1").fill("Eins\nZwei\nDrei"); await page.getByText("More than two lines").waitFor(); await page.getByLabel("Overlay of scene 1").fill("Deine *Website*\nzählt");
      await btn("Mocha box").click(); await page.waitForTimeout(200); assert.equal((await reel()).overlayStyle, "mocha"); await btn("Blush box").click(); await shot("07-overlays");
      await btn("New overlays").click(); await page.waitForTimeout(500); assert.notEqual((await reel()).scenes[0].overlay, "Deine *Website*\nzählt");
    });
    await step("caption: regenerate and edit", async () => {
      await tab("Caption"); const old = (await reel()).extras; for (const k of ["caption", "altCaption", "cta", "hashtags", "firstComment", "keywords"]) assert.ok(old[k], k);
      await btn("Write a new one").click(); await page.waitForTimeout(500); assert.notEqual((await reel()).extras.caption, old.caption); await page.getByLabel("First comment", { exact: true }).fill("Eigene Frage?"); assert.equal((await reel()).extras.firstComment, "Eigene Frage?"); await shot("08-caption");
    });
    await step("checklist: tick, add, remove, on both pages", async () => {
      await tab("Checklist"); await page.getByRole("checkbox").first().check(); await page.getByLabel("New task").fill("Blumen kaufen"); await btn("Add").click(); await page.getByLabel("Blumen kaufen", { exact: true }).check();
      await btn(/^Remove Hintergrund/).count(); await btn(/^Remove Prüfen/).click(); const r = await reel(); assert.equal(r.done.length, 2); assert.equal(r.ownTasks.length, 1); assert.equal(r.hidden.length, 1); await shot("09-checklist");
    });
    let title;
    await step("details, status, date; saved after reload", async () => {
      await tab("Details"); await page.getByLabel("Category").selectOption("Branding"); await page.getByLabel("Title", { exact: true }).fill("Über schöne Websites 💅"); await page.getByLabel("Status").selectOption("Ready to Film"); await page.getByLabel("Publish on").fill("2099-05-04"); await reel();
      await page.reload(); await page.getByRole("tab", { name: "Script" }).waitFor(); const r = await reel(); title = r.title; assert.equal(r.status, "Ready to Film"); assert.equal(r.brief.category, "Branding"); assert.equal(await page.getByLabel("Publish on").inputValue(), "2099-05-04"); assert.equal(await page.getByLabel("Title", { exact: true }).inputValue(), "Über schöne Websites 💅");
    });
    await step("export: 3 PDFs, 3 TXT, clipboard", async () => {
      await btn("Export").click(); await page.waitForTimeout(200); await shot("10-export");
      for (const [name, file] of [["Storyboard as PDF", "storyboard.pdf"], ["Script document as PDF", "skript.pdf"], ["Scene checklist as PDF", "checkliste.pdf"]]) {
        const d = await grab(() => btn(`Download ${name}`).click()); assert.equal(d.name, `ueber-schoene-websites-${file}`); assert.ok((await PDFDocument.load(d.data)).getPageCount() >= 1); fs.writeFileSync(`${OUT}/${file}`, d.data);
      }
      const t = await grab(() => btn("Download Script as TXT").click()); assert.match(t.data.toString(), /HOOK[^]*INTRODUCTION[^]*MAIN CONTENT[^]*VALUE[^]*CTA[^]*CAPTION/); assert.doesNotMatch(t.data.toString(), /\|\|/);
      const c = await grab(() => btn("Download Scene checklist as TXT").click()); assert.match(c.data.toString(), /\[x\] Blumen kaufen/);
      await grab(() => btn("Download Voiceover with marks as TXT").click()); await btn("Full script").click(); assert.match(await clip(), /HOOK/); await btn("Close").click();
    });
    await step("library: filters, duplicate, reopen, delete", async () => {
      await page.goto(`${URL_}/reels/library`); await btn(/^Duplicate Über/).click(); await page.getByText("Reel duplicated").waitFor(); assert.equal((await db()).length, 9);
      const rows = () => page.waitForTimeout(150).then(() => page.locator("main ul > li").count());
      await page.getByLabel("Category").selectOption("Branding"); assert.equal(await rows(), 2); await page.getByLabel("Status", { exact: true }).selectOption("Ready to Film"); await page.waitForTimeout(300); assert.equal(await rows(), 1); await shot("11-library");
      await page.goto(`${URL_}/reels/library`); await page.getByLabel("Format").selectOption("broll"); assert.equal(await rows(), 1); await page.getByLabel("Format").selectOption(""); await page.getByLabel("Length").selectOption("90"); assert.equal(await rows(), 1); await page.getByLabel("Length").selectOption("");
      await btn("Ideas").click(); await page.getByRole("heading", { name: "Mein eigener Titel" }).waitFor(); await btn("Saved scripts").click(); await page.waitForTimeout(300); assert.equal(await rows(), 9);
      await btn(/^Delete .*\(copy\)/).click(); await btn("Delete reel").click(); await page.getByText("Reel deleted").waitFor(); assert.equal((await db()).length, 8);
      await page.getByRole("link", { name: `Open ${title}` }).click(); await page.getByRole("tab", { name: "Script" }).waitFor();
    });
    await step("hook generator page and hook to reel", async () => {
      await page.goto(`${URL_}/reels/hooks`); await page.getByLabel("Topic").fill("Preise"); await btn("Question").click(); await btn("Generate Hooks").click(); await page.getByText(/hooks saved \(demo\)/).waitFor(); await page.waitForTimeout(200); await shot("12-hooks");
      await btn("Favourites").click(); assert.ok(await page.getByRole("textbox", { name: "Hook text" }).count() >= 1); const text = await page.getByRole("textbox", { name: "Hook text" }).first().inputValue();
      await page.getByRole("link", { name: "Use for a reel" }).first().click(); assert.equal(await page.getByLabel("Hook to start with").inputValue(), text);
    });
    await step("template, and a reel without AI", async () => {
      await page.goto(`${URL_}/reels/templates`); await shot("13-templates"); await page.getByRole("link", { name: "Use Website walkthrough" }).click(); await page.getByRole("radio", { name: "Screen Recording", checked: true }).waitFor(); await page.getByLabel("Topic").fill("Leer"); await btn("Start without AI text").click(); await page.getByRole("tab", { name: "Script" }).waitFor();
      const r = await reel(); assert.equal(r.status, "Idea"); assert.equal(r.scenes.length, 8); assert.ok(r.scenes.every((s) => !s.spoken && s.film)); await btn("Write the script").click(); await page.getByText("Demo: sample text inserted").waitFor(); assert.equal((await reel()).status, "Script Ready");
    });
    await step("checklist page and dashboard numbers", async () => {
      await page.goto(`${URL_}/reels/checklist`); await page.getByRole("checkbox").nth(3).click(); await page.waitForTimeout(300); await shot("14-checklist-page");
      await page.goto(`${URL_}/reels/library`); await page.getByLabel(/^Status of/).last().selectOption("Published"); await page.waitForTimeout(200); await page.getByLabel(/^Status of/).last().selectOption("Completed"); await page.waitForTimeout(200);
      await page.goto(`${URL_}/reels`); await page.getByText("Coming up").waitFor(); await page.waitForTimeout(300); await shot("15-dashboard", true);
      for (const [l, n] of [["Planned", 7], ["Finished", 1], ["Published", 1]]) assert.equal(await page.locator("dl a", { hasText: l }).locator("dd").innerText(), String(n), l);
    });
    await step("backup holds reels, ideas and hooks", async () => {
      await page.goto(`${URL_}/settings`); const b = await grab(() => btn("Download backup").click()); fs.writeFileSync(`${OUT}/reel-backup.json`, b.data);
      await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const t = r.result.transaction(["reels", "ideas", "hooks"], "readwrite"); for (const s of ["reels", "ideas", "hooks"]) t.objectStore(s).clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
      await page.locator("input[type=file]").setInputFiles(`${OUT}/reel-backup.json`); await page.getByText("Backup restored: 9 projects").waitFor(); assert.equal((await db()).length, 9); assert.equal((await db("ideas")).length, 5); assert.ok((await db("hooks")).length > 1);
    });
    await step("no browser errors", async () => assert.deepEqual(errors, []));
    console.log("\nAll reel checks passed.");
  } catch (e) { console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); }
}
