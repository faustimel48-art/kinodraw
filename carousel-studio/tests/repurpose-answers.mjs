/** What Claude would answer to a Content Repurposing request, built from the fields the request describes. */
let n = 0;
export function repurposeAnswer(p) {
  const v = ++n;
  if (p.includes("Read this source and say what it is about")) return { topic: "Preise auf der Website", message: "KI Kernaussage", points: ["Punkt eins", "Punkt zwei"], limits: "Keine Zahlen nennen.", pillar: "expertise" };
  const part = p.split("Return the fields of that part:\n")[1];
  if (part) return Object.fromEntries([...part.matchAll(/^- (\w+): /gm)].map((m) => [m[1], `Neu ${m[1]} ${v}`]));
  const spec = p.split(/\nFields:\n|Return all fields:\n/)[1], out = {};
  for (const block of spec.split(/^- /m).filter(Boolean)) {
    const key = block.match(/^\w+/)[0], count = +(block.match(/^\w+: a list of (\d+)/)?.[1] ?? 0);
    const one = (i) => Object.fromEntries([...block.matchAll(/^ {4}(\w+): /gm)].map((m) => [m[1], key === "hashtags" ? "pmu #lash" : `KI ${key} ${m[1]} ${i} v${v}`]));
    out[key] = count ? Array.from({ length: count }, (_, i) => one(i + 1)) : one(0);
  }
  return out;
}
