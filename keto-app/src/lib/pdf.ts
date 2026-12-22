import type { AppState, Recipe } from '../types';
import { addDays, numDate } from './format';
import { CATEGORIES, CATEGORY_LABEL, shoppingList } from './shopping';

/** Standard-PDF-Schriften kennen nur WinAnsi-Zeichen; exotische Zeichen aus freien Einträgen werden ersetzt. */
const safe = (s: string) => s.replace(/[–—]/g, '-').replace(/[„“”]/g, '"').replace(/[^\x20-\x7e\xa0-\xff€]/g, '?');

export async function shoppingPdf(s: AppState, monday: string, byId: Map<string, Recipe>): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { lines, seasoning } = shoppingList(s, monday, byId);
  let y = 22;
  const page = (need: number) => { if (y + need > 282) { doc.addPage(); y = 20; } };
  doc.setTextColor(36, 82, 59).setFont('helvetica', 'bold').setFontSize(20).text('Einkaufsliste', 18, y);
  y += 7;
  doc.setTextColor(95).setFont('helvetica', 'normal').setFontSize(11).text(`Woche ${numDate(monday)} - ${numDate(addDays(monday, 6))}`, 18, y);
  y += 10;
  for (const c of CATEGORIES) {
    const rows = lines.filter((l) => l.cat === c && !l.pantry);
    if (!rows.length) continue;
    page(18);
    doc.setTextColor(36, 82, 59).setFont('helvetica', 'bold').setFontSize(12).text(CATEGORY_LABEL[c], 18, y);
    doc.setDrawColor(200, 214, 194).line(18, y + 2, 192, y + 2);
    y += 8.5;
    for (const l of rows) {
      const name: string[] = doc.setFont('helvetica', 'normal').setFontSize(11).splitTextToSize(safe(l.name), 95);
      page(6.5 * name.length);
      doc.setDrawColor(120).rect(18.5, y - 3.5, 4, 4);
      if (l.checked) { doc.line(19.2, y - 1.6, 20.3, y - 0.4); doc.line(20.3, y - 0.4, 22, y - 2.9); }
      doc.setTextColor(l.checked ? 150 : 35).text(name, 26, y).text(safe(l.extra ?? l.amount), 192, y, { align: 'right' });
      y += 6.5 * name.length;
    }
    y += 4;
  }
  const have = lines.filter((l) => l.pantry).map((l) => l.name);
  for (const [t, list] of [['Schon zu Hause', have], ['Gewürze (nach Geschmack)', seasoning]] as const) {
    if (!list.length) continue;
    const txt: string[] = doc.setFontSize(10).splitTextToSize(safe(list.join(', ')), 174);
    page(10 + txt.length * 5);
    doc.setTextColor(36, 82, 59).setFont('helvetica', 'bold').text(t, 18, y);
    doc.setTextColor(80).setFont('helvetica', 'normal').text(txt, 18, y + 5.5);
    y += 11 + txt.length * 5;
  }
  return doc.output('blob');
}

/** Speichert eine Datei: im Claude-Artefakt über die Download-Funktion, sonst über den Browser. */
export async function saveFile(filename: string, blob: Blob): Promise<void> {
  if (window.claude?.use) {
    const dl = (await window.claude.use('downloads')) as { save(o: { filename: string; data: Blob }): Promise<unknown> } | null;
    if (!dl) throw new Error('Downloads sind in dieser Ansicht nicht verfügbar.');
    await dl.save({ filename, data: blob });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
