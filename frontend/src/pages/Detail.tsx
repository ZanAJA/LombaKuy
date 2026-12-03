import { EvidenceList } from "../components/EvidenceList";
import { Bookmark, CheckCircle2, GraduationCap } from "lucide-react";
import { useState } from "react";
import { ChatPanel } from "../components/ChatPanel";
import { CompetitionPoster } from "../components/CompetitionPoster";
import { CalendarButton } from "../components/CalendarButton";
import "../calendar.css";
import type { Competition, UserProfile, View } from "../types";

interface DetailProps {
  competition: Competition;
  go: (view: View) => void;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  user: UserProfile | null;
  onSignIn: () => void;
}

export function Detail({
  competition,
  go,
  isSaved,
  onToggleSave,
  user,
  onSignIn,
}: DetailProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "requirements" | "timeline" | "files" | "discussions"
  >("overview");

  return (
    <main className="competition-detail max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-6">
      {/* Top Breadcrumb */}
      <button
        type="button"
        onClick={() => go("explore")}
        className="inline-flex items-center gap-2 text-xs font-bold text-[var(--color-indigo)] hover:text-[var(--color-primary)] transition-colors"
      >
        
        <span>Kembali ke Jelajahi</span>
      </button>

      {/* 3-Column Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ----------------------------------------------------------- */}
        {/* COLUMN 1: LEFT POSTER FRAME (3 cols on large)               */}
        {/* ----------------------------------------------------------- */}
        <div className="lg:col-span-3">
          <div className="sticky top-24 space-y-4">
            <CompetitionPoster key={competition.id}
              competition={competition}
              large
              className="w-full shadow-lg rounded-2xl"
            />
            {!!competition.sources?.length && <div className="workspace-panel"><h3>Semua sumber</h3>{competition.sources.map((url,index)=><a className="source-file-link" id={`public-source-${index+1}`} key={url} href={url} target="_blank" rel="noopener noreferrer">Sumber {index+1}</a>)}</div>}
            <EvidenceList evidence={competition.evidence} sourceURL={competition.officialLink} onSelect={item=>{if(item.source==="image")document.getElementById(`public-source-${item.slide}`)?.focus();else document.getElementById("public-caption")?.scrollIntoView({block:"center"});}} />
            {competition.caption && <details id="public-caption"><summary>Caption asli</summary><p style={{whiteSpace:"pre-wrap"}}>{competition.caption}</p></details>}
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* COLUMN 2: CENTER COMPETITION OVERVIEW & DETAILS (5 cols)    */}
        {/* ----------------------------------------------------------- */}
        <div className="lg:col-span-5 space-y-6">
          {/* Header & Badges */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] font-bold text-[var(--color-accent-blue)] bg-[var(--color-surface-soft)] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                {competition.category}
              </span>
              <span className="text-[11px] font-bold text-[var(--color-success)] bg-[var(--color-success-bg)] px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                {competition.status || "Status belum diketahui"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)] tracking-tight leading-snug">
              {competition.title}
            </h1>

            <div className="flex items-center gap-1.5 text-xs text-[var(--color-indigo)] font-medium mt-1.5">
              <GraduationCap size={15} className="text-[var(--color-indigo)]" />
              <span>{competition.organizer}</span>
            </div>
          </div>

          {/* Key Facts Metric Box */}
          <div className="detail-facts grid grid-cols-3 gap-2 bg-[var(--color-bg)] p-3.5 rounded-2xl border border-[var(--color-stroke)] shadow-sm text-center">
            <div className="p-2 border-r border-[var(--color-stroke-light)]">
              <span className="text-[10px] text-[var(--color-subtle)] font-bold block uppercase tracking-wider">
                Deadline
              </span>
              <strong className="text-xs text-[var(--color-primary)] mt-0.5 block">
                {competition.deadline}
              </strong>
            </div>

            <div className="p-2 border-r border-[var(--color-stroke-light)]">
              <span className="text-[10px] text-[var(--color-subtle)] font-bold block uppercase tracking-wider">
                Anggota tim
              </span>
              <strong className="text-xs text-[var(--color-primary)] mt-0.5 block">
                {competition.teamMin > 0 ? `${competition.teamMin}–${competition.teamMax} orang` : "Belum diketahui"}
              </strong>
            </div>

            <div className="p-2">
              <span className="text-[10px] text-[var(--color-subtle)] font-bold block uppercase tracking-wider">
                Biaya daftar
              </span>
              <strong className="text-xs text-[var(--color-primary)] mt-0.5 block">
                {competition.fee}
              </strong>
            </div>
          </div>

          {/* Action Buttons: Save & Visit Official Link */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleSave(competition.id)}
              className={`flex-1 py-2.5 px-4 rounded-full border text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm ${
                isSaved
                  ? "bg-[var(--color-primary)] text-[var(--color-bg)] border-[var(--color-primary)]"
                  : "bg-[var(--color-bg)] text-[var(--color-primary)] border-[var(--color-stroke)] hover:bg-[var(--color-surface-soft)]"
              }`}
            >
              <Bookmark size={15} className={isSaved ? "fill-current" : ""} />
              <span>{isSaved ? "Tersimpan" : "Simpan"}</span>
            </button>

            <a href={competition.officialLink} target="_blank" rel="noreferrer" className="flex-[2] py-2.5 px-5 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold flex items-center justify-center gap-2">
              <span>Sumber resmi</span>
            </a>
          </div>

          <CalendarButton competition={competition} user={user} onSignIn={onSignIn} onOpenCalendar={() => go("calendar")} />

          <div className="detail-tabs" role="tablist" aria-label="Informasi lomba">
            {([
              ["overview", "Ringkasan"], ["requirements", "Persyaratan"],
              ["timeline", "Jadwal"], ["files", "Dokumen"], ["discussions", "Tim"],
            ] as const).map(([id, label], index, tabs) => (
              <button key={id} id={`detail-tab-${id}`} type="button" role="tab"
                aria-selected={activeTab === id} aria-controls="detail-panel"
                tabIndex={activeTab === id ? 0 : -1}
                onClick={() => setActiveTab(id)}
                onKeyDown={event => {
                  const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + offset + tabs.length) % tabs.length;
                  if (!offset && event.key !== "Home" && event.key !== "End") return;
                  event.preventDefault(); setActiveTab(tabs[next][0]);
                  document.getElementById(`detail-tab-${tabs[next][0]}`)?.focus();
                }}>{label}</button>
            ))}
          </div>
          <div id="detail-panel" role="tabpanel" aria-labelledby={`detail-tab-${activeTab}`} tabIndex={0}>
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Tentang lomba */}
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--color-primary)] tracking-tight">
                  Tentang lomba
                </h3>
                <p className="text-xs sm:text-sm text-[var(--color-indigo)] leading-relaxed font-medium">
                  {competition.description}
                </p>
              </div>

              {/* Tema lomba Pills */}
              {competition.themes && competition.themes.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-[var(--color-primary)] uppercase tracking-wider">
                    Tema lomba
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {competition.themes.map((theme, i) => (
                      <span
                        key={i}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-bg)] border border-[var(--color-stroke)] text-[var(--color-indigo)]"
                      >
                        {theme}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Teammate Prompt Banner */}
              <div className="p-4 rounded-2xl detail-team-prompt bg-[var(--color-ice)] border border-[var(--color-stroke)] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[var(--color-primary)]">Butuh rekan tim?</h4>
                  <p className="text-[11px] text-[var(--color-indigo)]">
                    Aturan kampus harus dikonfirmasi sebelum mencari rekan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => go("teams")}
                  className="px-4 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold hover:bg-[var(--color-primary-hover)] shadow-sm whitespace-nowrap"
                >
                  Cari tim 
                </button>
              </div>
            </div>
          )}

          {activeTab === "requirements" && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--color-primary)]">
                Syarat dan ketentuan
              </h3>
              {!competition.requirementsList?.length && <p>Persyaratan belum tersedia. Periksa sumber resmi penyelenggara.</p>}
              <ul className="space-y-2 text-xs text-[var(--color-indigo)]">
                {competition.requirementsList?.map((req, i) => (
                  <li key={i} className="flex items-start gap-2 bg-[var(--color-bg)] p-3 rounded-xl border border-[var(--color-stroke)]">
                    <CheckCircle2 size={16} className="text-[var(--color-success)] shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === "timeline" && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--color-primary)]">
                Jadwal lomba
              </h3>
              <div className="space-y-2.5">
                {!competition.timeline?.length && <p>Jadwal belum tersedia. Periksa sumber resmi penyelenggara.</p>}
                {competition.timeline?.map((milestone, i) => (
                  <div key={i} className="bg-[var(--color-bg)] p-3 rounded-xl border border-[var(--color-stroke)] flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-[var(--color-surface-soft)] text-[var(--color-primary)] text-xs font-bold flex items-center justify-center shrink-0">
                      0{i + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--color-primary)]">{milestone.title}</span>
                        <span className="text-[10px] text-[var(--color-accent-blue)] font-semibold bg-[var(--color-surface-soft)] px-2 py-0.5 rounded-full">{milestone.date}</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-indigo)] mt-0.5">{milestone.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "files" && (
            <div className="bg-[var(--color-bg)] p-6 rounded-2xl border border-[var(--color-stroke)] text-center space-y-2">
              <p className="text-xs font-bold text-[var(--color-primary)]">Panduan dan dokumen</p>
              <p className="text-[11px] text-[var(--color-indigo)]">
                Panduan belum diimpor. Periksa dokumen dan pembaruan pada halaman resmi penyelenggara.
              </p>
              <a href={competition.officialLink} target="_blank" rel="noreferrer" className="inline-block mt-2 px-4 py-1.5 rounded-full border border-[var(--color-stroke)] text-xs font-bold">Buka sumber resmi</a>
            </div>
          )}

          {activeTab === "discussions" && (
            <div className="bg-[var(--color-bg)] p-6 rounded-2xl border border-[var(--color-stroke)] text-center space-y-2">
              <p className="text-xs font-bold text-[var(--color-primary)]">Temukan rekan lomba</p>
              <p className="text-[11px] text-[var(--color-indigo)]">
                Periksa persyaratan kampus sebelum membentuk tim untuk lomba ini.
              </p>
              <button
                type="button"
                onClick={() => go("teams")}
                className="mt-2 px-4 py-1.5 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold hover:bg-[var(--color-primary-hover)]"
              >
                Cari tim untuk lomba ini
              </button>
            </div>
          )}
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* COLUMN 3: RIGHT STICKY AI ASSISTANT PANEL (4 cols)          */}
        {/* ----------------------------------------------------------- */}
        <div className="lg:col-span-4">
          <div className="sticky top-24">
            <ChatPanel
              competition={competition}
              onFindTeammates={() => go("teams")}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
