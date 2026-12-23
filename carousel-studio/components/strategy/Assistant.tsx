"use client";
import { CalendarPlus, Clapperboard, GalleryHorizontalEnd, Lightbulb, LoaderCircle, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useStatus } from "@/lib/hooks";
import { today } from "@/lib/strategy/dates";
import { briefUrl } from "@/lib/strategy/handoff";
import { askAssistant, currentStrategy, newEntry, newIdea, save, useChat, usePlanner, type ChatMessage } from "@/lib/strategy/store";
import { attempt, FormatTag, PillarTag } from "./parts";
import { plannerUrl } from "./Planner";

const ASK = ["What should I post this week?", "Which content pillars am I neglecting?", "Give me five ideas for beauty studio owners.", "Suggest a content series.", "Improve this month’s content mix."];
/** These need a topic, so they only start the sentence. */
const START = [["Turn a topic into a carousel concept", "Turn this topic into a carousel concept: "], ["Turn a topic into a reel concept", "Turn this topic into a reel concept: "]];

export function Assistant() {
  const { messages, busy, error, draft } = useChat(), strategy = usePlanner(currentStrategy), status = useStatus();
  const input = useRef<HTMLTextAreaElement>(null), end = useRef<HTMLDivElement>(null);
  const setDraft = (d: string) => useChat.setState({ draft: d });
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [messages.length, busy]);
  const chips = (
    <div className="flex flex-wrap gap-2">
      {ASK.map((q) => <button key={q} className="chip text-left" disabled={busy} onClick={() => askAssistant(q)}>{q}</button>)}
      {START.map(([label, text]) => <button key={label} className="chip text-left" disabled={busy} onClick={() => { setDraft(text); input.current?.focus(); }}>{label}</button>)}
    </div>
  );
  return (
    <div className="max-w-[860px]">
      {!messages.length && !busy && <><h2 className="text-3xl mb-2">What do you need?</h2><p className="text-soft mb-6 max-w-[62ch]">I know your brand positioning, pillars, calendar and idea library{strategy ? `, and that “${strategy.title}” is your current strategy` : ""}.</p>{chips}</>}
      <ol className="grid gap-7" aria-live="polite">
        {messages.map((m) => m.role === "user" ? <li key={m.id} className="justify-self-end max-w-[85%] rounded-2xl bg-blush px-5 py-3 whitespace-pre-line">{m.text}</li> : (
          <li key={m.id}>
            <p className="whitespace-pre-line max-w-[70ch]">{m.text}</p>
            {m.posts.length > 0 && <ul className="grid md:grid-cols-2 gap-4 mt-4">{m.posts.map((p) => <Suggestion key={p.id} message={m} post={p} />)}</ul>}
          </li>
        ))}
        {busy && <li className="flex items-center gap-2 text-soft"><LoaderCircle size={17} className="animate-spin" />Looking at your calendar and thinking</li>}
      </ol>
      <div ref={end} />
      {error && <p role="alert" className="text-roseink font-semibold mt-5">{error}</p>}
      <form className="mt-7 flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); askAssistant(draft); }}>
        <textarea ref={input} className="field" rows={2} maxLength={2000} aria-label="Your question" placeholder="Ask about your content" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); askAssistant(draft); } }} />
        <button type="submit" className="btn btn-main !min-h-12" disabled={busy || !draft.trim()} aria-label="Send"><Send size={17} /></button>
      </form>
      {status?.mode === "demo" && <p className="hint mt-2">Demo mode: answers are samples until you connect the AI.</p>}
      {messages.length > 0 && <div className="mt-6 grid gap-4">{chips}<button className="btn justify-self-start" disabled={busy} onClick={() => useChat.setState({ messages: [], error: "" })}>New conversation</button></div>}
    </div>
  );
}

function Suggestion({ message, post: p }: { message: ChatMessage; post: ChatMessage["posts"][number] }) {
  const router = useRouter();
  const mark = (x: { ideaId?: string; entryId?: string }) => useChat.setState((c) => ({ messages: c.messages.map((m) => (m.id === message.id ? { ...m, posts: m.posts.map((q) => (q.id === p.id ? { ...q, ...x } : q)) } : m)) }));
  /** Saves the suggestion once; the studio then takes its briefing from there. */
  async function keep() {
    if (p.ideaId) return p.ideaId;
    const i = newIdea(p);
    if (!(await attempt(() => save("ideas", i)))) return null;
    mark({ ideaId: i.id });
    return i.id;
  }
  async function schedule() {
    const e = newEntry(today(), p);
    if (await attempt(() => save("entries", e), "Added to today. Pick the date you want.")) { mark({ entryId: e.id }); router.push(plannerUrl("calendar", { entry: e.id })); }
  }
  async function studio(to: "carousel" | "reel") {
    if (p.entryId) return router.push(briefUrl(to, { type: "entry", id: p.entryId }));
    const id = await keep();
    if (id) router.push(briefUrl(to, { type: "idea", id }));
  }
  return (
    <li className="rounded-2xl border border-line p-5 flex flex-col">
      <p className="hint flex flex-wrap gap-x-4 mb-1"><FormatTag format={p.format} /><PillarTag id={p.pillarId} /></p>
      <h3 className="font-semibold text-[17px]">{p.title}</h3>
      <p className="font-serif italic text-[18px] leading-snug my-1.5">{p.hook}</p>
      <p className="text-soft mb-4">{p.keyMessage}</p>
      <div className="flex flex-wrap gap-2 mt-auto">
        {p.entryId ? <Link className="btn" href={plannerUrl("calendar", { entry: p.entryId })}>In calendar</Link> : <button className="btn" onClick={schedule}><CalendarPlus size={16} />Calendar</button>}
        {p.ideaId ? <Link className="btn" href={plannerUrl("ideas", { idea: p.ideaId })}>In library</Link> : <button className="btn" onClick={keep}><Lightbulb size={16} />Save idea</button>}
        <button className="btn" onClick={() => studio("carousel")}><GalleryHorizontalEnd size={16} />Create Carousel</button>
        <button className="btn" onClick={() => studio("reel")}><Clapperboard size={16} />Create Reel</button>
      </div>
    </li>
  );
}
