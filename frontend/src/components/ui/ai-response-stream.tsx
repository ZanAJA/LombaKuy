import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Copy, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import "./ai-response-stream.css";

// One assistant answer, shown the way modern chat apps do: a live "checking" label with a timer
// while the backend works, then the answer types itself out with a caret, then a quiet toolbar.
// The text is only revealed gradually on screen; it is the backend's answer, unchanged.

export type FeedbackVote = "up" | "down" | null;
const DISLIKE_REASONS = ["Tidak akurat", "Kurang jelas", "Terlalu panjang"];

export interface AiResponseStreamProps {
  /** Answer text; leave empty while the request is still pending. */
  text: string;
  pending: boolean;
  /** Type the answer out. Off for answers that should appear at once. */
  animate?: boolean;
  pendingLabel?: string;
  /** What the collapsible "checked" panel holds once done (sources, notes). */
  details?: ReactNode;
  streamIntervalMs?: number;
  onGrow?: () => void;
  onRegenerate?: () => void;
  onVote?: (vote: FeedbackVote, reason?: string) => void;
}

export function AiResponseStream({ text, pending, animate = true, pendingLabel = "Memeriksa sumber resmi", details, streamIntervalMs = 16, onGrow, onRegenerate, onVote }: AiResponseStreamProps) {
  const panelId = useId();
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const started = useRef(performance.now());
  const [elapsed, setElapsed] = useState(0);
  const [shown, setShown] = useState(animate && !reduced.current ? 0 : text.length);
  const [open, setOpen] = useState(false);
  const [vote, setVote] = useState<FeedbackVote>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live timer while waiting; frozen at the moment the answer arrived.
  useEffect(() => {
    if (!pending) { setElapsed(performance.now() - started.current); return; }
    started.current = performance.now(); setElapsed(0);
    const timer = window.setInterval(() => setElapsed(performance.now() - started.current), 100);
    return () => window.clearInterval(timer);
  }, [pending]);

  // Typewriter: three characters per tick, like the reference stream.
  useEffect(() => {
    if (pending) return;
    if (!animate || reduced.current) { setShown(text.length); return; }
    setShown(0);
    let cursor = 0;
    const timer = window.setInterval(() => {
      cursor = Math.min(text.length, cursor + 3);
      setShown(cursor);
      if (cursor >= text.length) window.clearInterval(timer);
    }, streamIntervalMs);
    return () => window.clearInterval(timer);
  }, [pending, text, animate, streamIntervalMs]);

  useEffect(() => { onGrow?.(); }, [shown, pending, open, vote]); // eslint-disable-line react-hooks/exhaustive-deps

  const streaming = !pending && shown < text.length;
  const done = !pending && !streaming;
  const seconds = Math.max(1, Math.round(elapsed / 1000));

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch { /* Clipboard may be blocked; the check still confirms the click. */ }
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };
  const castVote = (target: "up" | "down") => {
    const next = vote === target ? null : target;
    setVote(next); if (next !== "down") setReason(null); onVote?.(next);
  };

  return <div className="ai-stream" data-state={pending ? "pending" : streaming ? "streaming" : "done"}>
    <div className="ai-stream-body">
      <button type="button" className="ai-stream-label" aria-expanded={details ? open : undefined} aria-controls={details ? panelId : undefined}
        disabled={pending || !details} onClick={() => setOpen(value => !value)}>
        {pending
          ? <><span className="ai-stream-sweep">{pendingLabel}</span><span className="ai-stream-time">{(elapsed / 1000).toFixed(1)}s</span></>
          : <span>Diperiksa dalam {seconds} dtk</span>}
        {details && !pending && <ChevronDown size={14} className="ai-stream-chevron" data-open={open || undefined} aria-hidden="true" />}
      </button>
      {details && <div id={panelId} className="ai-stream-details" data-open={open && !pending ? "" : undefined}><div><div className="ai-stream-details-inner">{details}</div></div></div>}

      {!pending && <p className="ai-stream-text">
        {streaming ? <><span aria-hidden="true">{text.slice(0, shown)}</span><span className="sr-only">{text}</span></> : text}
        {streaming && <span className="ai-stream-caret" aria-hidden="true" />}
      </p>}

      <div className="ai-stream-actions" data-visible={done || undefined} aria-hidden={!done}>
        <div className="ai-stream-toolbar">
          <button type="button" tabIndex={done ? 0 : -1} onClick={copy} aria-label="Salin jawaban" title={copied ? "Tersalin" : "Salin"} data-active={copied || undefined}>{copied ? <Check size={15} /> : <Copy size={15} />}</button>
          <button type="button" tabIndex={done ? 0 : -1} onClick={() => castVote("up")} aria-label="Jawaban membantu" title="Membantu" aria-pressed={vote === "up"}><ThumbsUp size={15} fill={vote === "up" ? "currentColor" : "none"} /></button>
          <button type="button" tabIndex={done ? 0 : -1} onClick={() => castVote("down")} aria-label="Jawaban kurang tepat" title="Kurang tepat" aria-pressed={vote === "down"}><ThumbsDown size={15} fill={vote === "down" ? "currentColor" : "none"} /></button>
          {onRegenerate && <button type="button" tabIndex={done ? 0 : -1} onClick={onRegenerate} aria-label="Tanya ulang" title="Tanya ulang"><RotateCcw size={15} /></button>}
        </div>
        {vote === "down" && <div className="ai-stream-reasons" role="group" aria-label="Apa yang kurang?">
          {DISLIKE_REASONS.map(item => <button key={item} type="button" aria-pressed={reason === item} onClick={() => { setReason(item); onVote?.("down", item); }}>{item}</button>)}
        </div>}
      </div>
    </div>
  </div>;
}

export default AiResponseStream;
