import { useMemo, useState, type CSSProperties } from "react";
import type { Competition } from "../../types";
import "./competition-poster-carousel.css";

export function CompetitionPosterCarousel({ competitions, onSelect }: { competitions: Competition[]; onSelect: (id: string) => void }) {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());

  const items = useMemo(() => {
    const seen = new Set<string>();
    return competitions.filter(item => {
      const source = item.posterImage?.trim();
      if (!source || seen.has(source) || failed.has(source)) return false;
      seen.add(source);
      return true;
    });
  }, [competitions, failed]);
  if (!items.length) return null;
  const cycle = Array.from({ length: Math.ceil(6 / items.length) }, () => items).flat();
  return <div className="poster-loop" role="region" aria-label="Poster kompetisi" style={{ "--loop-duration": `${cycle.length * 8}s` } as CSSProperties}>
    <div className="poster-loop-window">
      <div className="poster-loop-belt">
        {[0, 1].map(copy => <div className="poster-loop-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
          {cycle.map((competition, index) => <article className="poster-loop-card" key={`${competition.id}-${index}`} aria-hidden={index >= items.length ? true : undefined}>
            <button className="poster-line-open" type="button" tabIndex={copy === 1 || index >= items.length ? -1 : 0} onClick={() => onSelect(competition.id)} aria-label={`Lihat detail ${competition.title}`}>
              <div className="poster-line-sheet"><img src={competition.posterImage} alt={`Poster ${competition.title}`} draggable={false} onError={() => setFailed(previous => new Set(previous).add(competition.posterImage!))}/></div>
              <span className="poster-line-title">{competition.title}</span>
            </button>
            <p className="poster-line-organizer">{competition.organizer}</p>
          </article>)}
        </div>)}
      </div>
    </div>
  </div>;
}

