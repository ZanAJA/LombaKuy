import DoodleCrewFooter from "../components/ui/doodle-crew-footer";
import { useState } from "react";
import MorphingPageDots from "../components/ui/morphing-page-dots";
import { CompetitionPosterGallery } from "../components/ui/expand-on-hover";
import { SketchArtwork } from "../components/SketchArtwork";
import { OverviewGround, OverviewSketch } from "../components/OverviewSketch";
import { useCatalog } from "../lib/catalog";
import type { View } from "../types";
import "../home-editorial.css";
import "../labs-reference.css";
interface HomeProps { go: (view: View) => void; selectCompetition: (id: string) => void; onOpenUpload: () => void; gridActive: boolean; }
const steps = [
 {title:"Bawa posternya.",detail:"Unggah poster atau guidebook. Simpan informasi lomba dalam satu tempat, bukan di antara tumpukan tangkapan layar.",action:"Unggah poster",target:"upload"},
 {title:"Baca dengan jelas.",detail:"Tinjau tanggal, biaya, dan syarat peserta. Informasi yang belum ditemukan tetap ditandai, agar kamu tahu apa yang perlu diperiksa.",action:"Lihat informasi lomba",target:"detail"},
 {title:"Pilih peluangmu.",detail:"Jelajahi kompetisi sesuai bidangmu. Periksa status pendaftaran dan sumber penyelenggara sebelum melangkah lebih jauh.",action:"Jelajahi lomba",target:"explore"},
 {title:"Lengkapi timmu.",detail:"Cari rekan sesuai kebutuhan tim. Ketentuan universitas harus jelas sebelum kamu mengundang anggota.",action:"Cari tim",target:"teams"},
] as const;
const questions = [
 {question:"Dari mana informasi lombanya?",answer:"Periksa tautan sumber pada setiap detail lomba. Status pendaftaran dan aturan yang belum diketahui ditandai; selalu cocokkan informasi dengan pengumuman resmi penyelenggara."},
 {question:"Apa yang terjadi setelah unggah?",answer:"Masuk ke akun untuk mengunggah poster. Tinjau dan koreksi informasi, lalu simpan sebagai draf pribadi. Bidang yang tidak terbaca tetap tidak diketahui."},
 {question:"Boleh membentuk tim lintas kampus?",answer:"Hanya jika aturan lomba yang sudah dikonfirmasi memperbolehkannya. Aturan kampus yang belum jelas tidak dianggap mengizinkan tim lintas kampus."},
];
export function HomeEditorial({go,selectCompetition,onOpenUpload}:HomeProps) {
 const {competitions,loading,error,archived,retry}=useCatalog();
 const [activeStep,setActiveStep]=useState(0);
 const step=steps[activeStep];

 return <main className="lab-home mosa-home">
  <section className="mosa-hero" aria-labelledby="lk-title">
    <h1 id="lk-title" className="mosa-hero-heading">LombaKuy</h1>
  <DoodleCrewFooter asHero
    wordmark="LOMBAKUY" brand="LombaKuy"
    blurb="Temukan lombamu. Pahami aturannya. Bangun tim terbaikmu."
    tagline="Peluang berikutnya dimulai dari kamu."
    palette={{ background: "var(--palette-paper)", ink: "var(--palette-navy)", accent: "var(--color-indigo)" }}
    fontFamily="Patrick Hand" serifFamily="Nunito" height="640px"
    columns={[
      { title: "Temukan", links: [{ label: "Jelajahi lomba", href: "#/explore" }, { label: "Cari tim", href: "#/teams" }] },
      { title: "Mulai", links: [{ label: "Beranda", href: "#/home" }, { label: "Cara kerja", href: "#how-it-works", onClick: event => { event.preventDefault(); document.getElementById("how-it-works")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); } }] },
    ]}
    actions={[{ label: "Unggah poster", onClick: onOpenUpload, variant: "solid" }, { label: "Jelajahi lomba", onClick: () => go("explore"), variant: "outline" }]}
    legal={[]} socials={[]} copyright={`© ${new Date().getFullYear()} LombaKuy`}
    crew={[
      { kind: "yeti", letter: 0, seat: "front", offset: -1, name: "Penjelajah", says: "Mulai dari satu peluang." },
      { kind: "bird", letter: 1, seat: "top", offsetY: 18, name: "Pencari", says: "Sudah menemukan lombamu?" },
      { kind: "kid", letter: 4, seat: "top", offsetY: -45, name: "Rekan", says: "Ayo bentuk tim!" },
      { kind: "cat", letter: 7, seat: "front", offset: 0.75, name: "Penjaga", says: "Periksa tenggatnya dulu." },
    ]}
    doodles={["star", "sparkle", "spiral"]} doodleCount={8} className="lk-crew-hero"
  />
  </section>
  <section className="mosa-overview" aria-labelledby="mosa-overview-title">
    <header className="mosa-section-heading"><h2 id="mosa-overview-title">Peluang besar.<br/><span>Langkah yang lebih sederhana.</span></h2></header>
    <div className="mosa-feature-grid">
      <OverviewGround/>
      <article><div className="mosa-feature-visual"><OverviewSketch kind="poster"/></div><h3>Mulai dari posternya.</h3><p>Unggah gambar atau tautan Instagram. Tinjau hasil ekstraksi, lalu koreksi sebelum menyimpan draf.</p></article>
      <article><div className="mosa-feature-visual"><OverviewSketch kind="read"/></div><h3>Pahami sebelum mendaftar.</h3><p>Baca informasi lomba dan periksa sumber resminya. Informasi yang belum diketahui tetap ditandai.</p></article>
      <article><div className="mosa-feature-visual"><OverviewSketch kind="team"/></div><h3>Temukan rekan seperjalanan.</h3><p>Mulai dari kebutuhan tim dan ketentuan peserta. Pastikan aturan kampusnya sebelum membentuk tim.</p></article>
    </div>
  </section>
  <section className="lk-process" id="how-it-works" aria-label="Cara kerja LombaKuy">
   <div className="lk-process-body"><div className="lk-process-art"><SketchArtwork kind="process"/></div><div className="lk-process-content"><div id="step-panel" className="lk-step-panel" role="region" aria-label={`Langkah ${activeStep + 1}: ${step.title}`}><h3>{step.title}</h3><p>{step.detail}</p></div><MorphingPageDots total={steps.length} activeIndex={activeStep} onChange={setActiveStep} labels={steps.map(item => item.title)} controls="step-panel"/></div></div>
  </section>
  <section className="lk-together" aria-labelledby="lk-team-title"><div className="lk-together-copy"><h2 id="lk-team-title">Maju.<br/>Bersama.</h2><p>Keahlian saling melengkapi. Aturan tetap jadi pegangan. Temukan rekan untuk lomba yang ingin kamu perjuangkan.</p></div><div className="lk-together-art"><SketchArtwork kind="team"/></div></section>
  <section className="lk-featured" aria-label="Poster kompetisi"><div className="lk-competitions" data-ui aria-live="polite">{loading?<p>Memuat kompetisi…</p>:error?<div className="lk-catalog-state"><p>Katalog belum dapat dimuat.</p><button className="lk-text-link" onClick={retry}>Coba lagi </button></div>:<>{archived && <p className="catalog-archive-note">Arsip kompetisi 2025 · Pendaftaran telah ditutup.</p>}<CompetitionPosterGallery competitions={competitions} onSelect={selectCompetition}/></>}</div></section>
  <section className="lk-faq" aria-labelledby="lk-faq-title"><h2 id="lk-faq-title">Sebelum mulai.</h2><div>{questions.map(item=><details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}</div></section>

 </main>;
}










