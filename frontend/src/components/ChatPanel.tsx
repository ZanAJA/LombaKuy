import { useEffect, useRef, useState } from "react";
import { askCompetition } from "../lib/api";
import type { Competition } from "../types";

interface Message { sender: "user" | "ai"; text: string; source?: string }
interface ChatPanelProps { competition: Competition; onFindTeammates?: () => void; className?: string }
export function ChatPanel({ competition, onFindTeammates, className = "" }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy]);
  useEffect(() => {
    requestVersion.current++;
    setMessages([]); setInput(""); setBusy(false); setError("");
    return () => { requestVersion.current++; };
  }, [competition.id]);
  async function send(question: string) {
    if (busy || !question.trim()) return;
    const version = ++requestVersion.current;
    setBusy(true); setError("");
    setMessages(previous => [...previous, { sender: "user", text: question }]);
    setInput("");
    try {
      const answer = await askCompetition(competition.id, question);
      if (version === requestVersion.current) setMessages(previous => [...previous, { sender: "ai", text: answer.answer, source: answer.source }]);
    } catch (failure) {
      if (version === requestVersion.current) { setError(failure instanceof Error ? failure.message : "Asisten belum bisa menjawab."); setInput(question); }
    } finally { if (version === requestVersion.current) setBusy(false); }
  }
  return <section className={`workspace-panel chat-panel flex flex-col ${className}`} aria-label="Asisten lomba">
    <header><h2>Asisten lomba</h2><p className="workspace-note">Jawaban berdasarkan informasi tersimpan untuk lomba ini. Periksa sumber asli; dokumen belum diindeks untuk pencarian menyeluruh.</p></header>
    <div ref={log} className="chat-log flex-1 overflow-y-auto min-h-0 space-y-4" role="log" aria-label="Percakapan" aria-live="polite">
      {messages.length === 0 && <p className="workspace-note">Tanyakan tenggat, jumlah anggota, atau aturan kampus untuk {competition.title}.</p>}
      {messages.map((message,index) => <article key={index} className="border-b border-[var(--color-primary)]/20 pb-4"><strong>{message.sender === "user" ? "Anda" : "Asisten"}</strong><p className="text-sm whitespace-pre-wrap mt-2">{message.text}</p>{message.source && <p className="workspace-note mt-2">Sumber: {message.source}</p>}</article>)}
      {busy && <p role="status">Memeriksa informasi lomba...</p>}
    </div>
    {error && <p role="alert" className="workspace-error">{error} Pertanyaan Anda siap dikirim ulang.</p>}
    <div className="workspace-actions"><button className="workspace-button secondary" disabled={busy} onClick={() => void send("Apa aturan kampus untuk lomba ini? Boleh lintas kampus?")}>Aturan kampus</button>{onFindTeammates && <button className="workspace-button secondary" onClick={onFindTeammates}>Cari rekan</button>}</div>
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); void send(input); }}>
      <label className="workspace-field flex-1">Pertanyaan Anda<input placeholder="Apa syarat mengikuti lomba ini?" maxLength={1000} value={input} onChange={event => setInput(event.target.value)} /></label>
      <button className="workspace-button self-end" disabled={busy || !input.trim()}>{busy ? "Memeriksa…" : "Kirim"}</button>
    </form>
  </section>;
}
