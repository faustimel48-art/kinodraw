export const FONTS: { name: string; weights: number[]; italic: boolean }[] = [
  { name: "Instrument Sans", weights: [400, 600, 700], italic: false },
  { name: "Manrope", weights: [400, 600, 800], italic: false },
  { name: "Jost", weights: [400, 600], italic: false },
  { name: "Archivo", weights: [400, 700, 900], italic: false },
  { name: "Bricolage Grotesque", weights: [400, 700, 800], italic: false },
  { name: "Instrument Serif", weights: [400], italic: true },
  { name: "Newsreader", weights: [400, 600], italic: true },
  { name: "Playfair Display", weights: [400, 700], italic: true },
  { name: "Cormorant Garamond", weights: [400, 600], italic: true },
  { name: "Bodoni Moda", weights: [400, 700], italic: true },
];

export const FONT_PAIRS: { id: string; label: string; head?: string; headWeight?: number; body?: string }[] = [
  { id: "template", label: "Template’s own fonts" },
  { id: "newsreader", label: "Newsreader + Instrument Sans", head: "Newsreader", headWeight: 600, body: "Instrument Sans" },
  { id: "bodoni", label: "Bodoni Moda + Jost", head: "Bodoni Moda", headWeight: 700, body: "Jost" },
  { id: "instrument", label: "Instrument Serif + Instrument Sans", head: "Instrument Serif", headWeight: 400, body: "Instrument Sans" },
  { id: "bricolage", label: "Bricolage Grotesque + Manrope", head: "Bricolage Grotesque", headWeight: 800, body: "Manrope" },
  { id: "playfair", label: "Playfair Display + Manrope", head: "Playfair Display", headWeight: 700, body: "Manrope" },
];

export function nearestWeight(font: string, weight: number) {
  const ws = FONTS.find((f) => f.name === font)?.weights ?? [400];
  return ws.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));
}

let ready: Promise<void> | null = null;
/** Canvas text needs every face loaded before it is measured or drawn. A face that fails falls back to a system font. */
export function fontsReady(): Promise<void> {
  ready ??= Promise.allSettled(
    FONTS.flatMap((f) =>
      f.weights.flatMap((w) =>
        (f.italic ? ["", "italic "] : [""]).map((i) => document.fonts.load(`${i}${w} 40px "${f.name}"`, "Aäß„“–")),
      ),
    ),
  ).then(() => undefined);
  return ready;
}
