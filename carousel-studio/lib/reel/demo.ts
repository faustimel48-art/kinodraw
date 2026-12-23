import { uid, type Extras, type Lang } from "../types";
import { plan } from "./options";
import { fitSeconds, plain } from "./text";
import type { Format, Hook, HookType, Part, ReelBrief, Scene } from "./types";
import type { IdeasInput } from "./prompt";
import type { NewIdea } from "./tasks";

/** Hand-written samples for running without the AI. They show what a result looks like and do not follow the topic. */
type Beat = [spoken: string, more: string, overlay: string];
type Shot = [film: string, camera: string, movement: string, material: string];
type Family = "camera" | "footage" | "screen" | "compare";
interface Bank {
  title: string;
  beats: { hook: Beat; intro: Beat; main: Beat[]; value: Beat; cta: Beat };
  shots: Record<Family, { hook: Shot; intro: Shot; main: Shot[]; value: Shot; cta: Shot }>;
  hooks: Record<HookType, [text: string, overlay: string][]>;
  ideas: NewIdea[];
  extras: Extras[];
  swaps: string[];
}
const FAMILY: Record<Format, Family> = { talking: "camera", story: "camera", voiceover: "footage", broll: "footage", tutorial: "screen", screen: "screen", beforeafter: "compare" };
const i = (title: string, hook: string, audience: string, problem: string, value: string, category: string, goal: string, format: Format, length: number, cta: string): NewIdea =>
  ({ title, hook, audience, problem, value, category, goal, format, length, cta });

const BANK: Record<Lang, Bank> = {
  de: {
    title: "Was sie auf deiner Startseite sucht",
    beats: {
      hook: ["Deine Arbeit ist *top*. | Deine Startseite verrät's nur *keinem*.", "", "Deine Arbeit ist *top*.\nDeine Startseite schweigt."],
      intro: ["Eine neue Kundin kennt deine Hände nicht. || Sie sieht nur deine *Website*.", "Und da steht oft: | Herzlich willkommen. || Tja.", "Sie sieht nur\ndeine *Website*"],
      main: [
        ["Schreib ganz oben hin, | *was* du machst und *wo*.", "Permanent Make-up in deiner Stadt. || Fertig. | Kein Rätsel, keine Poesie.", "*Was* und *wo*\nsteht ganz oben"],
        ["Zeig deine Preise. | Oder wenigstens ein *ab*.", "Wer keinen Preis findet, | fragt selten nach. || Sie geht einfach weiter.", "Preise zeigen,\nwenigstens ein *ab*"],
        ["Ein Button zum Buchen. | *Sofort* sichtbar, ohne Scrollen.", "Und zwar einer. || Nicht fünf verschiedene, | bei denen sie erst überlegen muss.", "*Ein* Button\nzum Buchen"],
        ["Zeig *eigene* Bilder. | Dein Raum, | deine Arbeit, | dein Gesicht.", "Stockfotos erkennt sie sofort. || Dich will sie sehen.", "Eigene Bilder\nstatt *Stockfotos*"],
        ["Beantworte die *Angst*-Fragen. | Tut's weh? | Wie lange hält's?", "Das fragt sie dich sonst per DM. || Abends um elf.", "Beantworte\nihre *Angst*-Fragen"],
        ["Und mach's am *Handy* auf. | Da schaut sie nämlich.", "Such den Button mit dem Daumen. || Findest du ihn nicht, | findet sie ihn auch nicht.", "Teste alles\nam *Handy*"],
      ],
      value: ["Deine Startseite hat *eine* Aufgabe: || Zweifel wegnehmen, | bevor sie gefragt werden.", "Alles, was das nicht tut, | darf weg.", "Eine Aufgabe:\n*Zweifel* wegnehmen"],
      cta: ["Speicher dir das | und schau heute *einmal* auf deine Seite.", "Wenn du dabei hängst, | schreib mir. || Ich schau mit drauf.", "*Speichern*\nund heute prüfen"],
    },
    shots: {
      camera: {
        hook: ["Du sitzt am Schreibtisch, Laptop halb zugeklappt, und schaust direkt in die Kamera", "Nahaufnahme, Augenhöhe", "Kamera steht, du lehnst dich leicht vor", "Stativ, Laptop"],
        intro: ["Du drehst den Laptop zur Kamera und zeigst auf den Bildschirm", "Halbnah, leicht seitlich", "Kamera steht", "Laptop"],
        main: [["Du sprichst im Stehen vor einer ruhigen Wand und zählst an der Hand mit", "Halbnah, Augenhöhe", "Kamera steht", ""], ["Gleicher Text, anderer Platz: Du sitzt am Fenster mit einem Kaffee", "Nah, leicht von oben", "Langsam näher heran", "Kaffeetasse"]],
        value: ["Du sitzt wieder am Schreibtisch, ruhiger Blick in die Kamera", "Nahaufnahme, Augenhöhe", "Kamera steht", ""],
        cta: ["Du nimmst dein Handy in die Hand und nickst zur Kamera", "Halbnah", "Kamera steht", "Handy"],
      },
      footage: {
        hook: ["Deine Hände klappen den Laptop auf, warmes Seitenlicht", "Von oben", "Kamera steht", "Laptop, Stativ"],
        intro: ["Über die Schulter: Du scrollst am Handy durch eine Website", "Über die Schulter, nah", "Leichter Schwenk nach unten", "Handy"],
        main: [["Detail: Deine Hand schreibt Stichpunkte in ein Notizbuch", "Von oben, sehr nah", "Kamera steht", "Notizbuch, Stift"], ["Du arbeitest am Laptop, im Vordergrund unscharf eine Vase", "Seitlich, halbnah", "Langsam von links nach rechts", "Laptop, Vase"]],
        value: ["Der fertige Entwurf auf dem Bildschirm, du lehnst dich zurück", "Von hinten, halbnah", "Langsam näher heran", "Laptop"],
        cta: ["Dein Handy liegt neben dem Laptop, deine Hand greift danach", "Von oben", "Kamera steht", "Handy, Laptop"],
      },
      screen: {
        hook: ["Aufnahme der Demo-Startseite am Handy, erster Bildschirm ohne Scrollen", "Bildschirmaufnahme, Hochformat", "Kurz stehen lassen, dann ein Ruck nach unten", "Demo-Website"],
        intro: ["Der Mauszeiger sucht auf der Seite und findet nichts", "Bildschirmaufnahme", "Zeiger kreist langsam", "Demo-Website"],
        main: [["Du tippst die neue Überschrift live in den Entwurf", "Bildschirmaufnahme, 150 % Zoom", "Zoom auf die Textzeile", "Entwurf im Design-Programm"], ["Du ziehst das Element an seinen neuen Platz", "Bildschirmaufnahme, ganzer Abschnitt", "Zoom folgt dem Zeiger", "Entwurf im Design-Programm"]],
        value: ["Die fertige Seite einmal ruhig von oben nach unten", "Bildschirmaufnahme, Handyansicht", "Langsames, gleichmäßiges Scrollen", "Fertiger Entwurf"],
        cta: ["Du im Bild neben dem Bildschirm mit der fertigen Seite", "Halbnah, seitlich", "Kamera steht", "Laptop"],
      },
      compare: {
        hook: ["Das Nachher füllt das Bild, nach einer Sekunde springt das Vorher rein", "Bildschirmaufnahme, Hochformat", "Harter Schnitt", "Beide Entwürfe"],
        intro: ["Nur das Vorher, ohne Kommentar im Bild", "Bildschirmaufnahme", "Langsam näher heran", "Entwurf Vorher"],
        main: [["Geteiltes Bild: oben Vorher, unten Nachher, die Stelle ist umrandet", "Gleicher Ausschnitt in beiden Hälften", "Kamera steht", "Beide Entwürfe"], ["Wischen vom Vorher ins Nachher an genau dieser Stelle", "Nah auf das Detail", "Übergang von links nach rechts", "Beide Entwürfe"]],
        value: ["Das Nachher in voller Länge", "Bildschirmaufnahme, Handyansicht", "Langsames Scrollen", "Entwurf Nachher"],
        cta: ["Du mit dem Laptop auf dem Schoß, das Nachher zur Kamera gedreht", "Halbnah", "Kamera steht", "Laptop"],
      },
    },
    hooks: {
      problem: [["Sie will buchen. Und findet nichts.", "Sie will buchen.\nUnd findet *nichts*."], ["Du antwortest auf „Was kostet das?“ und hörst nie wieder was.", "„Was kostet das?“\n*Funkstille.*"]],
      curiosity: [["Es gibt eine Stelle auf deiner Website, die sieht jede Kundin. Und du nie.", "Jede sieht sie.\n*Du nie.*"], ["Mach mal deine Website am Handy auf. Ich warte.", "Mach sie am\n*Handy* auf"]],
      educational: [["Drei Sätze gehören auf deine Startseite. Mehr nicht.", "*Drei Sätze*\nauf die Startseite"], ["So klingt eine Überschrift, bei der sie dableibt.", "So bleibt sie\n*da*"]],
      contrarian: [["Du brauchst nicht mehr Follower. Du brauchst eine Preisliste.", "Mehr Follower?\n*Preisliste.*"], ["Herzlich willkommen ist die schlechteste Überschrift, die du haben kannst.", "„Herzlich willkommen“\n*Weg damit.*"]],
      mistake: [["Dein Buchungsbutton ist versteckt. Und du hast's nicht gemerkt.", "Dein Button ist\n*versteckt*"], ["Du postest Ergebnisse, aber nie, wo man dich findet.", "Schöne Ergebnisse.\n*Und wo?*"]],
      question: [["Würdest du bei dir selbst buchen, wenn du dich nicht kennen würdest?", "Würdest du bei dir\nselbst *buchen*?"], ["Wann hast du zuletzt versucht, bei dir einen Termin zu machen?", "Schon mal *bei dir*\ngebucht?"]],
      story: [["Ich such ein PMU-Studio, klick auf die Website, und bin nach zwei Sekunden wieder weg.", "Zwei Sekunden.\n*Weg.*"], ["Neulich saß ich vor einer Seite und dachte: Wo ist hier der Mensch?", "Wo ist hier\nder *Mensch*?"]],
      authority: [["Ich bau Websites für Beauty-Studios. Das schau ich mir immer zuerst an.", "Das schau ich\n*zuerst* an"], ["Als Webdesignerin seh ich das sofort. Deine Kundin übrigens auch.", "Ich seh's *sofort*.\nSie auch."]],
    },
    ideas: [
      i("Der Satz ganz oben auf deiner Website", "Herzlich willkommen? Weg damit.", "PMU-Artists mit eigener Website", "Neue Besucherinnen verstehen nicht sofort, was angeboten wird und wo.", "Leistung und Ort in die erste Überschrift schreiben, die Begrüßung streichen.", "Website Tips", "Education", "screen", 30, "Schick mir deine Überschrift, ich sag dir ehrlich, was ich denk."),
      i("Preisliste: ja oder nein?", "Du versteckst deine Preise. Und wunderst dich, dass keine fragt.", "Kosmetikstudios, die nur auf Anfrage arbeiten", "Interessentinnen trauen sich nicht, nach dem Preis zu fragen, und gehen.", "Ein „ab“-Preis mit einem Satz dazu, was drin ist, reicht für den Anfang.", "Beauty Business Problems", "Lead Generation", "talking", 45, "Speicher dir den Beispielsatz für deine Preisliste."),
      i("Drei Highlights, die sie vor dem Buchen sucht", "Dein Highlight heißt „Love“. Und was soll sie da finden?", "Lash- und Brow-Artists mit viel Instagram", "Die Highlights sind hübsch, beantworten aber keine Frage.", "Highlights nach Fragen benennen: Preise, Ablauf, Anfahrt.", "Social Media Tips", "Education", "tutorial", 45, "Benenn heute eins um und schreib mir, welches."),
      i("Ein Startbild, zweimal gestaltet", "Gleicher Text. Rate, wo sie bucht.", "Nagelstudios mit selbst gebauter Website", "Die Seite wirkt unruhig, ohne dass klar ist, warum.", "Ein Bild, eine Überschrift, ein Button: drei Dinge, sonst nichts im ersten Bildschirm.", "Before & After Concepts", "Trust", "beforeafter", 30, "Kommentier mit A oder B, bevor du die Auflösung siehst."),
      i("So entsteht eine Startseite", "Bevor ich eine Farbe aussuch, stell ich eine einzige Frage.", "Beauty-Unternehmerinnen vor ihrer ersten Website", "Sie wissen nicht, womit sie bei einer Website anfangen sollen.", "Erst klären, was die Kundin auf der Seite tun soll, dann gestalten.", "Behind the Scenes", "Personal Branding", "broll", 15, "Was wär deine wichtigste Aktion? Schreib's in die Kommentare."),
      i("Deine Bio in einem Satz", "Deine Bio hat fünf Emojis und keine Adresse.", "Selbstständige, die gerade starten", "Im Profil fehlen Ort und Leistung.", "Ein Satz nach dem Muster: Leistung, Stadt, nächster Schritt.", "Common Mistakes", "Reach", "talking", 15, "Folg mir für die nächsten Ausreden, die ich dir wegnehm."),
      i("Warum ich genau für Beauty-Studios arbeite", "Ich hätt auch Websites für Steuerberater machen können.", "Studios, die eine Webdesignerin suchen", "Sie wissen nicht, wem sie ihre Website anvertrauen können.", "Woran du merkst, ob jemand deine Branche versteht: an den Fragen, die sie zuerst stellt.", "Personal Branding", "Personal Branding", "story", 60, "Schreib mir, wenn du über deine Seite reden magst."),
      i("Check: Ist deine Seite bereit für Neue?", "Vier Fragen. Bei einem Nein verlierst du Anfragen.", "Kosmetikstudios mit bestehender Website", "Die Website ist online, aber Anfragen kommen nur über Empfehlungen.", "Vier Ja-Nein-Fragen zu Leistung, Preis, Buchung und Handyansicht.", "Lead Generation", "Lead Generation", "voiceover", 45, "Schreib mir CHECK, dann geh ich deine Seite mit dir durch."),
    ],
    extras: [
      { title: "", caption: "Mach kurz den Test: Öffne deine Website am Handy und gib sie jemandem, der dich nicht kennt.\n\nFrag nur eins: „Was kann man hier machen und wie bucht man?“ Kommt die Antwort nicht in ein paar Sekunden, weißt du, wo du anfängst. Meistens reicht schon eine neue Überschrift.\n\nSpeicher dir das Reel und probier's heute Abend aus.", altCaption: "Dein Studio ist aufgeräumt. Deine Startseite auch? Fang mit dem ersten Satz an, der Rest kommt danach.", cta: "Speicher dir das Reel für deinen nächsten Website-Abend.", hashtags: "#pmustudio #permanentmakeupartist #kosmetikstudio #beautybusiness #websitefürkosmetikstudios #webdesignbeauty #lashstudio", keywords: "Website für Kosmetikstudio, Webdesign Beauty Studio, PMU Website, Startseite Kosmetikstudio, mehr Anfragen Kosmetikstudio, Online-Termin Kosmetik", firstComment: "Was steht bei dir gerade ganz oben auf der Startseite? Schreib's hier drunter." },
      { title: "", caption: "Eine Startseite muss nicht alles erzählen. Sie muss nur die Frage beantworten, mit der jemand kommt.\n\nSchreib dir mal die drei Fragen auf, die du am häufigsten per DM kriegst. Genau die gehören auf deine Seite, und zwar weit nach oben.\n\nWelche ist deine Nummer eins?", altCaption: "Deine DMs sind die beste Vorlage für deine Website. Da steht nämlich schon alles, was Kundinnen wissen wollen.", cta: "Schreib deine häufigste DM-Frage in die Kommentare.", hashtags: "#beautyunternehmerin #kosmetikerin #nagelstudio #browartist #websitetipps #onlinepräsenz #selbstständigbeauty", keywords: "Kosmetikstudio Marketing, Website Tipps Beauty, Nagelstudio Website, Kundinnen gewinnen Kosmetik, Texte für Website, Instagram Kosmetikstudio", firstComment: "Welche Frage kriegst du jede Woche per DM?" },
    ],
    swaps: ["Mal ehrlich: | ", "Kurz und knapp: | ", "Und jetzt pass auf. || "],
  },
  en: {
    title: "What she looks for on your homepage",
    beats: {
      hook: ["Your work is *brilliant*. | Your homepage is keeping it a *secret*.", "", "Your work: *brilliant*\nYour homepage: silent"],
      intro: ["A new client doesn't know your hands. || All she sees is your *website*.", "And it says: | a warm welcome. || Right.", "All she sees is\nyour *website*"],
      main: [
        ["Say *what* you do and *where*, | right at the top.", "Permanent make-up in your town. || Done. | No riddles, no poetry.", "*What* and *where*\ngo at the top"],
        ["Show your prices. | Or at least a *from*.", "If she can't find a price, | she rarely asks. || She just moves on.", "Show prices,\nat least a *from*"],
        ["One button to book. | Visible *right away*, no scrolling.", "Just one. || Not five | that make her stop and think.", "*One* button\nto book"],
        ["Use your *own* pictures. | Your room, | your work, | your face.", "She spots stock photos instantly. || She wants to see you.", "Your own pictures,\nno *stock photos*"],
        ["Answer the *scary* questions. | Does it hurt? | How long does it last?", "Otherwise she asks by DM. || At eleven at night.", "Answer the\n*scary* questions"],
        ["And open it on your *phone*. | That's where she looks.", "Find the button with your thumb. || If you can't, | she can't either.", "Test it all\non your *phone*"],
      ],
      value: ["Your homepage has *one* job: || remove doubts | before she has to ask.", "Whatever doesn't do that | can go.", "One job:\nremove *doubts*"],
      cta: ["Save this | and take *one* look at your page today.", "If you get stuck, | write to me. || I'll have a look with you.", "*Save* this\nand check today"],
    },
    shots: {
      camera: {
        hook: ["You at your desk, laptop half closed, looking straight into the camera", "Close-up, eye level", "Camera still, you lean in slightly", "Tripod, laptop"],
        intro: ["You turn the laptop to the camera and point at the screen", "Medium shot, slightly from the side", "Camera still", "Laptop"],
        main: [["You stand in front of a plain wall and count on your fingers", "Medium shot, eye level", "Camera still", ""], ["A different spot: you sit by the window with a coffee", "Close, slightly from above", "Slowly closer", "Coffee cup"]],
        value: ["Back at the desk, calm look into the camera", "Close-up, eye level", "Camera still", ""],
        cta: ["You pick up your phone and nod to the camera", "Medium shot", "Camera still", "Phone"],
      },
      footage: {
        hook: ["Your hands open the laptop in warm side light", "From above", "Camera still", "Laptop, tripod"],
        intro: ["Over the shoulder: you scroll through a website on your phone", "Over the shoulder, close", "Slight tilt down", "Phone"],
        main: [["Detail: your hand writes notes", "From above, very close", "Camera still", "Notebook, pen"], ["You work on the laptop, a vase out of focus in front", "From the side, medium", "Slowly left to right", "Laptop, vase"]],
        value: ["The finished design on the screen, you lean back", "From behind, medium", "Slowly closer", "Laptop"],
        cta: ["Your phone lies next to the laptop, your hand reaches for it", "From above", "Camera still", "Phone, laptop"],
      },
      screen: {
        hook: ["The demo homepage on a phone, first screen without scrolling", "Screen recording, vertical", "Hold for a moment, then a quick scroll", "Demo website"],
        intro: ["The cursor searches the page and finds nothing", "Screen recording", "Cursor circles slowly", "Demo website"],
        main: [["You type the new headline live into the design", "Screen recording, 150% zoom", "Zoom to the line of text", "Design file"], ["You drag the element to its new place", "Screen recording, whole section", "Zoom follows the cursor", "Design file"]],
        value: ["The finished page once from top to bottom", "Screen recording, phone view", "Slow, even scrolling", "Finished design"],
        cta: ["You next to the screen with the finished page", "Medium shot, from the side", "Camera still", "Laptop"],
      },
      compare: {
        hook: ["The after fills the picture, after a second the before jumps in", "Screen recording, vertical", "Hard cut", "Both designs"],
        intro: ["Only the before, no comment on screen", "Screen recording", "Slowly closer", "Before design"],
        main: [["Split picture: before on top, after below, the spot is outlined", "Same framing in both halves", "Camera still", "Both designs"], ["Wipe from before to after at exactly this spot", "Close on the detail", "Transition left to right", "Both designs"]],
        value: ["The after in full length", "Screen recording, phone view", "Slow scrolling", "After design"],
        cta: ["You with the laptop on your lap, the after turned to the camera", "Medium shot", "Camera still", "Laptop"],
      },
    },
    hooks: {
      problem: [["She wants to book. And finds nothing.", "She wants to book.\nAnd finds *nothing*."], ["You answer “How much is it?” and never hear back.", "“How much is it?”\n*Silence.*"]],
      curiosity: [["There's one spot on your website every client sees. And you never do.", "Every client sees it.\n*You don't.*"], ["Open your website on your phone. I'll wait.", "Open it on\nyour *phone*"]],
      educational: [["Your homepage needs three sentences. That's it.", "*Three sentences*\nfor your homepage"], ["This is what a headline sounds like when she stays.", "A headline that\nmakes her *stay*"]],
      contrarian: [["You don't need more followers. You need a price list.", "More followers?\n*A price list.*"], ["“Welcome” is the worst headline you can have.", "“Welcome”\n*Delete it.*"]],
      mistake: [["Your booking button is hiding. And you haven't noticed.", "Your button is\n*hiding*"], ["You post results, but never where to find you.", "Lovely results.\n*And where?*"]],
      question: [["Would you book with you if you didn't know you?", "Would you book\nwith *you*?"], ["When did you last try to book your own appointment?", "Ever booked\nwith *yourself*?"]],
      story: [["I look for a PMU studio, click on the website, and I'm gone in two seconds.", "Two seconds.\n*Gone.*"], ["The other day I looked at a page and thought: where's the human?", "Where's the\n*human*?"]],
      authority: [["I build websites for beauty studios. This is what I check first.", "What I check\n*first*"], ["As a web designer I see this at once. So does your client.", "I see it *at once*.\nSo does she."]],
    },
    ideas: [
      i("The first line on your website", "A warm welcome? Delete it.", "PMU artists with their own website", "New visitors don't see at once what is offered and where.", "Put service and town into the first headline and drop the greeting.", "Website Tips", "Education", "screen", 30, "Send me your headline and I'll be honest."),
      i("Price list: yes or no?", "You hide your prices. And wonder why nobody asks.", "Cosmetic studios that work on request only", "Interested clients don't dare to ask for the price and leave.", "A “from” price with one sentence on what it includes is enough to start.", "Beauty Business Problems", "Lead Generation", "talking", 45, "Save the sample sentence for your price list."),
      i("Three highlights she looks for before booking", "Your highlight is called “Love”. What is she supposed to find there?", "Lash and brow artists who are busy on Instagram", "The highlights look pretty but answer no question.", "Name highlights after questions: prices, process, how to find you.", "Social Media Tips", "Education", "tutorial", 45, "Rename one today and tell me which."),
      i("One first screen, designed twice", "Same text. Guess where she books.", "Nail studios with a self-made website", "The page feels restless and it isn't clear why.", "One picture, one headline, one button, and nothing else on the first screen.", "Before & After Concepts", "Trust", "beforeafter", 30, "Comment A or B before you see the answer."),
      i("How a homepage comes to life", "Before I pick a colour, I ask one single question.", "Beauty entrepreneurs before their first website", "They don't know where to start with a website.", "First decide what the client should do on the page, then design.", "Behind the Scenes", "Personal Branding", "broll", 15, "What would be your most important action? Tell me below."),
      i("Your bio in one sentence", "Your bio has five emojis and no address.", "Self-employed women who are just starting", "Town and service are missing from the profile.", "One sentence with the pattern: service, town, next step.", "Common Mistakes", "Reach", "talking", 15, "Follow me for the next excuse I take away from you."),
      i("Why I work for beauty studios", "I could have built websites for accountants.", "Studios looking for a web designer", "They don't know who to trust with their website.", "How to tell whether someone understands your industry: by the questions they ask first.", "Personal Branding", "Personal Branding", "story", 60, "Write to me if you want to talk about your page."),
      i("Check: is your page ready for new clients?", "Four questions. One no costs you enquiries.", "Cosmetic studios with an existing website", "The website is online, but enquiries only come from referrals.", "Four yes-or-no questions on service, price, booking and phone view.", "Lead Generation", "Lead Generation", "voiceover", 45, "Send me CHECK and I'll go through your page with you."),
    ],
    extras: [
      { title: "", caption: "A quick test: open your website on your phone and hand it to someone who doesn't know you.\n\nAsk only this: “What can you do here and how do you book?” If the answer takes more than a few seconds, you know where to start. Often a new headline is enough.\n\nSave this reel and try it tonight.", altCaption: "Your studio is tidy. Is your homepage? Start with the first sentence, the rest comes after.", cta: "Save this reel for your next website evening.", hashtags: "#pmuartist #permanentmakeupartist #beautystudio #beautybusiness #webdesignforbeauty #lashstudio #browartist", keywords: "website for beauty studio, beauty web design, PMU website, salon homepage, more enquiries beauty studio, online booking salon", firstComment: "What is at the very top of your homepage right now? Tell me below." },
      { title: "", caption: "A homepage doesn't have to tell everything. It has to answer the question someone arrives with.\n\nWrite down the three questions you get most often by DM. Those belong on your page, close to the top.\n\nWhich one is your number one?", altCaption: "Your DMs are the best draft for your website. Everything clients want to know is already in there.", cta: "Write your most common DM question in the comments.", hashtags: "#beautyentrepreneur #esthetician #nailstudio #browartist #websitetips #salonowner #beautymarketing", keywords: "salon marketing, website tips beauty, nail studio website, get clients beauty, website copy salon, Instagram for salons", firstComment: "Which question do you get by DM every week?" },
    ],
    swaps: ["Honestly: | ", "In short: | ", "Now listen. || "],
  },
};

const beatsFor = (lang: Lang, length: number) => {
  const b = BANK[lang].beats;
  let m = 0;
  return plan(length).map((part): [Part, Beat] => [part, part === "main" ? b.main[m++ % b.main.length] : b[part]]);
};
function shotsFor(lang: Lang, format: Format, parts: Part[], turn = 0): Pick<Scene, "film" | "camera" | "movement" | "material">[] {
  const s = BANK[lang].shots[FAMILY[format]];
  let m = turn;
  return parts.map((p) => {
    const [film, camera, movement, material] = p === "main" ? s.main[m++ % s.main.length] : turn ? s[({ hook: "value", intro: "cta", value: "hook", cta: "intro" } as const)[p]] : s[p];
    return { film, camera, movement, material };
  });
}

/** Scenes with pictures planned and the text left empty, for writing a reel by hand. */
export function emptyScenes(b: Pick<ReelBrief, "language" | "format" | "length">): Scene[] {
  const parts = plan(b.length), shots = shotsFor(b.language, b.format, parts);
  const each = b.length / parts.length;
  return parts.map((part, n) => ({ id: uid(), part, seconds: Math.max(1, Math.round((n + 1) * each) - Math.round(n * each)), ...shots[n], spoken: "", overlay: "" }));
}
export function demoReel(b: ReelBrief) {
  const bank = BANK[b.language], beats = beatsFor(b.language, b.length), shots = shotsFor(b.language, b.format, beats.map(([p]) => p));
  const scenes = beats.map(([part, [spoken, more, overlay]], n): Scene => ({
    id: uid(), part, seconds: 1, ...shots[n], overlay, spoken: b.format === "broll" ? "" : b.length >= 60 && more ? `${spoken} || ${more}` : spoken,
  }));
  return { title: bank.title, scenes: fitSeconds(scenes, b.length), hooks: demoHooks(b.language, [], []).hooks, extras: { ...bank.extras[0], title: bank.title } };
}
export function demoHooks(lang: Lang, types: HookType[], avoid: string[]): { hooks: Hook[] } {
  const all = (Object.entries(BANK[lang].hooks) as [HookType, [string, string][]][]).flatMap(([type, hs]) => hs.map(([text, overlay], n) => ({ type, text, overlay, n })));
  // Unused ones of the wanted types first, then other types, so there are always at least five.
  const rank = (h: (typeof all)[number]) => (types.length && !types.includes(h.type) ? 4 : 0) + (avoid.includes(h.text) ? 2 : 0) + h.n;
  const sorted = [...all].sort((a, b) => rank(a) - rank(b));
  return { hooks: sorted.slice(0, types.length && types.length < 4 ? 5 : 8).map(({ type, text, overlay }) => ({ type, text, overlay })) };
}
export function demoIdeas(x: IdeasInput): { ideas: NewIdea[] } {
  const rank = (d: NewIdea) => (x.categories.includes(d.category) ? 0 : 2) + (x.avoid.includes(d.title) ? 1 : 0);
  return { ideas: [...BANK[x.language].ideas].sort((a, b) => rank(a) - rank(b)).slice(0, x.count) };
}
export function demoRewrite(lang: Lang, s: Scene): { options: string[] } {
  const bank = BANK[lang], pool = s.part === "main" ? bank.beats.main : [bank.beats[s.part]];
  const base = s.spoken.trim() || pool[0][0];
  const others = pool.map((b) => b[0]).filter((t) => plain(t) !== plain(base));
  return { options: [...bank.swaps.map((x) => x + base), ...others].slice(0, 3) };
}
export function demoOverlays(lang: Lang, scenes: Scene[]): { overlays: string[] } {
  const b = BANK[lang].beats;
  let m = 0;
  return { overlays: scenes.map((s) => (s.part === "main" ? b.main[(m++ + 2) % b.main.length][2] : b[s.part][2])) };
}
export const demoShots = (b: ReelBrief, scenes: Scene[]) => ({ shots: shotsFor(b.language, b.format, scenes.map((s) => s.part), 1) });
export const demoCaption = (lang: Lang, current: string) => ({ extras: BANK[lang].extras.find((e) => e.caption !== current)! });
