import type { CSSProperties } from "react";

/** Keep one accessible label while the decorative letters respond individually. */
export function SketchLettering({ text }: { text: string }) {
  return <span className="sketch-lettering" aria-label={text}>
    {Array.from(text).map((letter, index) => <span aria-hidden="true" className="sketch-letter" key={index} style={{ "--letter-delay": `${index * 35}ms`, "--letter-tilt": `${index % 2 ? 5 : -5}deg` } as CSSProperties}>{letter === " " ? "\u00a0" : letter}</span>)}
  </span>;
}
