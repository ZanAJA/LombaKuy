import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { askCompetition } from "../../lib/api";
import { WorkspaceRequestError } from "../../lib/workspace";
import { AiResponseStream } from "./ai-response-stream";

// The "Tanya AI" tab of the poster dialog: a full chat about the open competition.
// Answers come only from the Go backend (which answers from the stored sources and says when
// something is unknown); nothing is invented here. When the backend fails, a polite error is
// shown and the question stays in the input so it can be sent again.

interface Message { id: number; sender: "user" | "ai"; text: string; source?: string; demo?: boolean; pending?: boolean; question?: string }
let nextId = 0;

const SUGGESTIONS = ["Satu tim berapa orang?", "Ada biaya pendaftaran?", "Boleh lintas kampus?"];

function failureText(failure: unknown) {
  if (failure instanceof WorkspaceRequestError && failure.status === 401) return "Masuk dulu untuk bertanya ke asisten AI.";
  return "Asisten AI sedang tidak tersedia. Coba lagi sebentar lagi.";
}

// Sources are URLs, sometimes with a ":<chunk>" suffix after the path; the link drops the suffix
// and shows only the site name, so long addresses do not crowd the chat.
function sourceLink(source: string): { href: string; label: string } | null {
  if (!/^https?:\/\//i.test(source)) return null;
  const href = source.replace(/^(https?:\/\/[^/\s]+\/\S*?):\d+$/i, "$1");
  try { return { href, label: new URL(href).hostname.replace(/^www\./, "") }; } catch { return null; }
}

export function PosterAiChat({ competitionId }: { competitionId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  // Set on every mount: React's development double-mount runs the cleanup once before the real mount.
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Follow the answer while it types, unless the reader scrolled up to reread something.
  const pinned = useRef(true);
  const follow = () => { const el = log.current; if (el && pinned.current) el.scrollTop = el.scrollHeight; };
  useEffect(follow, [messages]);

  // A placeholder answer appears at once so its timer runs while the backend works.
  async function ask(text: string, retry = false) {
    if (busy || !text) return;
    setBusy(true); setError(""); pinned.current = true;
    const answerId = ++nextId;
    const added: Message[] = retry ? [] : [{ id: ++nextId, sender: "user", text }];
    setMessages(previous => [...previous, ...added, { id: answerId, sender: "ai", text: "", pending: true, question: text }]);
    try {
      const answer = await askCompetition(competitionId, text);
      if (!alive.current) return;
      setMessages(previous => previous.map(message => message.id === answerId
        ? { ...message, pending: false, text: answer.answer, source: answer.source || undefined, demo: answer.mode === "demo" } : message));
    } catch (failure) {
      if (!alive.current) return;
      setError(failureText(failure));
      setMessages(previous => previous.filter(message => message.id !== answerId && !added.some(item => item.id === message.id)));
      if (!retry) setInput(text);
    } finally { if (alive.current) setBusy(false); }
  }
  function send(question: string) { const text = question.trim(); if (busy || !text) return; setInput(""); void ask(text); }
  function regenerate(id: number) {
    const target = messages.find(message => message.id === id);
    if (busy || !target?.question) return;
    setMessages(previous => previous.filter(message => message.id !== id));
    void ask(target.question, true);
  }

  return <div className="poster-ai">
    <div ref={log} className="poster-ai-log" role="log" aria-label="Percakapan dengan asisten AI" aria-live="polite"
      onScroll={event => { const el = event.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}>
      {messages.map((message, index) => message.sender === "user"
        ? <p key={message.id} className="poster-ai-question">{message.text}</p>
        : <div key={message.id} className="poster-ai-answer">
            <AiResponseStream text={message.text} pending={!!message.pending} onGrow={follow}
              onRegenerate={index === messages.length - 1 && !busy ? () => regenerate(message.id) : undefined}
              details={message.pending ? undefined : <>
                <p>{message.source ? <>Sumber: {(() => { const link = sourceLink(message.source); return link ? <a href={link.href} target="_blank" rel="noreferrer" title={link.href}>{link.label}</a> : message.source; })()}</> : "Tidak ada sumber yang disebutkan untuk jawaban ini."}</p>
                {message.demo && <p>Jawaban demo, belum dari model AI.</p>}
              </>}/>
          </div>)}
    </div>
    <div className="poster-ai-compose">
      {error && <p className="poster-ai-error" role="alert">{error}</p>}
      <div className="poster-ai-suggestions">
        {SUGGESTIONS.map(suggestion => <button key={suggestion} type="button" disabled={busy} onClick={() => send(suggestion)}>{suggestion}</button>)}
      </div>
      <form className="poster-ai-form" onSubmit={event => { event.preventDefault(); send(input); }}>
        <label className="sr-only" htmlFor={`poster-ai-input-${competitionId}`}>Pertanyaan untuk asisten AI</label>
        <input id={`poster-ai-input-${competitionId}`} value={input} maxLength={1000} placeholder="Tanya tentang lomba ini…" onChange={event => setInput(event.target.value)} />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Kirim pertanyaan"><ArrowUp size={18} aria-hidden="true" /></button>
      </form>
    </div>
  </div>;
}
