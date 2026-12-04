import { FileUp, MessageSquare, Play, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import type { View } from "../types";

interface HomeProps {
  go: (view: View) => void;
  selectCompetition: (id: string) => void;
  onOpenUpload: () => void;
  onOpenDemo: () => void;
}

export function Home({ go, selectCompetition, onOpenUpload, onOpenDemo }: HomeProps) {
  const [partnerIndex, setPartnerIndex] = useState(0);

  const partners = [
    { name: "Institut Teknologi Bandung", tag: "ITB" },
    { name: "Universitas Indonesia", tag: "UI" },
    { name: "Universitas Gadjah Mada", tag: "UGM" },
    { name: "Institut Teknologi Sepuluh Nopember", tag: "ITS" },
    { name: "Universitas Airlangga", tag: "UNAIR" },
    { name: "Universitas Brawijaya", tag: "UB" },
  ];

  const stats = [
    { num: "01", value: "5K +", label: "Competitions Indexed" },
    { num: "02", value: "3K +", label: "Active Student Builders" },
    { num: "03", value: "200+", label: "Universities Represented" },
    { num: "04", value: "95%", label: "Eligibility Accuracy Rate" },
  ];

  const steps = [
    {
      num: "01",
      icon: FileUp,
      title: "Upload Poster",
      desc: "Upload the competition poster, link, or guidebook flyer.",
      action: onOpenUpload,
    },
    {
      num: "02",
      icon: Sparkles,
      title: "AI Extraction",
      desc: "Extract key dates, prize pools, and team rules instantly.",
      action: onOpenUpload,
    },
    {
      num: "03",
      icon: MessageSquare,
      title: "Ask AI",
      desc: "Grounded guidance citing official guidebook rules.",
      action: () => {
        selectCompetition("ai-sustainable-2026");
        go("detail");
      },
    },
    {
      num: "04",
      icon: Users,
      title: "Find Teammates",
      desc: "Connect with verified peers allowed by competition rules.",
      action: () => go("teams"),
    },
  ];

  const aiFeatures = [
    {
      code: "01 / OCR",
      title: "Poster Extraction",
      desc: "Instantly parse dates, team caps, and university constraints from event flyers.",
      action: onOpenUpload,
    },
    {
      code: "02 / RAG",
      title: "AI Assistant",
      desc: "Source-grounded guidance that prevents hallucination of dates or rules.",
      action: () => {
        selectCompetition("ai-sustainable-2026");
        go("detail");
      },
    },
    {
      code: "03 / RULES",
      title: "Team Matching",
      desc: "Campus policy checks enforced as hard constraints before invitations.",
      action: () => go("teams"),
    },
    {
      code: "04 / VECTOR",
      title: "Smart Recommendations",
      desc: "Discover competitions perfectly aligned with your major, skills, and timeline.",
      action: () => go("explore"),
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-20 md:space-y-32">
      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: HERO SECTION WITH CHAINGPT BLUEPRINT GRID & RETICLES */}
      {/* ------------------------------------------------------------- */}
      <section className="relative pt-4 md:pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
          {/* Left Column: Copy, Technical Eyebrow & Actions */}
          <div className="md:col-span-7 space-y-6">
            {/* ChainGPT style technical eyebrow */}
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 bg-[var(--color-primary)]" />
              <span className="text-[11px] font-bold tracking-widest text-[var(--color-indigo)] uppercase font-mono-tech">
                [ 01 — AI-POWERED COMPETITION PLATFORM ]
              </span>
            </div>

            {/* Giant Title */}
            <h1 className="text-6xl sm:text-7xl lg:text-8xl font-extrabold text-[var(--color-primary)] tracking-tight leading-[0.95]">
              Lomba<br />
              Lomba<span className="text-[var(--color-indigo)]">.</span>
            </h1>

            {/* Subline */}
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)] tracking-tight">
              Find. Understand. Join.<br />
              <span className="text-[var(--color-indigo)]">Together.</span>
            </h2>

            {/* Description */}
            <p className="text-sm sm:text-base text-[var(--color-indigo)] leading-relaxed max-w-xl font-medium">
              Discover competitions, extract key information from posters, get AI guidance, and find the right teammates all in one place.
            </p>

            {/* ChainGPT Style Action Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => go("explore")}
                className="chamfer-btn px-8 py-3.5 bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold hover:bg-[var(--color-primary-hover)] active:scale-95 transition-all flex items-center gap-3 shadow-md font-mono-tech btn-arrow-slide"
              >
                <span>GET STARTED</span>
                <span className="relative w-4 h-4 overflow-hidden inline-flex items-center justify-center">
                  
                  
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenDemo}
                className="chamfer-btn px-6 py-3.5 border border-[var(--color-primary)]/25 bg-[var(--color-bg)]/80 backdrop-blur-sm text-[var(--color-primary)] text-xs font-bold hover:bg-[var(--color-bg)] active:scale-95 transition-all flex items-center gap-2.5 font-mono-tech"
              >
                <div className="w-4 h-4 bg-[var(--color-primary)] text-[var(--color-bg)] flex items-center justify-center">
                  <Play size={8} className="fill-current ml-0.5" />
                </div>
                <span>WATCH DEMO</span>
              </button>
            </div>
          </div>

          {/* Right Column: 3D Capsule Artwork with HUD Reticle Brackets */}
          <div className="md:col-span-5 relative">
            <div className="relative aspect-square max-w-[460px] mx-auto border border-[var(--color-primary)]/15 bg-gradient-to-br from-white via-[var(--color-bg)] to-[var(--color-surface-soft)] p-4 shadow-xl overflow-hidden group">
              {/* ChainGPT Corner Reticle Brackets ┌ ┐ └ ┘ */}
              <div className="reticle-tl" />
              <div className="reticle-tr" />
              <div className="reticle-bl" />
              <div className="reticle-br" />

              {/* Corner pixel dots */}
              <div className="pixel-corner-tl" />
              <div className="pixel-corner-tr" />
              <div className="pixel-corner-bl" />
              <div className="pixel-corner-br" />

              {/* Subtle architectural background grid */}
              <div
                className="absolute inset-0 opacity-40 pointer-events-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, color-mix(in srgb, var(--color-primary) 6%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-primary) 6%, transparent) 1px, transparent 1px)",
                  backgroundSize: "32px 32px",
                }}
              />

              {/* Top-Right Index Badge */}
              <div className="absolute top-4 right-4 z-20 text-[10px] font-bold text-[var(--color-indigo)] font-mono-tech tracking-wider">
                [ STAGE / 01 ]
              </div>

              {/* 3D Glass Capsule Image with floating effect */}
              <div className="relative w-full h-full overflow-hidden flex items-center justify-center p-2">
                <img
                  src="/images/hero-capsule.jpg"
                  alt="Kompekan 3D Glass Capsule"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>

              {/* Bottom Caption Tag with Chamfer */}
              <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2 text-[9px] font-bold tracking-widest text-[var(--color-primary)] uppercase bg-[var(--color-bg)]/95 backdrop-blur-md px-3.5 py-1.5 border border-[var(--color-primary)]/20 shadow-sm font-mono-tech">
                <span>TURN COMPETITIONS INTO OPPORTUNITIES</span>
                
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Statistics Strip with Grid Borders */}
        <div className="mt-14 md:mt-18 border-y border-[var(--color-primary)]/10 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--color-primary)]/10">
          {stats.map((stat, i) => (
            <div key={i} className="p-6 relative group hover:bg-[var(--color-bg)]/40 transition-colors">
              <span className="text-[10px] font-bold text-[var(--color-indigo)] font-mono-tech block mb-1">
                {stat.num} //
              </span>
              <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[var(--color-primary)] tracking-tight block">
                {stat.value}
              </span>
              <span className="text-xs font-semibold text-[var(--color-indigo)] mt-1 block">
                {stat.label}
              </span>
            </div>
          ))}
        </div>

        {/* ChainGPT Style Partners / University Navigation Strip */}
        <div className="border-b border-[var(--color-primary)]/10 py-3 flex items-center justify-between text-xs font-mono-tech text-[var(--color-indigo)]">
          <div className="flex items-center gap-4">
            <span className="font-bold text-[var(--color-primary)] uppercase">[ CAMPUS NETWORK ]</span>
            <span className="text-[var(--color-primary)] font-bold truncate">
              {partners[partnerIndex].name} ({partners[partnerIndex].tag})
            </span>
          </div>

          <div className="flex items-center gap-1 border-l border-[var(--color-primary)]/10 pl-3">
            <button
              type="button"
              onClick={() =>
                setPartnerIndex((prev) => (prev > 0 ? prev - 1 : partners.length - 1))
              }
              className="w-7 h-7 border border-[var(--color-primary)]/20 flex items-center justify-center hover:bg-[var(--color-bg)] active:scale-95"
              aria-label="Previous partner"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              onClick={() =>
                setPartnerIndex((prev) => (prev < partners.length - 1 ? prev + 1 : 0))
              }
              className="w-7 h-7 border border-[var(--color-primary)]/20 flex items-center justify-center hover:bg-[var(--color-bg)] active:scale-95"
              aria-label="Next partner"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: HOW IT WORKS WITH ARCHITECTURAL CELLS              */}
      {/* ------------------------------------------------------------- */}
      <section id="how-it-works" className="relative pt-6">
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--color-primary)]/10 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 bg-[var(--color-primary)]" />
              <span className="text-[10px] font-bold tracking-widest text-[var(--color-indigo)] uppercase font-mono-tech">
                [ THE PLATFORM / 002 ]
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[var(--color-primary)] tracking-tight">
              From Poster to Opportunity<br />
              in Four Easy Steps.
            </h2>
          </div>
          <span className="text-xs text-[var(--color-indigo)] font-mono-tech max-w-xs">
            Seamless pipeline from unparsed image to verified squad submission.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Left Column: 4 Connected Step Cards with Corner Reticles */}
          <div className="md:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div
                    key={idx}
                    onClick={step.action}
                    className="relative p-6 bg-[var(--color-bg)] border border-[var(--color-primary)]/15 shadow-sm hover:border-[var(--color-primary)] transition-all cursor-pointer group"
                  >
                    {/* Reticle brackets on hover */}
                    <div className="reticle-tl opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="reticle-tr opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="reticle-bl opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="reticle-br opacity-0 group-hover:opacity-100 transition-opacity" />

                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 border border-[var(--color-primary)]/20 bg-[var(--color-bg)] text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-[var(--color-bg)] transition-colors flex items-center justify-center">
                        <Icon size={18} />
                      </div>
                      <span className="text-xs font-bold text-[var(--color-indigo)] font-mono-tech">
                        [{step.num}]
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[var(--color-primary)] mb-1.5 group-hover:text-[var(--color-primary)] transition-colors">
                      {step.title}
                    </h3>
                    <p className="text-xs text-[var(--color-indigo)] leading-relaxed font-medium">
                      {step.desc}
                    </p>

                    <div className="mt-4 pt-3 border-t border-[var(--color-ice)] flex items-center justify-between text-[11px] font-bold text-[var(--color-primary)] font-mono-tech">
                      <span>INITIATE STEP</span>
                      
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: 3D Ribbon Art with Reticle Frame */}
          <div className="md:col-span-4">
            <div className="relative aspect-square border border-[var(--color-primary)]/15 bg-gradient-to-br from-white via-[var(--color-bg)] to-[var(--color-surface-soft)] p-4 shadow-xl overflow-hidden group">
              <div className="reticle-tl" />
              <div className="reticle-tr" />
              <div className="reticle-bl" />
              <div className="reticle-br" />

              <div className="absolute top-4 right-4 z-20 text-[10px] font-bold text-[var(--color-indigo)] font-mono-tech tracking-wider">
                [ VISUAL / 02 ]
              </div>

              <div className="w-full h-full overflow-hidden flex items-center justify-center">
                <img
                  src="/images/how-it-works-ribbon.jpg"
                  alt="How it works 3D artwork"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>

              <div className="absolute bottom-4 left-4 right-4 z-20 bg-[var(--color-bg)]/95 backdrop-blur-md px-3.5 py-2 border border-[var(--color-primary)]/20 text-center font-mono-tech">
                <span className="text-[9px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  SAME GOAL. MORE PEOPLE. BIGGER IMPACT.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: POWERED BY AI (DARK SECTION WITH CIRCUIT BORDERS)   */}
      {/* ------------------------------------------------------------- */}
      <section className="relative bg-[var(--color-primary)] text-[var(--color-bg)] p-8 sm:p-12 lg:p-16 overflow-hidden shadow-2xl border border-[var(--color-dark-stroke)]">
        {/* Reticles on dark container */}
        <div className="reticle-tl border-[var(--color-ice)]" />
        <div className="reticle-tr border-[var(--color-ice)]" />
        <div className="reticle-bl border-[var(--color-ice)]" />
        <div className="reticle-br border-[var(--color-ice)]" />

        {/* Ambient 3D background art */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-screen pointer-events-none"
          style={{ backgroundImage: "url('/images/ai-dark-sculpture.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-primary)]/90 to-transparent pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
          {/* Left Column: Heading, Subhead, CTA */}
          <div className="md:col-span-5 space-y-6">
            <span className="inline-block text-[10px] font-bold tracking-widest text-[var(--color-ice)] uppercase font-mono-tech">
              [ 03 — INTELLIGENT CAPABILITY ]
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              More Than<br />
              Just a List.
            </h2>

            <p className="text-sm text-[var(--color-ice)] leading-relaxed font-medium">
              Kompekan uses AI to make the competition journey easier, smarter, and more collaborative.
            </p>

            <button
              type="button"
              onClick={() => go("explore")}
              className="chamfer-btn px-8 py-3 bg-[var(--color-bg)] text-[var(--color-primary)] text-xs font-bold hover:bg-[var(--color-bg)] active:scale-95 transition-all shadow-md font-mono-tech"
            >
              EXPLORE FEATURES 
            </button>
          </div>

          {/* Right Column: 2x2 Feature Cards Grid */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {aiFeatures.map((feat, idx) => (
              <div
                key={idx}
                onClick={feat.action}
                className="p-6 bg-[var(--color-bg)]/5 border border-[var(--color-bg)]/10 backdrop-blur-md hover:bg-[var(--color-bg)]/10 hover:border-[var(--color-bg)]/20 transition-all cursor-pointer group flex flex-col justify-between relative"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] text-[var(--color-ice)] font-mono-tech font-bold">
                      {feat.code}
                    </span>
                    
                  </div>
                  <h3 className="text-base font-extrabold text-[var(--color-bg)] group-hover:text-[var(--color-ice)] transition-colors mb-1.5">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-[var(--color-ice)] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Modern Minimal Footer */}
      <footer className="pt-8 pb-12 border-t border-[var(--color-primary)]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--color-indigo)] font-mono-tech">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-sm text-[var(--color-primary)]">
            Lomba<span className="text-[var(--color-indigo)]">Lomba</span>.
          </span>
          <span>© 2026. ALL RIGHTS RESERVED.</span>
        </div>
        <div className="flex items-center gap-6">
          <button type="button" onClick={() => go("explore")} className="hover:text-[var(--color-primary)]">
            // COMPETITIONS
          </button>
          <button type="button" onClick={() => go("teams")} className="hover:text-[var(--color-primary)]">
            // TEAMMATES
          </button>
          <button type="button" onClick={onOpenUpload} className="hover:text-[var(--color-primary)]">
            // OCR EXTRACT
          </button>
        </div>
      </footer>
    </main>
  );
}
