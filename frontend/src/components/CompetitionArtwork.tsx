import type { Competition } from "../types";

export function CompetitionArtwork({ competition, large = false }: { competition: Competition; large?: boolean }) {
  return (
    <div className={`competition-art art-${competition.accent} ${large ? "art-large" : ""}`} aria-label={`${competition.title} demo poster` }>
      <div className="art-orbit art-orbit-one"/><div className="art-orbit art-orbit-two"/>
      <span className="art-topline">{competition.tag} </span>
      <span className="art-mark" aria-hidden="true">✳</span>
      <strong className="art-title">{(competition.art || competition.title).split("\n").map((s, i) => <span key={`${s}-${i}`}>{s}</span>)}</strong>
      <div className="art-bottom"><span>{competition.category.toUpperCase()} / 2026</span><span>OPEN CALL </span></div>
    </div>
  );
}
