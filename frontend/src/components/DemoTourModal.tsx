import { CheckCircle2, Play, Sparkles, Users, X } from "lucide-react";
import { useState } from "react";

interface DemoTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartExploring: () => void;
}

export function DemoTourModal({ isOpen, onClose, onStartExploring }: DemoTourModalProps) {
  const [activeStep, setActiveStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    {
      title: "1. Upload & AI Poster Extraction",
      desc: "Drop any competition poster or pamphlet image. Our OCR and multimodal AI automatically extracts deadlines, team size constraints, and university eligibility rules.",
      tag: "INSTANT ACCURACY",
      icon: Sparkles,
      image: "/images/hero-capsule.jpg",
    },
    {
      title: "2. Grounded AI Guidance",
      desc: "Ask specific questions about deliverables, judging rubrics, or proposal themes. The AI assistant cites verified sources and prevents rule hallucinations.",
      tag: "SOURCE-GROUNDED RAG",
      icon: CheckCircle2,
      image: "/images/poster-ai-sustainable.jpg",
    },
    {
      title: "3. Rule-Compliant Teammate Matching",
      desc: "Connect with students whose skill sets complement yours. Hard campus eligibility rules are verified before invitations can be dispatched.",
      tag: "ELIGIBILITY CHECKED",
      icon: Users,
      image: "/images/how-it-works-ribbon.jpg",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-primary)]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-[var(--color-bg)] rounded-3xl overflow-hidden shadow-2xl border border-[var(--color-ice)] flex flex-col">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-ice)] bg-[var(--color-bg)]/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--color-bg)] text-[var(--color-primary)] flex items-center justify-center">
              <Play size={14} className="fill-current ml-0.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-primary)]">LombaKuy Feature Tour</h3>
              <p className="text-[11px] text-[var(--color-indigo)]">How our AI platform powers your competition journey</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[var(--color-bg)] border border-[var(--color-ice)] hover:bg-[var(--color-bg)] flex items-center justify-center text-[var(--color-primary)]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Media Preview Box */}
        <div className="relative h-64 bg-[var(--color-primary)] overflow-hidden flex items-center justify-center">
          <img
            src={steps[activeStep].image}
            alt={steps[activeStep].title}
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
          <span className="absolute top-4 left-4 bg-[var(--color-bg)]/20 backdrop-blur-md text-[var(--color-bg)] text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider border border-[var(--color-bg)]/20">
            {steps[activeStep].tag}
          </span>
        </div>

        {/* Step Details */}
        <div className="p-6">
          <div className="flex gap-2 mb-4">
            {steps.map((_, i) => (
              <button
                type="button"
                key={i}
                onClick={() => setActiveStep(i)}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  activeStep === i ? "bg-[var(--color-primary)]" : "bg-[var(--color-bg)]"
                }`}
              />
            ))}
          </div>

          <h4 className="text-lg font-bold text-[var(--color-primary)] mb-1">
            {steps[activeStep].title}
          </h4>
          <p className="text-xs text-[var(--color-indigo)] leading-relaxed mb-6">
            {steps[activeStep].desc}
          </p>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--color-ice)]">
            <button
              type="button"
              disabled={activeStep === 0}
              onClick={() => setActiveStep(activeStep - 1)}
              className="text-xs font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-40"
            >
              Previous
            </button>

            {activeStep < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveStep(activeStep + 1)}
                className="px-5 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold hover:bg-[var(--color-primary-hover)]"
              >
                Next Step 
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartExploring();
                }}
                className="px-5 py-2 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-xs font-bold hover:bg-[var(--color-primary)] shadow-sm"
              >
                Start Exploring Competitions 
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
