// Content Strategy planner, from pillars to a published post, in demo mode.
// Start the app without an API key first, then: node tests/strategy.mjs [url] [output folder]
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const URL_ = process.argv[2] ?? "http://localhost:3000", OUT = process.argv[3] ?? "test-output";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && !/status of 500/.test(m.text()) && errors.push(m.text()));
const shot = (n, fullPage = false) => page.screenshot({ path: `${OUT}/strategy-${n}.png`, fullPage });
const step = async (n, fn) => { try { await fn(); console.log("ok  ", n); } catch (e) { await shot("FAILED"); console.log("FAIL", n); throw e; } };
const btn = (name, exact = true) => page.getByRole("button", { name, exact });
const link = (name, exact = true) => page.getByRole("link", { name, exact });
const tab = (name) => page.getByRole("navigation", { name: "Content Strategy" }).getByRole("link", { name, exact: true }).click();
const all = (s) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), s);
const dialog = page.getByRole("dialog");
const headline = (p, i) => p.slides[i].els.find((e) => e.role === "headline")?.text;
const toast = (t) => page.getByText(t).first().waitFor();

try {
  await step("projects made before the planner survive the database update", async () => {
    await page.goto(`${URL_}/icon.png`);
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio", 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("projects", { keyPath: "id" }).put({ id: "old", name: "Altes Projekt", brief: { topic: "Alt", contentType: "Tips" }, status: "Idea", slides: [], extras: {}, createdAt: 1, updatedAt: 1 }); d.createObjectStore("assets", { keyPath: "id" }); d.createObjectStore("kv"); }; r.onsuccess = () => { r.result.close(); ok(); }; }));
    await page.goto(`${URL_}/projects`); await link("Altes Projekt").waitFor();
    await btn("Delete Altes Projekt").click(); await btn("Delete project").click(); await toast("Project deleted");
  });
  await step("overview, first visit, six pillars", async () => {
    await link("Content Strategy").click(); await page.getByText("No plan yet").waitFor(); await shot("01-empty");
    assert.deepEqual((await all("pillars")).sort((a, b) => a.order - b.order).map((p) => p.name), ["Education", "Problems & Solutions", "Expertise", "Trust & Personal Brand", "Services & Offers", "Inspiration"]);
  });
  await step("pillars: create, edit, reorder, delete", async () => {
    await tab("Pillars"); await shot("02-pillars");
    await btn("New pillar").click(); await btn("Save pillar").click(); await page.getByText("Give the pillar a name first.").waitFor();
    await page.getByLabel("Name", { exact: true }).fill("Humor"); await btn("Color #C9A66B").click(); await btn("Save pillar").click(); await toast("Pillar saved");
    await btn("Move Humor up").click(); await page.waitForTimeout(150);
    let l = (await all("pillars")).sort((a, b) => a.order - b.order); assert.equal(l[5].name, "Humor"); assert.equal(l[5].color, "#C9A66B");
    await btn("Edit Humor").click(); await page.getByLabel("Description").fill("Studio-Memes"); await btn("Save pillar").click(); await page.getByText("Studio-Memes").waitFor();
    await btn("Delete Humor").click(); await btn("Delete pillar").click(); await toast("Pillar deleted"); assert.equal((await all("pillars")).length, 6);
  });
  await step("generator: validation, server error, then a plan", async () => {
    await link("Create content plan").first().click();
    await btn("Generate 12 posts").click(); await page.getByText("Write what this plan should focus on.").waitFor();
    await page.getByLabel("Campaign or monthly focus").fill("Mehr Anfragen für Websites"); await shot("03-generator", true);
    await page.route("**/api/strategy/plan", (r) => r.fulfill({ status: 500, json: { error: "Server kaputt" } }), { times: 1 });
    await btn("Generate 12 posts").click(); await page.getByText("Server kaputt").waitFor();
    assert.equal(await page.getByLabel("Campaign or monthly focus").inputValue(), "Mehr Anfragen für Websites");
    await btn("Generate 12 posts").click(); await page.getByRole("heading", { name: "Mehr Anfragen für Websites" }).waitFor(); await shot("04-plan", true);
    const [s] = await all("strategies"); assert.equal(s.posts.length, 12); assert.equal(s.weeks.length, 4);
    for (const p of s.posts) { assert.ok(p.hook && p.cta && p.purpose && p.pillarId, p.title); assert.ok(["Carousel", "Reel", "Story"].includes(p.format)); assert.equal((new Date(`${p.date}T12:00`).getDay() + 6) % 7 % 2, 0); }
  });
  await step("edit the strategy, save one idea, add the rest to the calendar once", async () => {
    await btn("Edit strategy").click(); await page.getByLabel("Title").fill("Website-Monat"); await btn("Save strategy").click(); await page.getByRole("heading", { name: "Website-Monat" }).waitFor();
    await btn("Save as idea").first().click(); await toast("1 post added to the library");
    await btn("Add remaining 11 to calendar").click(); await link("See the calendar").waitFor();
    assert.equal((await all("entries")).length, 11); assert.equal((await all("planideas")).length, 1);
  });
  await step("calendar: drag to another day, filters, list", async () => {
    await link("See the calendar").click(); await page.waitForTimeout(300);
    const e = (await all("entries")).sort((a, b) => a.date.localeCompare(b.date))[0], day = new Date(`${e.date}T12:00`); day.setDate(day.getDate() + 1);
    const to = day.toISOString().slice(0, 10);
    await page.locator(`[data-day="${e.date}"] a[draggable]`).first().dragTo(page.locator(`[data-day="${to}"]`)); await toast("Moved to");
    assert.equal((await all("entries")).find((x) => x.id === e.id).date, to); await page.waitForTimeout(3400); await shot("05-calendar");
    const days = (await all("entries")).map((x) => x.date.slice(0, 7)), month = days.sort((a, b) => days.filter((d) => d === b).length - days.filter((d) => d === a).length)[0];
    await page.goto(`${URL_}/strategy?tab=calendar&month=${month}`); await btn("List").click(); await page.locator("main li").first().waitFor(); const n = await page.locator("main li").count();
    await page.getByLabel("Filter by format").selectOption("Reel"); const reels = await page.locator("main li").count(); assert.ok(reels > 0 && reels < n);
    await page.getByLabel("Filter by status").selectOption("Published"); await page.getByText("Nothing matches these filters").waitFor(); await btn("Clear").click(); await shot("06-list");
  });
  let id;
  await step("entry: create, unsaved changes are protected, AI caption", async () => {
    await link("New entry").click(); await btn("Save").click(); await dialog.getByText("Give it a title first.").waitFor();
    await dialog.getByLabel("Title").fill("Preise zeigen"); await dialog.getByLabel("Main topic").fill("Warum Ab-Preise Anfragen filtern");
    await dialog.getByLabel("Hook").fill("Preis auf Anfrage? Dann frag ich woanders."); await dialog.getByLabel("Key message").fill("Ab-Preise sparen Zeit"); await dialog.getByLabel("CTA").fill("Kommentier „Preis“");
    await dialog.getByLabel("Content pillar").selectOption({ label: "Problems & Solutions" }); await dialog.getByLabel("Strategic goal").selectOption("Trust");
    await btn("PMU Artists").click(); await btn("Close").click(); await dialog.getByText("Close without saving").waitFor(); await btn("Keep editing").click();
    await btn("Write with AI").click(); await btn("Rewrite with AI").waitFor(); await dialog.getByLabel("Caption").fill("Meine Caption"); await shot("07-entry");
    await btn("Save").click(); await toast("Saved"); id = (await all("entries")).find((e) => e.title === "Preise zeigen").id;
  });
  await step("Create Carousel takes the whole briefing along", async () => {
    await page.goto(`${URL_}/strategy?tab=calendar&entry=${id}`); await btn("Create Carousel").click();
    await page.getByText("Briefing taken from “Preise zeigen”").waitFor(); await page.waitForTimeout(500); await shot("08-briefing");
    assert.equal(await page.getByLabel("Topic").inputValue(), "Warum Ab-Preise Anfragen filtern"); assert.equal(await page.getByLabel("Content goal").inputValue(), "Trust");
    assert.equal(await page.getByRole("textbox", { name: "Custom CTA" }).inputValue(), "Kommentier „Preis“"); assert.equal(await page.getByLabel("Key message").inputValue(), "Ab-Preise sparen Zeit");
    assert.equal(await btn("PMU Artists").getAttribute("aria-pressed"), "false"); assert.equal(await btn("Nail Studios").getAttribute("aria-pressed"), "true");
    const [req] = await Promise.all([page.waitForRequest("**/api/generate"), btn("Generate My Carousel").click()]);
    assert.match(req.postDataJSON().pillar, /Problems & Solutions/); await page.getByTestId("stage").waitFor();
    const [p] = await all("projects"); assert.equal(headline(p, 0), "Preis auf Anfrage? Dann frag ich woanders."); assert.deepEqual(p.source, { type: "entry", id });
    const e = (await all("entries")).find((x) => x.id === id); assert.equal(e.projectId, p.id); assert.equal(e.status, "In Progress"); assert.equal(e.caption, "Meine Caption");
  });
  await step("status follows the studio; Edit Strategy leads back; publish updates both", async () => {
    await page.getByLabel("Status").selectOption("Completed"); await page.getByText("Saved", { exact: true }).waitFor(); await page.waitForTimeout(700);
    await page.waitForTimeout(300); await shot("09-studio"); await link("Edit Strategy").click(); await dialog.waitFor();
    assert.equal(await dialog.getByLabel("Status").inputValue(), "Ready"); await btn("Open Carousel").waitFor();
    await btn("Mark as Published").click(); await toast("Marked as published");
    assert.equal((await all("entries")).find((x) => x.id === id).status, "Published"); assert.equal((await all("projects"))[0].status, "Published");
  });
  await step("Create Reel: whole briefing, date and status travel both ways", async () => {
    const before = (await all("entries")).find((x) => x.title === "So entsteht eine Studio-Website"); assert.ok(before);
    await page.goto(`${URL_}/strategy?tab=calendar&entry=${before.id}`); await dialog.getByLabel("Hook").fill("Erst Fragen, dann Farben."); await btn("Create Reel").click();
    await page.getByText("Briefing taken from “So entsteht eine Studio-Website”").waitFor(); await page.waitForTimeout(400); await shot("09-reel-briefing", true);
    assert.equal(await page.getByLabel("Topic").inputValue(), before.topic); assert.equal(await page.getByLabel("Hook to start with").inputValue(), "Erst Fragen, dann Farben."); assert.equal(await page.getByLabel("Content goal").inputValue(), "Trust");
    assert.match(await page.getByLabel("Notes and structure").inputValue(), /Key message: Gutes Design[^]*Content pillar: Trust & Personal Brand/); assert.equal(await page.getByRole("combobox", { name: /^CTA/ }).inputValue(), "Follow for more");
    await btn("Generate My Reel").click(); await page.getByRole("tab", { name: "Script" }).waitFor(); const [r] = await all("reels");
    assert.deepEqual(r.source, { type: "entry", id: before.id }); assert.equal(r.publishDate, before.date); assert.equal((await all("entries")).find((x) => x.id === before.id).status, "In Progress");
    await page.getByLabel("Status").selectOption("Completed"); await page.getByLabel("Publish on").fill("2027-01-20"); await page.waitForTimeout(300); await link("Edit Strategy").click(); await dialog.waitFor();
    assert.equal(await dialog.getByLabel("Status").inputValue(), "Ready"); assert.equal(await dialog.getByLabel("Planned date").inputValue(), "2027-01-20");
    await dialog.getByLabel("Planned date").fill("2027-01-21"); await btn("Save").click(); await toast("Saved"); assert.equal((await all("reels"))[0].publishDate, "2027-01-21");
    await page.goto(`${URL_}/strategy?tab=calendar&entry=${before.id}`); await btn("Open Reel").waitFor(); await btn("Mark as Published").click(); await toast("Marked as published"); assert.equal((await all("reels"))[0].status, "Published");
  });
  await step("idea library: starters, search, favorites, duplicate, calendar, carousel", async () => {
    await tab("Ideas"); await btn("Delete ", false).first().click(); await btn("Delete idea").click(); await btn("Add 12 starter ideas").click(); await toast("12 ideas added"); await page.waitForTimeout(300); await shot("10-ideas");
    await page.getByLabel("Search ideas").fill("bio bucht"); assert.equal(await page.locator("main li").count(), 1);
    await btn("Favorite: Die Bio, die bucht").click(); await page.getByLabel("Search ideas").fill(""); await btn("Favorites").click(); await page.waitForTimeout(150); assert.equal(await page.locator("main li").count(), 1);
    await btn("Duplicate Die Bio, die bucht").click(); await toast("Duplicated"); assert.equal((await all("planideas")).length, 13);
    await btn("Create Carousel: Die Bio, die bucht").click(); await page.getByText("Briefing taken from").waitFor(); await btn("Start without AI text").click(); await page.getByTestId("stage").waitFor();
    const i = (await all("planideas")).find((x) => x.title === "Die Bio, die bucht"); assert.equal(i.status, "Used"); assert.ok(i.projectId);
    await page.goto(`${URL_}/strategy?tab=ideas`); await btn("Create Reel: Die Bio, die bucht").first().click(); await page.getByText("Briefing taken from").waitFor(); await page.goto(`${URL_}/strategy?tab=ideas&idea=${i.id}`); await btn("Add to calendar", true).last().click(); await page.waitForURL(/entry=/);
    const moved = (await all("projects")).find((x) => x.id === i.projectId); assert.equal(moved.source.type, "entry"); await btn("Open Carousel").waitFor();
    await page.goto(`${URL_}/strategy?tab=ideas`); await btn("Add to calendar: Drei Beiträge zum Anpinnen").click(); await dialog.waitFor();
    assert.equal(await dialog.getByLabel("Title").inputValue(), "Drei Beiträge zum Anpinnen"); await btn("Close").click();
  });
  await step("assistant: failure keeps the question, answer uses the calendar, suggestion becomes an idea", async () => {
    await tab("Assistant"); await shot("11-assistant");
    await page.route("**/api/strategy/assistant", (r) => r.fulfill({ status: 500, json: { error: "Kurz weg" } }), { times: 1 });
    await page.getByLabel("Your question").fill("Und jetzt?"); await btn("Send").click(); await page.getByText("Kurz weg").waitFor(); assert.equal(await page.getByLabel("Your question").inputValue(), "Und jetzt?");
    const [req] = await Promise.all([page.waitForRequest("**/api/strategy/assistant"), btn("Which content pillars am I neglecting?").click()]);
    const b = req.postDataJSON(); assert.match(b.positioning, /beauty/); assert.equal(b.strategy.title, "Website-Monat"); assert.ok(b.entries.length > 5); assert.equal(b.pillars.length, 6);
    await btn("Save idea").first().click(); await link("In library").waitFor(); await page.waitForTimeout(400); await shot("12-answer"); assert.equal((await all("planideas")).length, 14);
  });
  await step("overview counts, goal, everything survives a reload", async () => {
    await tab("Overview"); await page.getByLabel("Monthly goal").fill("8"); await page.keyboard.press("Enter"); await toast("Monthly goal saved"); await page.reload();
    await page.getByText("1 of 8 published").waitFor(); await page.getByRole("heading", { name: "Website-Monat" }).waitFor(); await page.waitForTimeout(400); await shot("13-overview", true);
  });
  await step("duplicate and delete entry and strategy", async () => {
    const n = (await all("entries")).length; await tab("Calendar"); await btn("List").click();
    await btn("Duplicate Preise zeigen").click(); await toast("Duplicated"); const c = (await all("entries")).find((e) => e.title === "Preise zeigen (copy)"); assert.equal(c.projectId, undefined); assert.equal(c.status, "Planned");
    await btn("Delete Preise zeigen (copy)").click(); await btn("Delete entry").click(); await toast("Entry deleted"); assert.equal((await all("entries")).length, n);
    await tab("Strategies"); await btn("Duplicate Website-Monat").click(); await link("Website-Monat (copy)").waitFor(); await btn("Delete Website-Monat (copy)").click(); await btn("Delete strategy").click(); await toast("Strategy deleted"); assert.equal((await all("strategies")).length, 1);
  });
  await step("backup brings the plan back", async () => {
    await page.goto(`${URL_}/settings`); const [d] = await Promise.all([page.waitForEvent("download"), btn("Download backup").click()]); await d.saveAs(`${OUT}/plan-backup.json`);
    const n = (await all("entries")).length;
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const t = r.result.transaction("entries", "readwrite"); t.objectStore("entries").clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await page.locator("input[type=file]").setInputFiles(`${OUT}/plan-backup.json`); await toast("Backup restored"); assert.equal((await all("entries")).length, n);
  });
  await step("phone width: no sideways scrolling", async () => {
    await page.setViewportSize({ width: 360, height: 700 });
    for (const t of ["overview", "calendar", "plans", "ideas", "pillars", "assistant"]) { await page.goto(`${URL_}/strategy?tab=${t}`); await page.waitForTimeout(400); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t); if (["overview", "calendar", "ideas"].includes(t)) await shot(`phone-${t}`); }
    await page.goto(`${URL_}/strategy?tab=calendar&entry=${id}`); await dialog.waitFor(); await shot("phone-entry");
  });
  await step("API refuses bad input", async () => {
    assert.equal((await page.request.post(`${URL_}/api/strategy/plan`, { data: {} })).status(), 400); assert.equal((await page.request.post(`${URL_}/api/strategy/toString`, { data: {} })).status(), 404);
  });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
  console.log("\nAll planner checks passed.");
} catch (e) { console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); }
