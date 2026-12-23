import { outline } from "./options";
import type { Brief, Extras, Lang, SlideCopy, SlideKind } from "./types";

/** Hand-written sample text for running without an API key. It does not react to the topic beyond naming it. */
type C = [headline: string, body: string];
interface Bank { hook: C[]; problem: C[]; context: C[]; value: C[]; cta: C[]; ctaText: Record<string, C>; extras: (topic: string, cta: string) => Extras }

const BANK: Record<Lang, Bank> = {
  de: {
    hook: [
      ["Deine Arbeit ist top. Dein Profil verrät’s nur keinem.", "Fünf Minuten, dann siehst du, was deine Kundinnen sehen."],
      ["Schöne Brows. Und wo bucht man die jetzt?", "Genau da springen sie dir ab."],
      ["Dein Feed ist hübsch. Buchen tut trotzdem keine.", "Swipe, bevor du wieder nur ein Vorher-Nachher postest."],
    ],
    problem: [
      ["Sie will buchen. Und findet nichts.", "Kein Preis, kein Ort, kein Link. Also schreibt sie dem Studio, bei dem alles dasteht."],
      ["Zwischen zwei Terminen beantwortest du immer dieselbe Frage.", "„Was kostet das?“ Und nach deiner Antwort: Funkstille."],
    ],
    context: [
      ["Von außen sieht man deine Qualität nicht.", "Neue Kundinnen kennen deine Hände nicht. Sie beurteilen, was sie sehen: Bio, Bilder, Website."],
      ["Wer unsicher ist, fragt nicht nach.", "Gerade bei PMU geht’s ums Gesicht. Jede offene Frage ist ein Grund, das Fenster zu schließen."],
    ],
    value: [
      ["Schreib in deine Bio, was du machst. Und wo.", "„PMU & Brows in Köln, Termine online“ schlägt jeden Spruch über Schönheit."],
      ["Ein Link. Ein Ziel.", "Dein Bio-Link führt direkt zur Buchung. Alles andere ist ein Umweg, auf dem du Leute verlierst."],
      ["Nenn wenigstens einen Ab-Preis.", "„Powder Brows ab … €“ filtert Anfragen vor. Du tippst weniger, und die Richtigen melden sich."],
      ["Fotografier immer am selben Platz.", "Gleiches Licht, gleicher Hintergrund, gleicher Abstand. Schon wirkt dein Feed wie ein Studio."],
      ["Zeig dein Gesicht, bevor du ihres anfasst.", "Ein ehrliches Foto von dir auf der Startseite. Man legt sich nicht gern bei Unbekannt auf die Liege."],
      ["Beantworte die peinlichen Fragen zuerst.", "Tut das weh? Was, wenn’s mir nicht gefällt? Schreib’s auf die Website, dann muss keine fragen."],
      ["Öffne deine Website auf dem Handy. Jetzt.", "Findest du mit einem Daumen in zehn Sekunden den Buchungsbutton? Wenn nicht: Da ist deine Baustelle."],
      ["Pinn drei Beiträge an.", "Wer du bist, was du kannst, wie man bucht. Mehr braucht eine neue Besucherin erst mal nicht."],
      ["Frag nach der Behandlung nach einer Bewertung.", "Am besten direkt mit Link per WhatsApp, solange sie noch in den Spiegel strahlt."],
    ],
    cta: [["Such dir einen Punkt aus. Mach ihn heute.", ""]],
    ctaText: {
      "Follow for more": ["Mehr davon? Folg mir.", "Hier gibt’s Klartext zu Website und Social Media für Beauty-Studios."],
      "Save this post": ["Speichern. Sonst ist’s weg.", "Und beim nächsten Leerlauf zwischen zwei Terminen Punkt eins abhaken."],
      "Share this post": ["Du kennst eine, die das braucht?", "Schick’s ihr. Sie wird kurz beleidigt sein und dann dankbar."],
      "Send me a DM": ["Schreib mir „Check“.", "Dann reden wir darüber, was dein Profil gerade Anfragen kostet."],
      "Visit my website": ["Lust auf eine Website, die mitarbeitet?", "Der Link ist in meiner Bio."],
    },
    extras: (topic, cta) => ({
      title: topic.slice(0, 70),
      caption: `Dein Studio ist besser, als dein Profil aussieht.\n\nThema heute: ${topic}\n\nDu musst nicht alles auf einmal umbauen. Nimm dir den Punkt, bei dem du beim Lesen kurz geschluckt hast, und erledige ihn vor dem nächsten Termin.\n\n${cta}`,
      altCaption: `Ehrliche Frage: Würdest du bei dir buchen, wenn du nur dein Profil kennst?\n\n${cta}`,
      cta,
      hashtags: "#beautystudio #pmuartist #kosmetikstudio #browartist #lashstudio #webdesignfürbeauty #beautybusiness #permanentmakeup #studiomarketing",
      keywords: "Website für Kosmetikstudio, Instagram für PMU Artists, mehr Kundinnen im Beautystudio, Online-Terminbuchung Kosmetik, Marketing Beautystudio, Bio für Beauty-Profil",
      firstComment: "Welche Frage bekommst du per DM am häufigsten gestellt?",
    }),
  },
  en: {
    hook: [
      ["Your work is stunning. Your profile keeps it a secret.", "Take five minutes and see what clients see."],
      ["Gorgeous brows. So where do I book?", "This is the exact spot where they leave."],
      ["Pretty feed. Empty calendar.", "Swipe before you post another before-and-after."],
    ],
    problem: [
      ["She wants to book. She can’t find how.", "No price, no location, no link. So she messages the studio that has all three."],
      ["You answer the same question between every client.", "“How much is it?” You reply. Then silence."],
    ],
    context: [
      ["Nobody can see your skill from the outside.", "New clients don’t know your hands yet. They judge what they see: bio, photos, website."],
      ["People who feel unsure don’t ask.", "With PMU, it’s their face. Every open question is a reason to close the tab."],
    ],
    value: [
      ["Say what you do in your bio. And where.", "“PMU & brows in Leeds, book online” beats any quote about beauty."],
      ["One link. One destination.", "Send your bio link straight to booking. Anything else is a detour where you lose people."],
      ["Publish at least a starting price.", "“Powder brows from …” filters enquiries for you. Less typing, better matches."],
      ["Shoot every photo in the same spot.", "Same light, same background, same distance. Suddenly your feed looks like a studio."],
      ["Show your face before you touch theirs.", "Put an honest photo of yourself on your homepage. Nobody likes lying down for a stranger."],
      ["Answer the awkward questions first.", "Does it hurt? What if I hate it? Put it on your website so nobody has to ask."],
      ["Open your website on your phone. Now.", "Can you find the booking button in ten seconds with one thumb? If not, start there."],
      ["Pin three posts.", "Who you are, what you do, how to book. That’s all a new visitor needs at first."],
      ["Ask for a review right after the treatment.", "Send the link by WhatsApp while she’s still smiling at the mirror."],
    ],
    cta: [["Pick one point. Do it today.", ""]],
    ctaText: {
      "Follow for more": ["Want more of this? Follow along.", "Straight talk on websites and social media for beauty studios."],
      "Save this post": ["Save it or lose it.", "Then tick off point one in your next gap between clients."],
      "Share this post": ["Know someone who needs this?", "Send it to her. She’ll be offended for a minute, then grateful."],
      "Send me a DM": ["Message me “Check”.", "We’ll talk about what your profile is costing you in enquiries."],
      "Visit my website": ["Want a website that pulls its weight?", "The link is in my bio."],
    },
    extras: (topic, cta) => ({
      title: topic.slice(0, 70),
      caption: `Your studio is better than your profile makes it look.\n\nToday’s topic: ${topic}\n\nYou don’t have to rebuild everything at once. Take the point that made you wince and fix it before your next client.\n\n${cta}`,
      altCaption: `Honest question: would you book yourself if you only knew your profile?\n\n${cta}`,
      cta,
      hashtags: "#beautystudio #pmuartist #browartist #lashartist #beautybusiness #webdesignforbeauty #permanentmakeup #salonmarketing",
      keywords: "website for beauty studio, instagram for PMU artists, get more beauty clients, online booking for salons, beauty studio marketing, beauty bio ideas",
      firstComment: "Which question lands in your DMs most often?",
    }),
  },
};

const obj = (kind: SlideKind, [headline, body]: C): SlideCopy => ({ kind, headline, body });
const ctaCopy = (b: Brief): C => (b.cta === "Custom CTA" && b.customCta ? [b.customCta, ""] : (BANK[b.language].ctaText[b.cta] ?? BANK[b.language].cta[0]));

export function demoGenerate(b: Brief): { slides: SlideCopy[]; extras: Extras } {
  const bank = BANK[b.language], cta = ctaCopy(b);
  let v = 0;
  const slides = outline(b.slides).map((k) => obj(k, k === "value" ? bank.value[v++] : k === "cta" ? cta : bank[k][0]));
  return { slides, extras: bank.extras(b.topic, cta.filter(Boolean).join(" ")) };
}

export function demoRegenerate(b: Brief, slides: SlideCopy[], index: number, instruction: string): { headline: string; body: string } {
  const cur = slides[index], bank = BANK[b.language];
  if (/short/i.test(instruction) && cur.body) {
    const first = cur.body.match(/^[^]+?[.!?:“](?=\s|$)/)?.[0];
    return { headline: cur.headline, body: first && first.length < cur.body.length ? first : "" };
  }
  const pool: C[] = /cta/i.test(instruction) ? Object.values(bank.ctaText) : /hook/i.test(instruction) ? bank.hook
    : cur.kind === "cta" ? Object.values(bank.ctaText) : bank[cur.kind];
  const used = new Set(slides.map((s) => s.headline));
  const start = pool.findIndex(([h]) => h === cur.headline);
  const order = [...pool.slice(start + 1), ...pool.slice(0, start + 1)];
  const [headline, body] = order.find(([h]) => !used.has(h)) ?? order[0];
  return { headline, body };
}
