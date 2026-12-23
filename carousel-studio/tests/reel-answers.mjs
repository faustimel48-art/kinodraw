/** What Claude would answer to a Reel Studio request, for tests. */
export function reelAnswer(p) {
  const caption = { caption: "KI Caption", altCaption: "Alt", cta: "C", hashtags: ["pmu", "#lash"], keywords: ["k"], firstComment: "F?" };
  const hooks = (n) => Array.from({ length: n }, (_, i) => ({ type: ["problem", "question", "Mistake"][i % 3], text: `KI Hook ${i + 1}`, overlay: `Hook\n*${i + 1}*` }));
  let m;
  if ((m = p.match(/in this order, exactly (\d+)/))) return { title: "KI Reel", hooks: hooks(8), ...caption, scenes: Array.from({ length: p.includes("WRONG COUNT") ? 2 : +m[1] }, (_, i) => ({ part: "main", seconds: 4, film: `Motiv ${i + 1}`, camera: "Nah", movement: "Steht", spoken: `Das ist *Szene* ${i + 1}. || Weiter.`, overlay: `Szene *${i + 1}*`, material: "" })) };
  if ((m = p.match(/^Develop (\d+) reel ideas/))) return { ideas: Array.from({ length: +m[1] }, (_, i) => ({ title: `KI Idee ${i + 1}`, hook: "H", audience: "A", problem: "P", value: "V", category: "website tips", goal: "Trust", format: "Tutorial", length: 40, cta: "C" })) };
  if (p.includes("different hooks for this reel")) return { hooks: hooks(8) };
  if (p.includes("alternative wordings")) return { options: ["Eins", "Zwei", "Drei"] };
  if ((m = p.match(/overlays: exactly (\d+)/))) return { overlays: Array(+m[1]).fill("Neu") };
  if ((m = p.match(/shots: exactly (\d+)/))) return { shots: Array(+m[1]).fill({ film: "Neues Motiv", camera: "", movement: "", material: "" }) };
  return caption;
}
