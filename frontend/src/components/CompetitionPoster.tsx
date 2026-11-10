import { useState } from "react";
import type { Competition } from "../types";

interface PosterProps {
  competition: Competition;
  className?: string;
  large?: boolean;
}

export function CompetitionPoster({ competition, className = "", large = false }: PosterProps) {
  const [imageFailed, setImageFailed] = useState(false);

  // If a real poster image exists and hasn't failed to load, render the image
  if (competition.posterImage && !imageFailed) {
    return (
      <div
        className={`competition-poster relative overflow-hidden rounded-xl ${
          large ? "competition-poster-full" : "h-[220px]"
        } ${className}`}
      >
        <img
          src={competition.posterImage}
          alt={competition.title}
          className={large ? "block w-full h-auto object-contain" : "w-full h-full object-cover object-center"}
          onError={() => setImageFailed(true)}
          loading="lazy"
        />
        <span className={large ? "poster-category poster-category-full" : "poster-category"}>
          {competition.category}
        </span>
      </div>
    );
  }

  return <div className={`poster-summary ${className}`}><span>RINGKASAN SUMBER</span><strong>{competition.title}</strong><p>{competition.organizer}</p><small>Poster belum tersedia · buka sumber resmi untuk detail</small></div>;
}
