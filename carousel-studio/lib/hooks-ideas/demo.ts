import type { Lang } from "../types";
import { ANGLES } from "./options";

/** Hand-written samples for running without an AI. They don't follow the topic, and every card says so. */
type Row = [title: string, description: string, topic: string, audience: string, pillar: string, format: string, goal: string, hook: string, cta: string];
const IDEAS: Record<Lang, Row[]> = {
  de: [
    ["So liest eine neue Kundin deine Startseite", "Sie landet zwischen Tür und Angel auf deiner Seite und will drei Dinge wissen: Was, wo, wie buche ich. Danach weißt du, was ganz oben stehen muss.", "Startseite", "Beauty Studio Owners", "Website Design", "Carousel", "Education", "Drei Sekunden Startseite. Was weiß sie jetzt über dich?", "Öffne deine Seite und stopp die Zeit."],
    ["Wenn alle nur nach dem Preis fragen", "„Was kostet das?“ und dann Funkstille. Du siehst, wie eine Preisseite mit Ab-Preisen die Anfragen vorsortiert.", "Preisanfragen per DM", "PMU Artists", "Client Acquisition", "Reel", "Leads", "Noch eine „Was kostet das?“-DM und du wirfst dein Handy.", "Schreib mir „Preis“, wenn du deine Preisseite angehen willst."],
    ["Warum ich Beauty-Studios Websites baue", "Die eigene Geschichte, ohne Heldenreise: [der Moment, in dem dir das aufgefallen ist]. Danach weiß sie, wer da eigentlich hinter Bylunalistudio sitzt.", "Persönliche Geschichte", "Beauty Studio Owners", "Behind the Scenes", "Personal brand content", "Trust", "Ich wollte nur einen Termin buchen. [Was dann passiert ist.]", "Erzähl mir, wie du zu deinem Studio gekommen bist."],
    ["Der Bio-Link, der ins Nichts führt", "Linkbaum, sieben Buttons, keiner heißt „Termin buchen“. Sie lernt, den Link auf ein einziges Ziel zu kürzen.", "Bio-Link", "Lash & Brow Artists", "Social Media Strategy", "Carousel", "Education", "Dein Bio-Link hat sieben Türen. Keine führt zum Termin.", "Speichern und den Link heute aufräumen."],
    ["Eine Startseite entsteht", "Vom leeren Blatt bis zur fertigen Startseite für ein erfundenes Demo-Studio. Sie sieht, welche Entscheidung warum fällt.", "Website-Prozess", "Cosmetic Studios", "Behind the Scenes", "Reel", "Trust", "Ich bau ein Kosmetikstudio, das es gar nicht gibt.", "Folg mir für den nächsten Schritt."],
    ["Was ich auf Studio-Websites zuerst prüfe", "Der Blick einer Webdesignerin: Handyansicht, Buchungsbutton, Adresse, echte Fotos. Sie kann die Reihenfolge selbst durchgehen.", "Website-Check", "Beauty Studio Owners", "Website Design", "Educational post", "Authority", "Ich schau bei Studio-Websites nie zuerst aufs Design.", "Geh die vier Punkte bei dir durch."],
    ["„Instagram reicht mir“", "Reicht, bis jemand nach deiner Adresse, den Preisen oder der Pflege danach sucht. Sie versteht, was Profil und Website jeweils übernehmen.", "Instagram oder Website", "Nail Studios", "Website Design", "Carousel", "Engagement", "„Ich brauch keine Website, ich hab Instagram.“ Okay. Kurz reden?", "Was ist deine Meinung? Schreib’s drunter."],
    ["Gleiches Studio, zwei Profile", "Zwei Demo-Profile mit denselben Fotos: einmal ohne Ort und Buchung, einmal mit. Sie sieht, dass sie dafür keine neuen Bilder braucht.", "Instagram-Profil", "Lash & Brow Artists", "Branding", "Reel", "Reach", "Gleiche Wimpern. Gleiche Fotos. Bei welcher buchst du?", "Welches ist deins? Sei ehrlich."],
    ["Website-Check in der Mittagspause", "Sechs Fragen, die sie zwischen zwei Terminen am Handy beantwortet. Bei jedem Nein steht, was sie ändern kann.", "Website-Checkliste", "Cosmetic Studios", "Website Design", "Carousel", "Leads", "Würdest du auf deiner eigenen Website einen Termin finden?", "Bei mehr als zwei Nein: schreib mir „Check“."],
    ["Schönheitszitate gehören in den Papierkorb", "Der Spruch auf Beige sagt nichts über ihre Arbeit. Sie bekommt drei Beiträge, die denselben Platz im Feed besser nutzen.", "Zitate im Feed", "Beauty Studio Owners", "Social Media Strategy", "Static post", "Engagement", "Der Beautyspruch auf Beige hat noch nie einen Termin gebucht.", "Welcher Spruch hängt noch in deinem Feed?"],
  ],
  en: [
    ["How a new client reads your homepage", "She lands there between two errands and wants to know what, where and how to book. You’ll know what belongs at the very top.", "Homepage", "Beauty Studio Owners", "Website Design", "Carousel", "Education", "Three seconds on your homepage. What does she know now?", "Open your site and time it."],
    ["When every DM just says “how much?”", "“How much?” Then silence. See how a price page with starting prices sorts enquiries for you.", "Price DMs", "PMU Artists", "Client Acquisition", "Reel", "Leads", "One more “how much?” DM and your phone goes flying.", "Message me “price” if you want to fix your price page."],
    ["Why I build websites for beauty studios", "Your own story without the hero’s journey: [the moment you noticed it]. She’ll know who is behind Bylunalistudio.", "Personal story", "Beauty Studio Owners", "Behind the Scenes", "Personal brand content", "Trust", "I just wanted to book an appointment. [What happened next.]", "Tell me how your studio started."],
    ["The bio link that leads nowhere", "Seven buttons, and none of them says “book”. She learns to cut the link down to one destination.", "Bio link", "Lash & Brow Artists", "Social Media Strategy", "Carousel", "Education", "Your bio link has seven doors. None leads to a booking.", "Save this and tidy your link today."],
    ["A homepage takes shape", "From blank page to finished homepage for a made-up demo studio. She sees which decision is made and why.", "Website process", "Cosmetic Studios", "Behind the Scenes", "Reel", "Trust", "I’m building a skin studio that doesn’t exist.", "Follow along for the next step."],
    ["What I check first on a studio website", "A web designer’s eye: phone view, booking button, address, real photos. She can walk through the same order herself.", "Website check", "Beauty Studio Owners", "Website Design", "Educational post", "Authority", "On studio websites, I never look at the design first.", "Walk through the four points on yours."],
    ["“Instagram is enough for me”", "It is, until someone looks for your address, prices or aftercare. She sees which job the profile does and which the website.", "Instagram or website", "Nail Studios", "Website Design", "Carousel", "Engagement", "“I don’t need a website, I have Instagram.” Can we talk?", "What’s your take? Tell me below."],
    ["Same studio, two profiles", "Two demo profiles with the same photos: one without location and booking, one with. She sees that she needs no new pictures.", "Instagram profile", "Lash & Brow Artists", "Branding", "Reel", "Reach", "Same lashes. Same photos. Which one would you book?", "Which one is yours? Be honest."],
    ["Website check on your lunch break", "Six questions she can answer on her phone between two clients. Every no comes with what to change.", "Website checklist", "Cosmetic Studios", "Website Design", "Carousel", "Leads", "Could you find an appointment on your own website?", "More than two noes? Message me “check”."],
    ["Beauty quotes belong in the bin", "The quote on beige says nothing about her work. She gets three posts that use the same spot in the feed better.", "Quotes in the feed", "Beauty Studio Owners", "Social Media Strategy", "Static post", "Engagement", "A beauty quote on beige has never booked an appointment.", "Which quote is still in your feed?"],
  ],
};
const HOOKS: Record<Lang, Record<string, string[]>> = {
  de: {
    Curiosity: ["Auf deiner Startseite fehlt genau ein Wort.", "Ich hab nur deine Bio gelesen. Das weiß ich jetzt."],
    Problem: ["Zwölf DMs, elf Preisfragen, null Termine.", "Sie will buchen. Um 23 Uhr. Und du schläfst."],
    Educational: ["So wird aus deiner Bio ein Wegweiser zum Termin.", "Drei Fotos, die auf deine Startseite gehören."],
    Mistake: ["Dein Buchungslink versteckt sich. Und zwar vor Kundinnen.", "Du zeigst jedes Vorher-Nachher. Nur nie, wo dein Studio ist."],
    Myth: ["Du brauchst keine 10.000 Follower. Du brauchst eine Adresse in der Bio.", "„Preise schrecken ab.“ Keine Preise auch."],
    Storytelling: ["Sie hatte den Finger schon auf „Termin“. Dann lud die Seite.", "Montag, 9 Uhr, erste Kundin sagt ab. Per Story-Antwort."],
    Contrarian: ["Poste weniger. Und bau erst mal deine Startseite fertig.", "Dein Feed muss nicht schöner werden."],
    Question: ["Würdest du bei dir buchen, wenn du dich nicht kennst?", "Wann hast du deine Website zuletzt am Handy geöffnet?"],
    Authority: ["Das Erste, was ich auf Studio-Websites suche: den Daumenweg zum Termin.", "An deiner Preisseite seh ich, welche DMs du bekommst."],
    Emotional: ["Deine Arbeit ist so gut. Es tut weh, dass man’s online nicht sieht.", "Du hast dir ein Studio aufgebaut. Zeig’s halt auch."],
  },
  en: {
    Curiosity: ["Your homepage is missing exactly one word.", "I only read your bio. Here’s what I know."],
    Problem: ["Twelve DMs, eleven price questions, zero bookings.", "She wants to book. At 11 pm. You’re asleep."],
    Educational: ["Turn your bio into a signpost to your booking page.", "Three photos that belong on your homepage."],
    Mistake: ["Your booking link is hiding. From clients.", "You show every before-and-after. Just never where your studio is."],
    Myth: ["You don’t need 10,000 followers. You need an address in your bio.", "“Prices scare people off.” So do missing ones."],
    Storytelling: ["Her finger was on “book”. Then the page started loading.", "Monday, 9 am, first client cancels. By story reply."],
    Contrarian: ["Post less. Finish your homepage first.", "Your feed doesn’t need to get prettier."],
    Question: ["Would you book yourself if you’d never met you?", "When did you last open your website on your phone?"],
    Authority: ["First thing I look for on studio websites: the thumb’s way to a booking.", "Your price page tells me which DMs you get."],
    Emotional: ["Your work is this good. It hurts that nobody sees it online.", "You built a studio. So let people see it."],
  },
};
const idea = ([title, description, topic, audience, pillar, format, goal, hook, cta]: Row, i: number) =>
  ({ title, description, topic, audience: [audience], pillar, format, goal, hook, cta, angle: ANGLES[i].id });

export const demoAngles = (l: Lang) => IDEAS[l].map(idea);
/** Samples that match the wish come first. There are ten; more can't be had without an AI. */
export function demoIdeas(l: Lang, count: number, format: string, goal: string) {
  const score = (x: { format: string; goal: string }) => +(x.format === format) * 2 + +(x.goal === goal);
  return demoAngles(l).sort((a, b) => score(b) - score(a)).slice(0, count);
}
export function demoHooks(l: Lang, count: number, category: string) {
  const all = Object.entries(HOOKS[l]);
  const rows = category ? all.filter(([c]) => c === category) : all;
  return [0, 1].flatMap((n) => rows.map(([c, t]) => ({ text: t[n], category: c }))).slice(0, count);
}
