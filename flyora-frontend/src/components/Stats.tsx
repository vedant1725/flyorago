import React, { useEffect, useRef, useState } from 'react';
import { Users, Globe, Package, Shield, ShieldCheck, KeyRound, PackageCheck } from 'lucide-react';

// ─── Custom Hooks ─────────────────────────────────────────────────────────────
function useInView(threshold = 0.15): [React.RefObject<HTMLDivElement>, boolean] {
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

const DESKTOP_STANDARDS = [
  {
    id: 'std-kyc',
    step: '01',
    title: 'KYC Verified Flyers',
    subtitle: 'Govt ID & live selfie verification before every trip.',
    icon: Users,
  },
  {
    id: 'std-escrow',
    step: '02',
    title: 'Escrow Protection',
    subtitle: 'Funds stay safely locked until parcel arrival.',
    icon: ShieldCheck,
  },
  {
    id: 'std-inspect',
    step: '03',
    title: 'Open Safety Check',
    subtitle: 'Unsealed content inspection prior to boarding.',
    icon: PackageCheck,
  },
  {
    id: 'std-otp',
    step: '04',
    title: '6-Digit OTP Release',
    subtitle: 'Payout unlocks only upon recipient PIN check.',
    icon: KeyRound,
  },
];

const MOBILE_PLATFORM_PILLARS = [
  {
    icon: Users,
    title: 'KYC Verified',
    subtitle: 'ID-checked users',
    color: '#0d9488',
  },
  {
    icon: Shield,
    title: 'Escrow Held',
    subtitle: 'Safe payments',
    color: '#4f46e5',
  },
  {
    icon: Package,
    title: 'OTP Lock',
    subtitle: 'Verified handover',
    color: '#0284c7',
  },
  {
    icon: Globe,
    title: 'Global Routes',
    subtitle: 'India & Worldwide',
    color: '#059669',
  },
];

const MOBILE_PLATFORM_PILLARS = [
  {
    icon: Users,
    title: 'KYC Verified',
    subtitle: 'ID-checked users',
    color: '#0d9488',
    bg: 'rgba(13,148,136,0.08)',
  },
  {
    icon: Shield,
    title: 'Escrow Held',
    subtitle: 'Safe payments',
    color: '#4f46e5',
    bg: 'rgba(79,70,229,0.08)',
  },
  {
    icon: Package,
    title: 'OTP Lock',
    subtitle: 'Verified handover',
    color: '#0284c7',
    bg: 'rgba(2,132,199,0.08)',
  },
  {
    icon: Globe,
    title: 'Global Routes',
    subtitle: 'India & Worldwide',
    color: '#059669',
    bg: 'rgba(5,150,105,0.08)',
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────
const Stats: React.FC = () => {
  const [sectionRef, inView] = useInView(0.12);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % DESKTOP_STANDARDS.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [isPaused]);

  return (
    <section
      ref={sectionRef}
      className="relative py-14 lg:py-24 overflow-hidden bg-white select-none"
      id="stats"
      aria-label="Flyorago platform standards"
    >
      {/* Subtle Clean Ambient Aura */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[360px] rounded-full bg-flyora-teal/5 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ── Section Header ── */}
        <div
          className="text-center mb-8 lg:mb-14"
          style={{
            opacity: inView ? 1 : 0,
            transform: inView ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.65s cubic-bezier(0.22,1,0.36,1)',
          }}
        >
          <div className="lg:hidden inline-flex items-center gap-2 mb-3.5">
            <span className="px-4 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-extrabold text-[10px] uppercase tracking-widest flex items-center gap-1.5 shadow-xs">
              <Shield size={12} className="text-flyora-teal" />
              PLATFORM STANDARDS
            </span>
          </div>

          <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-flyora-navy mb-2.5 tracking-tight">
            Designed for Safe Delivery
          </h2>
          <p className="text-xs sm:text-base text-slate-500 max-w-xl mx-auto font-normal">
            Every trip and shipment follows verified identity, escrow, and OTP handover rules.
          </p>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (lg:hidden): Plain Hairline Cross-Grid (Zero Card Boxes)
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="lg:hidden grid grid-cols-2 max-w-[420px] mx-auto border-y border-slate-200/75 divide-slate-200/75">
          {MOBILE_PLATFORM_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            const borderClasses = `${idx % 2 === 0 ? 'border-r border-slate-200/75' : ''} ${idx < 2 ? 'border-b border-slate-200/75' : ''}`;
            return (
              <div
                key={pillar.title}
                className={`py-5 px-3 text-center flex flex-col items-center justify-center ${borderClasses}`}
                style={{
                  opacity: inView ? 1 : 0,
                  transform: inView ? 'translateY(0)' : 'translateY(14px)',
                  transition: `all 0.5s cubic-bezier(0.16,1,0.3,1) ${idx * 70}ms`,
                }}
              >
                <Icon size={20} style={{ color: pillar.color }} className="mb-2" />
                <p className="text-sm font-black text-flyora-navy tracking-tight">{pillar.title}</p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">{pillar.subtitle}</p>
              </div>
            );
          })}
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden lg:block): Google / Meta Open Hairline Matrix
        ════════════════════════════════════════════════════════════════════════ */}
        <div
          className="hidden lg:block"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="relative border-y border-slate-200/80 bg-gradient-to-b from-white via-[#F9FCFC]/60 to-white">
            {/* Subtle Ambient Light Beam Tracing Top Hairline */}
            <div className="absolute top-0 left-0 right-0 h-[1.5px] overflow-hidden pointer-events-none">
              <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-flyora-teal/70 to-transparent animate-track-beam" />
            </div>

            <div className="grid grid-cols-4 divide-x divide-slate-200/80">
              {DESKTOP_STANDARDS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeIndex;

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                    className="group relative py-10 px-7 xl:px-9 cursor-pointer transition-colors duration-300"
                    style={{
                      opacity: inView ? 1 : 0,
                      transform: inView ? 'translateY(0)' : 'translateY(22px)',
                      transition: `opacity 0.6s cubic-bezier(0.22,1,0.36,1) ${idx * 85}ms, transform 0.6s cubic-bezier(0.22,1,0.36,1) ${idx * 85}ms`,
                    }}
                  >
                    {/* Active Smooth Top Bar Indicator */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-0 inset-x-0 h-[2.5px] bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                        }`}
                    />

                    {/* Subtle Wash on Active Column */}
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 bg-gradient-to-b from-teal-50/45 to-transparent transition-opacity duration-500 pointer-events-none ${isActive ? 'opacity-100' : 'opacity-0'
                        }`}
                    />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-6">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive
                              ? 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-[0_10px_24px_rgba(13,148,136,0.32)] -translate-y-0.5'
                              : 'bg-teal-50 text-flyora-teal'
                            }`}
                        >
                          <Icon size={20} strokeWidth={2.1} />
                        </div>

                        <span
                          className={`text-xs font-black tracking-widest tabular-nums transition-colors duration-300 ${isActive ? 'text-flyora-teal' : 'text-slate-300'
                            }`}
                        >
                          {item.step}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-flyora-navy tracking-tight mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-500 leading-relaxed font-normal">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clean Minimal Brand Footer Note (No Rainbow Pill / No Fake Ratings) */}
          <div
            className="mt-8 flex items-center justify-center gap-3 text-xs font-medium text-slate-500"
            style={{
              opacity: inView ? 1 : 0,
              transform: inView ? 'translateY(0)' : 'translateY(14px)',
              transition: 'all 0.65s cubic-bezier(0.22,1,0.36,1) 360ms',
            }}
          >
            <img
              src="/images/flyorago-header-icon.png"
              alt="Flyorago"
              className="w-5 h-5 object-contain"
            />
            <span>End-to-end KYC, escrow &amp; OTP verification built into every corridor.</span>
          </div>
        </div>
        </div>

      </div>
    </section>
  );
};

export default Stats;
