/** Reads .txt, .md and .docx in the browser. Nothing is uploaded anywhere. */
export const ACCEPT = ".txt,.md,.markdown,.docx,text/plain,text/markdown";

export async function readDocument(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (file.size > 15_000_000) throw new Error("This file is too large. Use one under 15 MB.");
  let text: string;
  if (ext === "docx") text = await docx(file);
  else if (["txt", "md", "markdown"].includes(ext ?? "")) text = decode(await file.arrayBuffer());
  else throw new Error("This file type isn’t supported. Use TXT, Markdown or Word (.docx), or paste the text.");
  text = text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) throw new Error("There is no text in this document.");
  return text;
}
/** Older Windows files aren't UTF-8. */
function decode(b: ArrayBuffer) {
  const head = new Uint8Array(b.slice(0, 2));
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}
async function docx(file: File) {
  const bad = new Error("This Word file can’t be read. Save it again as .docx, or paste the text.");
  const JSZip = (await import("jszip")).default;
  const xml = await JSZip.loadAsync(file).then((z) => z.file("word/document.xml")?.async("string")).catch(() => { throw bad; });
  if (!xml) throw bad;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const run = (n: Element): string => [...n.children].map((c) => (c.localName === "t" ? c.textContent : c.localName === "tab" ? "\t" : c.localName === "br" ? "\n" : ["del", "pPr", "rPr", "p"].includes(c.localName) ? "" : run(c))).join("");
  return [...doc.getElementsByTagNameNS(W, "p")].map(run).join("\n");
}
