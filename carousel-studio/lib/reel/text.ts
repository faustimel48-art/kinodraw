import type { Extras, Lang } from "../types";
import { formatLabel, PARTS } from "./options";
import type { Part, Reel, Scene } from "./types";

/** Text without the marks for emphasis and pauses. */
export const plain = (s: string) => s.replace(/\s*\|+\s*/g, " ").replace(/\*/g, "").replace(/ +([,.!?…])/g, "$1").replace(/ {2,}/g, " ").trim();
export const overlayPlain = (s: string) => s.replace(/\*/g, "");
export const words = (s: string) => (plain(s).match(/\S+/g) ?? []).length;
/** Seconds it takes to say a text calmly, pauses included. */
export const speakSeconds = (s: string) => {
  const long = (s.match(/\|\|/g) ?? []).length, short = (s.replace(/\|\|/g, "").match(/\|/g) ?? []).length;
  return words(s) / 2.5 + long * 0.7 + short * 0.3;
};
export const total = (scenes: Scene[]) => scenes.reduce((n, s) => n + s.seconds, 0);

/** Whole seconds per scene, weighted by what is said or read in it, adding up to the target. */
export function fitSeconds(scenes: Scene[], target: number): Scene[] {
  if (!scenes.length) return scenes;
  const need = scenes.map((s) => Math.max(1.6, speakSeconds(s.spoken), words(s.overlay) / 3));
  const k = target / need.reduce((a, b) => a + b, 0);
  const secs = need.map((n) => Math.max(1, Math.round(n * k)));
  let diff = target - secs.reduce((a, b) => a + b, 0);
  while (diff) {
    const i = secs.indexOf(Math.max(...secs));
    if (diff < 0 && secs[i] <= 1) break;
    secs[i] += Math.sign(diff);
    diff -= Math.sign(diff);
  }
  return scenes.map((s, i) => ({ ...s, seconds: secs[i] }));
}

/** Adds pauses between sentences and before a colon's payoff. Existing marks stay. */
export function autoMark(s: string) {
  if (s.includes("|")) return s;
  return s.trim().replace(/([.!?…]["“”]?)\s+(?=\S)/g, "$1 || ").replace(/([:–])\s+(?=\S)/g, "$1 | ");
}

export function overlayProblem(o: string): string {
  const lines = overlayPlain(o).split("\n").filter((l) => l.trim());
  if (lines.length > 2) return "More than two lines";
  return lines.some((l) => l.length > 32) ? "A line is longer than 32 characters" : "";
}

export const hasScript = (r: Reel) => r.scenes.some((s) => s.spoken.trim() || s.overlay.trim());

/* ---- checklist ---- */

export interface Task { key: string; group: string; text: string; own?: boolean }
const L = {
  de: {
    prep: "Vorbereiten", film: "Filmen", voice: "Ton", edit: "Schneiden", post: "Veröffentlichen",
    camera: "Kamera vorbereiten: Akku, Speicher, Linse putzen", light: "Licht kontrollieren", bg: "Hintergrund überprüfen", script: "Skript einmal laut sprechen und kürzen, wo du stolperst",
    material: "Bereitlegen: ", quiet: "Benachrichtigungen aus, Browser aufräumen, Zoom auf 125 %", consent: "Einverständnis einholen, falls eine Kundin oder ihr Studio zu sehen ist", same: "Vorher und Nachher im gleichen Ausschnitt aufnehmen",
    scene: "Szene", mic: "Ton prüfen: kurze Probeaufnahme", vo: "Voiceover aufnehmen", broll: "B-Roll aufnehmen: zwei, drei Extra-Clips als Reserve",
    overlays: "Texteinblendungen einsetzen", cut: "Schnitt durchführen, Pausen am Anfang raus", subs: "Untertitel kontrollieren", safe: "Prüfen, ob Text von der Instagram-Oberfläche verdeckt wird", exp: "Exportieren: 1080 × 1920",
    cover: "Titelbild auswählen", caption: "Caption und Hashtags einfügen", publish: "Veröffentlichen", comment: "Ersten Kommentar posten",
  },
  en: {
    prep: "Prepare", film: "Film", voice: "Sound", edit: "Edit", post: "Publish",
    camera: "Prepare the camera: battery, storage, clean lens", light: "Check the light", bg: "Check the background", script: "Say the script out loud once and cut where you stumble",
    material: "Have ready: ", quiet: "Notifications off, tidy the browser, zoom to 125%", consent: "Get consent if a client or her studio is visible", same: "Record before and after in the same framing",
    scene: "Scene", mic: "Check the sound with a short test", vo: "Record the voiceover", broll: "Record B-roll: two or three spare clips",
    overlays: "Add the text overlays", cut: "Edit, and cut the pause at the start", subs: "Check the subtitles", safe: "Check that Instagram’s buttons don’t cover any text", exp: "Export: 1080 × 1920",
    cover: "Choose the cover", caption: "Paste caption and hashtags", publish: "Publish", comment: "Post the first comment",
  },
} satisfies Record<Lang, Record<string, string>>;

/** The reel's own to-do list, always in step with its scenes and format. */
export function checklist(r: Reel): Task[] {
  const t = L[r.brief.language], f = r.brief.format, onCamera = ["talking", "tutorial", "story"].includes(f);
  const speech = r.scenes.some((s) => s.spoken.trim());
  const material = [...new Set(r.scenes.flatMap((s) => s.material.split(/[,;\n]/)).map((m) => m.trim()).filter(Boolean))];
  const list: Task[] = [];
  const add = (group: string, key: string, text: string) => list.push({ key, group, text });
  if (speech) add(t.prep, "script", t.script);
  if (material.length) add(t.prep, "material", t.material + material.join(", "));
  if (f !== "screen") { add(t.prep, "camera", t.camera); add(t.prep, "light", t.light); add(t.prep, "bg", t.bg); }
  if (f === "screen" || f === "tutorial") add(t.prep, "quiet", t.quiet);
  if (f === "beforeafter") { add(t.prep, "consent", t.consent); add(t.prep, "same", t.same); }
  r.scenes.forEach((s, i) => add(t.film, `scene:${s.id}`, `${t.scene} ${i + 1}${s.film.trim() ? `: ${s.film.trim()}` : ""}`));
  if (f !== "screen") add(t.film, "broll", t.broll);
  if (speech) { add(t.voice, "mic", t.mic); if (!onCamera) add(t.voice, "vo", t.vo); }
  add(t.edit, "cut", t.cut);
  if (r.scenes.some((s) => s.overlay.trim())) add(t.edit, "overlays", t.overlays);
  if (speech) add(t.edit, "subs", t.subs);
  add(t.edit, "safe", t.safe); add(t.edit, "exp", t.exp);
  add(t.post, "cover", t.cover); add(t.post, "caption", t.caption); add(t.post, "publish", t.publish);
  if (r.extras.firstComment.trim()) add(t.post, "comment", t.comment);
  return [...list.filter((x) => !r.hidden.includes(x.key)), ...r.ownTasks.map((o) => ({ key: o.id, group: t.edit, text: o.text, own: true }))]
    .sort((a, b) => [t.prep, t.film, t.voice, t.edit, t.post].indexOf(a.group) - [t.prep, t.film, t.voice, t.edit, t.post].indexOf(b.group));
}

/* ---- plain text versions ---- */

const partLabel = (p: Part) => PARTS.find((x) => x.id === p)!.label.toUpperCase();
export function scriptText(r: Reel): string {
  const head = [r.title, `${formatLabel(r.brief.format)}, ${total(r.scenes)} s`, ""];
  let last: Part | null = null;
  const body = r.scenes.flatMap((s, i) => {
    const out: string[] = [];
    if (s.part !== last) out.push(partLabel((last = s.part)), "");
    out.push(`Scene ${i + 1} (${s.seconds} s)`);
    if (s.film) out.push(`Video: ${s.film}`);
    if (s.camera || s.movement) out.push(`Camera: ${[s.camera, s.movement].filter(Boolean).join(", ")}`);
    if (s.overlay) out.push(`Text: ${overlayPlain(s.overlay).replace(/\n/g, " / ")}`);
    if (s.spoken) out.push(`Voice: ${plain(s.spoken)}`);
    if (s.material) out.push(`Material: ${s.material}`);
    return [...out, ""];
  });
  return [...head, ...body, ...captionLines(r.extras)].join("\n").trim() + "\n";
}
const captionLines = (e: Extras) => (e.caption ? ["CAPTION", "", e.caption, "", e.hashtags, "", ...(e.firstComment ? ["FIRST COMMENT", "", e.firstComment] : [])] : []);
export const voiceText = (r: Reel, marks: boolean) => r.scenes.map((s) => (marks ? s.spoken : plain(s.spoken))).filter((x) => x.trim()).join("\n\n") + "\n";
export const overlayText = (r: Reel) => r.scenes.map((s, i) => (s.overlay.trim() ? `${i + 1}. ${overlayPlain(s.overlay).replace(/\n/g, " / ")}` : "")).filter(Boolean).join("\n") + "\n";
export function checklistText(r: Reel): string {
  let g = "";
  return checklist(r).flatMap((t) => [...(t.group !== g ? [`${g ? "\n" : ""}${(g = t.group)}`] : []), `[${r.done.includes(t.key) ? "x" : " "}] ${t.text}`]).join("\n") + "\n";
}

/** Takes over an edit of the bare text and keeps the marks on all words before and after the change. */
export function remark(marked: string, next: string): string {
  const old = marked.replace(/\s*(\|+)\s*/g, "$1 ").split(/\s+/).filter(Boolean), bare = old.map((w) => w.replace(/[*|]/g, "")), now = next.split(/\s+/).filter(Boolean);
  let a = 0, b = 0;
  while (a < now.length && a < bare.length && bare[a] === now[a]) a++;
  while (b < now.length - a && b < bare.length - a && bare.at(-1 - b) === now.at(-1 - b)) b++;
  const out = [...old.slice(0, a), ...now.slice(a, now.length - b), ...old.slice(old.length - b)].join(" ").replace(/(\S)(\|+)(?=\s|$)/g, "$1 $2");
  // An emphasis that lost one of its asterisks would run on to the end.
  return (out.match(/\*/g) ?? []).length % 2 ? next : out;
}
