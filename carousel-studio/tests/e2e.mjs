// Walks through the whole app in demo mode. Start the app first, then: node tests/e2e.mjs [url] [output folder]
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const JSZip = require("jszip");
const { PDFDocument } = require("pdf-lib");

const URL_ = process.argv[2] ?? "http://localhost:3000", OUT = process.argv[3] ?? "test-output";
fs.mkdirSync(OUT, { recursive: true });
const text = (s, role) => s.els.find((e) => e.role === role)?.text;
const pngSize = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];
const grabFrom = (page) => async (click) => { const [d] = await Promise.all([page.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
const browser = await chromium.launch();

/** Each group has its own empty browser profile, so groups run side by side. */
async function run(group, body) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
  const step = async (name, fn) => { try { await fn(); console.log("ok  ", group, "|", name); } catch (e) { await shot(`FAILED-${group}`); console.log("FAIL", group, "|", name); throw e; } };
  const btn = (name, exact = true) => page.getByRole("button", { name, exact });
  const saved = () => page.getByText("Saved", { exact: true }).waitFor();
  const db = () => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const q = r.result.transaction("projects").objectStore("projects").getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }));
  const proj = async () => { await saved(); return (await db()).sort((a, b) => b.updatedAt - a.updatedAt)[0]; };
  await body({ page, step, btn, saved, db, proj, shot, errors, grab: grabFrom(page) });
}

const editing = ({ page, step, btn, saved, db, proj, shot, errors, grab }) => (async () => {
  await step("dashboard, first visit", async () => { await page.goto(URL_); await page.getByRole("heading", { name: "Welcome to your studio" }).waitFor(); await page.waitForTimeout(900); await shot("01-dashboard-empty"); });
  await step("create a carousel", async () => {
    await page.goto(`${URL_}/create`);
    await page.getByLabel("Topic").fill("Warum dein Instagram-Profil keine Buchungen bringt");
    await page.waitForTimeout(700); await shot("03-create");
    await btn("Generate My Carousel").click();
    await page.getByTestId("stage").waitFor();
    await page.waitForTimeout(900); await shot("04-editor");
    const p = await proj();
    assert.equal(p.slides.length, 8);
    assert.deepEqual(p.slides.map((s) => s.kind), ["hook", "problem", "context", "value", "value", "value", "value", "cta"]);
    for (const k of ["title", "caption", "altCaption", "cta", "hashtags", "keywords", "firstComment"]) assert.ok(p.extras[k], k);
  });
  await step("edit text, undo, redo", async () => {
    await page.getByLabel("Headline").fill("Donaudampfschifffahrtsgesellschaft braucht auch eine Website");
    assert.match(text((await proj()).slides[0], "headline"), /^Donau/);
    await btn("Undo").click(); assert.doesNotMatch(text((await proj()).slides[0], "headline"), /^Donau/);
    await btn("Redo").click(); assert.match(text((await proj()).slides[0], "headline"), /^Donau/);
  });
  await step("regenerate one slide, others untouched", async () => {
    const before = (await proj()).slides;
    await btn("AI").click(); await btn("Generate a stronger hook").click();
    await page.getByText("Demo: sample text inserted").waitFor();
    const after = (await proj()).slides;
    assert.notEqual(text(after[0], "headline"), text(before[0], "headline"));
    assert.deepEqual(after.slice(1), before.slice(1));
  });
  await step("add, duplicate, reorder, delete slides", async () => {
    await btn("Add slide").click(); assert.equal((await proj()).slides.length, 9);
    await btn("Duplicate slide").click(); assert.equal((await proj()).slides.length, 10);
    await btn("Delete slide").click(); await page.locator('[data-slide="1"] button').first().click(); await btn("Delete slide").click();
    const a = (await proj()).slides; assert.equal(a.length, 8);
    await page.getByRole("button", { name: "Slide 2, Problem" }).click();
    await btn("Move slide down").click();
    const b = (await proj()).slides; assert.equal(b[2].id, a[1].id);
    await page.locator('[data-slide="2"]').dragTo(page.locator('[data-slide="1"]'));
    assert.deepEqual((await proj()).slides.map((s) => s.id), a.map((s) => s.id));
  });
  await step("select, drag, scale and restyle on the canvas", async () => {
    await page.getByRole("button", { name: "Slide 2, Problem" }).click();
    await page.waitForTimeout(200);
    const s = (await proj()).slides[1], h = s.els.find((e) => e.role === "headline");
    const box = await page.getByTestId("stage").boundingBox(), k = box.width / 1080;
    const at = (x, y) => [box.x + x * k, box.y + y * k];
    await page.mouse.click(...at(h.x + 60, h.y + 40));
    await page.getByRole("combobox", { name: "Font", exact: true }).selectOption("Bodoni Moda");
    await btn("Align center").click();
    await page.getByRole("button", { name: "Text colour #B97A86" }).click();
    let e = (await proj()).slides[1].els.find((x) => x.id === h.id);
    assert.equal(e.font, "Bodoni Moda"); assert.equal(e.align, "center"); assert.equal(e.color, "#B97A86");
    await page.mouse.move(...at(e.x + 60, e.y + 40)); await page.mouse.down(); await page.mouse.move(...at(e.x + 100, e.y + 200), { steps: 6 }); await page.mouse.up();
    const moved = (await proj()).slides[1].els.find((x) => x.id === h.id); assert.ok(moved.y > e.y + 100, "moved");
    await page.waitForTimeout(150); await shot("05-canvas-selected");
    await page.mouse.move(...at(moved.x + moved.w, moved.y + moved.h)); await page.mouse.down(); await page.mouse.move(...at(moved.x + moved.w * 0.7, moved.y + moved.h * 0.7), { steps: 6 }); await page.mouse.up();
    const scaled = (await proj()).slides[1].els.find((x) => x.id === h.id); assert.ok(scaled.w < moved.w * 0.85 && scaled.size < moved.size, "scaled");
  });
  await step("shapes: add, duplicate, delete", async () => {
    const n = (await proj()).slides[1].els.length;
    await btn("Elements").click(); await btn("Circle").click(); assert.equal((await proj()).slides[1].els.length, n + 1);
    await btn("Duplicate element").click(); assert.equal((await proj()).slides[1].els.length, n + 2);
    await btn("Delete element").click(); assert.equal((await proj()).slides[1].els.length, n + 1);
  });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
})();

const design = ({ page, step, btn, saved, db, proj, shot, errors, grab }) => (async () => {
  await step("create a carousel (setup)", async () => { await page.goto(`${URL_}/create`); await page.getByLabel("Topic").fill("Testthema"); await btn("Generate My Carousel").click(); await page.getByTestId("stage").waitFor(); });
  await step("add an own element", async () => { await page.getByRole("button", { name: "Slide 2, Problem" }).click(); await btn("Elements").click(); await btn("Circle").click(); });
  await step("photo layout, image upload, background image", async () => {
    await page.getByRole("button", { name: "Slide 4, Value" }).click();
    await btn("Design").click(); await page.getByLabel("Layout of this slide").selectOption("photo");
    await btn("Images").click();
    const file = new URL("../public/bl-logo.png", import.meta.url).pathname;
    let [fc] = await Promise.all([page.waitForEvent("filechooser"), btn("Upload image").click()]); await fc.setFiles(file);
    await page.getByLabel(/^Zoom/).waitFor();
    assert.ok((await proj()).slides[3].els.some((e) => e.role === "photo" && e.src?.startsWith("asset:")));
    await page.getByRole("button", { name: "Slide 5, Value" }).click();
    [fc] = await Promise.all([page.waitForEvent("filechooser"), btn("Background image").click()]); await fc.setFiles(file);
    await page.getByLabel(/^Colour overlay/).waitFor();
    assert.ok((await proj()).slides[4].bg.image);
  });
  await step("all eight templates keep text, photo and own elements", async () => {
    const was = (await proj()).slides.map((s) => [text(s, "headline"), text(s, "body")]);
    await btn("Design").click();
    for (const [i, t] of ["Modern Minimal", "Bold Typography", "Clean Business", "Luxury Beauty", "Educational Carousel", "Minimal Text Focus", "Visual Storytelling", "Editorial Magazine"].entries()) {
      await page.locator("#panel").getByRole("button", { name: t }).click();
      const p = await proj();
      assert.deepEqual(p.slides.map((s) => [text(s, "headline"), text(s, "body")]), was, t);
      assert.ok(p.slides[3].els.some((e) => e.role === "photo" && e.src), `${t}: photo`);
      assert.ok(p.slides[1].els.some((e) => !e.role && e.shape === "ellipse"), `${t}: circle`);
      if (i === 6) { await page.waitForTimeout(500); await shot("06-template-switched"); }
    }
  });
  await step("Brand Kit change and apply", async () => {
    await saved(); const url = page.url();
    await page.goto(`${URL_}/brand`);
    await page.getByLabel("Instagram handle on slides").fill("@testhandle"); await page.waitForTimeout(900); await shot("07-brand");
    await btn("Save Brand Kit").click(); await page.getByText("Brand Kit saved").waitFor();
    await page.goto(url); await page.getByTestId("stage").waitFor();
    await btn("Design").click(); await btn("Apply Brand Kit").click(); await page.getByText("Brand Kit applied to all slides").waitFor();
    assert.ok((await proj()).slides.every((s) => text(s, "handle") === "@testhandle"));
  });
  await step("caption fields are editable and persist after reload", async () => {
    await btn("Caption").click(); await page.getByLabel("First comment", { exact: true }).fill("Neue Frage?"); await saved(); await shot("08-caption");
    await page.getByLabel("Status").selectOption("Completed"); await saved();
    await page.reload(); await page.getByTestId("stage").waitFor();
    const p = await proj(); assert.equal(p.extras.firstComment, "Neue Frage?"); assert.equal(p.status, "Completed");
  });
  await step("preview", async () => { await btn("Preview").click(); await page.waitForTimeout(500); await btn("Next slide").click(); await page.waitForTimeout(600); await shot("09-preview"); await btn("Close").click(); });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
})();

const exporting = ({ page, step, btn, saved, db, proj, shot, errors, grab }) => (async () => {
  await step("templates page", async () => { await page.goto(`${URL_}/templates`); await page.getByRole("heading", { name: "Visual Storytelling" }).waitFor(); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/02-templates.png`, fullPage: true }); });
  await step("create a carousel (setup)", async () => { await page.goto(`${URL_}/create`); await page.getByLabel("Topic").fill("Testthema"); await btn("Generate My Carousel").click(); await page.getByTestId("stage").waitFor(); });
  await page.getByLabel("Status").selectOption("Completed"); await saved();
  await step("export PNG, ZIP, PDF at 1080 × 1350", async () => {
    await btn("Export").click(); await page.waitForTimeout(500); await shot("10-export");
    const png = await grab(() => btn("Download slide 1 as PNG").click()); assert.deepEqual(pngSize(png.data), [1080, 1350]);
    const z = await grab(() => btn("Download all as ZIP").click()); const zip = await JSZip.loadAsync(z.data);
    const names = Object.keys(zip.files).filter((n) => n.endsWith(".png")); assert.equal(names.length, 8); assert.ok(zip.files["caption.txt"]);
    for (const n of names) { const b = await zip.files[n].async("nodebuffer"); assert.deepEqual(pngSize(b), [1080, 1350]); fs.writeFileSync(`${OUT}/export-${n.slice(-6)}`, b); }
    await btn("PDF preview").click(); await page.locator("iframe").waitFor();
    const pdf = await grab(() => btn("Download PDF").click()); const doc = await PDFDocument.load(pdf.data);
    assert.equal(doc.getPageCount(), 8); assert.deepEqual(Object.values(doc.getPage(0).getSize()), [1080, 1350]);
    await btn("Close").click();
  });
  await step("library: open, duplicate, filter, export, delete", async () => {
    await page.getByLabel("Back to My Projects").click();
    await btn(/^Duplicate /).first().click(); await page.waitForTimeout(700); assert.equal((await db()).length, 2);
    await shot("11-projects");
    await grab(() => btn(/^Export /).first().click());
    await btn(/^Delete /).first().click(); await btn("Delete project").click(); await page.getByText("Project deleted").waitFor(); assert.equal((await db()).length, 1);
    await btn("Idea").click(); await page.getByText("No project matches").waitFor(); await btn("Completed").click();
    await page.getByRole("link", { name: /^Open / }).first().click(); await page.getByTestId("stage").waitFor();
  });
  await step("backup and restore", async () => {
    await page.goto(`${URL_}/settings`); const b = await grab(() => btn("Download backup").click()); fs.writeFileSync(`${OUT}/backup.json`, b.data);
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bylunalistudio"); r.onsuccess = () => { const t = r.result.transaction("projects", "readwrite"); t.objectStore("projects").clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await page.locator('input[type=file]').setInputFiles(`${OUT}/backup.json`); await page.getByText("Backup restored: 1 project").waitFor(); assert.equal((await db()).length, 1); await shot("12-settings");
    await page.goto(URL_); await page.getByText("Welcome back").waitFor(); await page.waitForTimeout(900); await shot("13-dashboard");
  });
  await step("5 and 12 slides, and an empty project", async () => {
    for (const n of [5, 12]) {
      await page.goto(`${URL_}/create`); await page.getByLabel("Topic").fill("Test"); await page.getByLabel(/^Number of slides/).fill(String(n));
      await btn("Generate My Carousel").click(); await page.getByTestId("stage").waitFor(); assert.equal((await proj()).slides.length, n);
    }
    await page.goto(`${URL_}/create`); await page.getByLabel("Topic").fill("Idee"); await btn("Start without AI text").click(); await page.getByTestId("stage").waitFor(); assert.equal((await proj()).status, "Idea");
  });
  await step("no browser errors", async () => assert.deepEqual(errors, []));
})();

const results = await Promise.allSettled([run("editing", editing), run("design", design), run("export", exporting)]);
await browser.close();
const failed = results.filter((r) => r.status === "rejected");
failed.forEach((f) => console.error(f.reason));
console.log(failed.length ? `\n${failed.length} group(s) failed.` : "\nAll checks passed.");
process.exit(failed.length ? 1 : 0);
