"use client";
import { LoaderCircle, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Confirm, toast } from "@/components/ui";
import { errorText, useStatus } from "@/lib/hooks";
import { ITEM_PROMPTS, PROMPTS } from "@/lib/hooks-ideas/options";
import { getChat, getItem, runTask, saveChat, useLibrary } from "@/lib/hooks-ideas/store";
import type { Item, Message } from "@/lib/hooks-ideas/types";
import { Frame, Loading, LoadError, Progress } from "./Frame";
import { ItemList } from "./ItemCard";

/** What the assistant sees of an earlier answer, cards included. */
const transcript = (m: Message) => [m.text, ...(m.items ?? []).map((i) => `- ${i.kind === "hook" ? i.hook : `${i.title} | ${i.hook}`}`)].join("\n").slice(0, 12000);

export function Assistant() {
  const wanted = useSearchParams().get("item");
  const status = useStatus(), off = status?.mode === "demo";
  const { data: lib, error: libError, reload } = useLibrary();
  const [about, setAbout] = useState<Item | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [clear, setClear] = useState(false);
  const last = useRef<HTMLDivElement>(null);
  useEffect(() => {
    (async () => {
      const c = await getChat().catch(() => undefined), id = wanted ?? c?.about;
      setAbout((id && await getItem(id).catch(() => undefined)) || null);
      setMessages(c?.messages ?? []);
    })();
  }, [wanted]);

  async function send(q: string) {
    const t = q.trim();
    if (!t || busy || !messages) return;
    const next: Message[] = [...messages, { role: "user", text: t }];
    setMessages(next); setText(""); setBusy(true); setError("");
    setTimeout(() => last.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const a = about && { title: about.title, description: about.description, topic: about.topic, hook: about.hook, cta: about.cta, audience: about.audience, pillar: about.pillar, format: about.format, goal: about.goal };
      const r = await runTask({ task: "chat", messages: next.slice(-12).map((m) => ({ role: m.role, text: transcript(m) })), about: a ?? undefined });
      const done: Message[] = [...next, { role: "assistant", text: r.reply || "Here you go.", items: r.items }];
      setMessages(done);
      await saveChat({ messages: done.slice(-40), about: about?.id });
    } catch (e) { setMessages(messages); setText(t); setError(errorText(e)); }
    setBusy(false);
  }
  const chips = (list: string[]) => <div className="flex flex-wrap gap-2">{list.map((p) => <button key={p} className="chip text-left disabled:opacity-45" disabled={off || busy} onClick={() => send(p)}>{p}</button>)}</div>;
  return (
    <Frame title="Ask your strategist" text="It knows what Bylunalistudio offers, who you talk to, and the voice from your Brand Kit. Ideas and hooks come back as cards you can save."
      action={messages?.length ? <button className="btn" onClick={() => setClear(true)} disabled={busy}>Start over</button> : undefined}>
      {libError ? <LoadError retry={reload} /> : !messages || !lib ? <Loading /> : (
        <div className="max-w-[1000px]">
          {off && <p className="mb-6">The assistant needs the AI, and this app runs in demo mode. <Link href="/settings" className="underline underline-offset-4 font-semibold">Connect it in Settings</Link></p>}
          {messages.map((m, n) => (
            <div key={n} ref={m.role === "user" ? last : undefined} className="scroll-mt-6">
              {m.role === "user" ? <p className="ml-auto w-fit max-w-[80%] bg-blush rounded-2xl rounded-br-sm px-4 py-2.5 my-6 whitespace-pre-line">{m.text}</p>
                : <><p className="max-w-[68ch] whitespace-pre-line text-[16px] leading-relaxed mb-5">{m.text}</p>{!!m.items?.length && <ItemList items={m.items} lib={lib} reload={reload} />}</>}
            </div>
          ))}
          {!messages.length && <div className="mb-8"><h2 className="text-xl mb-3">For example</h2>{chips(PROMPTS)}</div>}
          {about && (
            <div className="mt-8 mb-5 border-l-2 border-rose pl-4">
              <p className="hint">About this {about.kind}: <button className="underline underline-offset-4" onClick={() => setAbout(null)}>remove</button></p>
              <p className="font-serif font-semibold text-xl mb-3">{about.hook || about.title}</p>
              {chips(ITEM_PROMPTS)}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="mt-8 flex gap-2 items-end">
            <textarea className="field" rows={2} maxLength={3000} aria-label="Your message" placeholder="Was willst du wissen?" value={text} disabled={off || busy} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
            <button type="submit" className="btn btn-main !min-h-12" disabled={off || busy || !text.trim()} aria-label="Send">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <SendHorizontal size={18} />}</button>
          </form>
          <div className="mt-2"><Progress busy={busy} error={error} idle="" /></div>
        </div>
      )}
      {clear && <Confirm title="Start over?" text="This conversation will be deleted. Ideas you saved stay in your library." action="Delete conversation" onClose={() => setClear(false)} onYes={async () => { try { await saveChat({ messages: [] }); setMessages([]); setAbout(null); } catch (e) { toast(errorText(e), true); } }} />}
    </Frame>
  );
}
