import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Plane, FileText, Gift, Briefcase } from 'lucide-react';

// ─── useInView Hook ───────────────────────────────────────────────────────────
function useInView(threshold = 0.12): [React.RefObject<HTMLDivElement>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView];
}

const USE_CASES = [
  {
    id: 'uc-docs',
    number: '01',
    title: 'Urgent Documents & Essentials',
    route: 'India → UK / Canada',
    note: 'Send official paperwork or personal essentials reliably through verified travelers.',
    tag: 'OTP Verified Handover',
    icon: FileText,
    image: '/images/hero-mob-traveler.jpg',
    imageAlt: 'Verified international traveler at sunlit airport terminal',
  },
  {
    id: 'uc-gifts',
    number: '02',
    title: 'Gifts & Family Care Packages',
    route: 'India → USA / UAE',
    note: 'Share festival gifts or home items across borders with open safety checks.',
    tag: 'Open Safety Inspection',
    icon: Gift,
    image: '/images/how-it-works-handover-branded.jpg',
    imageAlt: 'Verified Flyorago parcel handover in airport lounge',
  },
  {
    id: 'uc-baggage',
    number: '03',
    title: 'Spare Baggage Sharing',
    route: 'International Flights',
    note: 'Flyers turn unused luggage space into extra travel value with escrow release.',
    tag: 'Protected Escrow Payout',
    icon: Briefcase,
    image: '/images/hero-mob-flight.jpg',
    imageAlt: 'International airliner cruising across global route',
  },
];

const MOBILE_SPOTLIGHTS = [
  {
    title: 'Urgent Documents & Essentials',
    route: 'India ➔ UK / Canada',
    note: 'Send official paperwork or personal essentials reliably through verified travelers.',
    tag: 'OTP Verified Handover',
  },
  {
    title: 'Gifts & Family Care Packages',
    route: 'India ➔ USA / UAE',
    note: 'Share festival gifts or home items across borders with open safety checks.',
    tag: 'Open Safety Inspection',
  },
  {
    title: 'Spare Baggage Sharing',
    route: 'International Flights',
    note: 'Flyers turn unused luggage space into extra travel value with escrow release.',
    tag: 'Protected Escrow Payout',
  },
];

const CommunityTestimonials: React.FC = () => {
  const [sectionRef, inView] = useInView(0.1);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % USE_CASES.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activeSpotlight = USE_CASES[activeIdx];

  return (
    <section
      ref={sectionRef}
      className="relative py-14 lg:py-24 bg-[#F9FBFC] overflow-hidden select-none"
      id="testimonials"
      aria-label="Community Use Cases"
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] h-[360px] bg-flyora-teal/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ── Header ── */}
        <div
          className="text-center mb-8 lg:mb-14"
          style={{
            opacity: inView ? 1 : 0,
            transform: inView ? 'translateY(0)' : 'translateY(22px)',
            transition: 'all 0.65s cubic-bezier(0.22,1,0.36,1)',
          }}
        >
          {/* Mobile Badge Only */}
          <div className="lg:hidden inline-flex items-center gap-2 mb-3.5">
            <span className="px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200/70 text-flyora-teal-dark font-extrabold text-[10px] uppercase tracking-widest flex items-center gap-1.5 shadow-xs">
              <Sparkles size={12} className="text-flyora-teal" />
              COMMUNITY &amp; USE CASES
            </span>
          </div>

          {/* Title (Unified Navy + Flyorago Teal, Zero Clashing Purple) */}
          <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-flyora-navy mb-3 leading-tight tracking-tight">
            Trusted by Travellers.{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Loved by Senders.
            </span>
          </h2>

          <p className="text-xs sm:text-base text-slate-500 max-w-2xl mx-auto leading-relaxed font-normal">
            Built for safe personal parcels, urgent documents, and verified luggage sharing across flights.
          </p>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (lg:hidden): Sweeping Box-Free Editorial Use-Case Spotlight
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="lg:hidden max-w-[440px] mx-auto px-1">
          <div
            key={activeSpotlight.title}
            className="animate-fade-in-fast py-4 border-y border-slate-200/75 text-center"
          >
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-flyora-teal-dark uppercase tracking-widest mb-2">
              <Plane size={12} className="text-flyora-teal" />
              <span>{activeSpotlight.route}</span>
              <span className="text-slate-300">•</span>
              <span>{activeSpotlight.tag}</span>
            </div>
            <h3 className="text-xl font-black text-flyora-navy tracking-tight mb-2">
              {activeSpotlight.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
              {activeSpotlight.note}
            </p>
          </div>

          {/* Minimal Dot Switcher */}
          <div className="flex items-center justify-center gap-2 mt-4">
            {USE_CASES.map((item, idx) => (
              <button
                key={item.title}
                type="button"
                onClick={() => setActiveIdx(idx)}
                aria-label={`View ${item.title}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  activeIdx === idx
                    ? 'w-7 bg-flyora-teal'
                    : 'w-1.5 bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden lg:grid): Google / Microsoft Editorial Use-Case Showcase
        ════════════════════════════════════════════════════════════════════════ */}
        <div
          className="hidden lg:grid grid-cols-12 gap-12 items-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            opacity: inView ? 1 : 0,
            transform: inView ? 'translateY(0)' : 'translateY(24px)',
          }}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Left Column (5 cols): Open Hairline Use-Case Rail */}
          <div className="col-span-5 divide-y divide-slate-200/80 border-y border-slate-200/80">
            {USE_CASES.map((item, idx) => {
              const isSelected = idx === activeIdx;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                  className="group relative w-full text-left py-6 pl-5 pr-2 transition-colors focus:outline-none"
                >
                  {/* Animated Vertical Active Teal Beam */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-full bg-gradient-to-b from-[#0F766E] to-[#14B8A6] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isSelected ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                    }`}
                  />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`text-xs font-black tracking-widest transition-colors ${
                          isSelected ? 'text-flyora-teal' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      >
                        {item.number}
                      </span>
                      <h3
                        className={`text-lg font-extrabold tracking-tight transition-colors ${
                          isSelected ? 'text-flyora-navy' : 'text-slate-500 group-hover:text-flyora-navy'
                        }`}
                      >
                        {item.title}
                      </h3>
                    </div>

                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                        isSelected
                          ? 'bg-teal-50 text-flyora-teal'
                          : 'bg-slate-100/80 text-slate-400 group-hover:text-slate-600'
                      }`}
                    >
                      <Icon size={16} strokeWidth={2.1} />
                    </div>
                  </div>

                  {/* Smooth Expand Detail */}
                  <div
                    className={`grid transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isSelected ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0 mt-0'
                    }`}
                  >
                    <div className="overflow-hidden pl-7">
                      <p className="text-sm text-slate-600 leading-relaxed font-normal">
                        {item.note}
                      </p>
                      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-flyora-teal-dark">
                        {item.route} · {item.tag}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column (7 cols): Pure Photographic Stage (Zero Cluttered Overlays) */}
          <div className="col-span-7">
            <div className="relative h-[400px] xl:h-[430px] w-full rounded-[28px] overflow-hidden shadow-[0_24px_70px_-18px_rgba(10,22,40,0.14)] border border-white bg-slate-100">
              {USE_CASES.map((item, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <img
                    key={item.id}
                    src={item.image}
                    alt={item.imageAlt}
                    loading="eager"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-cover object-center will-change-transform transition-all duration-700 ease-out ${
                      isSelected ? 'opacity-100 scale-[1.03]' : 'opacity-0 scale-100 pointer-events-none'
                    }`}
                  />
                );
              })}
            </div>

            {/* External Dot Controls Below Photo */}
            <div className="mt-4 flex items-center justify-center gap-2">
              {USE_CASES.map((item, idx) => (
                <button
                  key={`desk-dot-${item.id}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`View ${item.title}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    activeIdx === idx
                      ? 'w-8 bg-flyora-teal'
                      : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};

export default CommunityTestimonials;
