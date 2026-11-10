import { useEffect, useRef, useState } from "react";

export function ScrambleText({ text }: { text: string }) {
  const host = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(text);
  useEffect(() => {
    const button = host.current?.closest("button");
    if (!button) return;
    let timer: number | undefined;
    const stop = () => { window.clearInterval(timer); timer = undefined; setDisplay(text); };
    const start = () => {
      stop();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const letters = Array.from(text);
      const positions = letters.flatMap((letter, index) => /\s/.test(letter) ? [] : [index]);
      for (let i = positions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [positions[i], positions[j]] = [positions[j], positions[i]];
      }
      const started = performance.now();
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
      const tick = () => {
        const progress = Math.min(1, (performance.now() - started) / 520);
        if (progress === 1) { stop(); return; }
        const unresolved = new Set(positions.slice(Math.floor(progress * positions.length)));
        setDisplay(letters.map((letter, index) => unresolved.has(index) ? alphabet[Math.floor(Math.random() * alphabet.length)] : letter).join(""));
      };
      tick(); timer = window.setInterval(tick, 40);
    };
    button.addEventListener("pointerenter", start);
    button.addEventListener("pointerleave", stop);
    button.addEventListener("focus", start);
    button.addEventListener("blur", stop);
    button.addEventListener("click", stop);
    return () => {
      window.clearInterval(timer);
      button.removeEventListener("pointerenter", start); button.removeEventListener("pointerleave", stop);
      button.removeEventListener("focus", start); button.removeEventListener("blur", stop); button.removeEventListener("click", stop);
    };
  }, [text]);
  return <span ref={host} className="nav-scramble"><span className="nav-scramble-original">{text}</span><span className="nav-scramble-animated" aria-hidden="true">{display}</span></span>;
}
