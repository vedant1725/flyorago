import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, ShieldCheck, Plane, CheckCircle2,
  ArrowRight, Sparkles, Lock, Globe, Check, Pause, Play
} from 'lucide-react';

import MobileLogisticsFlow from './MobileLogisticsFlow';

interface WorkflowStep {
  id: number;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  icon: React.ElementType;
  metric: string;
  metricLabel: string;
  highlights: string[];
}

const STEPS: WorkflowStep[] = [
  {
    id: 1,
    number: '01',
    title: 'Match Trip or Package',
    subtitle: 'Smart AI Courier Matching',
    description: 'Post your verified itinerary or shipment details in under 2 minutes. Our algorithmic engine pairs senders with vetted flyers headed to the exact destination.',
    badge: 'Instant Matching',
    icon: Search,
    metric: '2 Min',
    metricLabel: 'Average Match Time',
    highlights: ['Vetted passenger itineraries', 'Autonomous routing checks', 'Instant mutual notification'],
  },
  {
    id: 2,
    number: '02',
    title: 'Escrow Vault Payment',
    subtitle: 'Institutional-Grade Security',
    description: 'Confirm the booking with total peace of mind. Payout funds are vaulted in a secure bank escrow account and only released when delivery is completed.',
    badge: '100% Escrow Protection',
    icon: Lock,
    metric: '$0 Loss',
    metricLabel: 'Financial Guarantee',
    highlights: ['Multi-currency supported', 'Zero fraud chargeback risk', 'Automated dispute arbitration'],
  },
  {
    id: 3,
    number: '03',
    title: 'Secure Handover & Transit',
    subtitle: 'Aviation Compliance & Inspection',
    description: 'The traveler and sender meet for an unsealed item safety check. The verified flyer carries the package in their dedicated baggage allowance with real-time milestones.',
    badge: 'KYC & Aviation Compliant',
    icon: Plane,
    metric: '100%',
    metricLabel: 'KYC Verified Flyers',
    highlights: ['Open-box item inspection', 'Aviation customs compliant', 'Milestone departure alerts'],
  },
  {
    id: 4,
    number: '04',
    title: 'OTP Handover & Instant Payout',
    subtitle: 'Two-Factor Recipient Verification',
    description: 'The recipient validates package receipt using a secure 6-digit dynamic OTP. Once entered, the escrow vault immediately unlocks payment directly to the flyer.',
    badge: 'Automated Settlement',
    icon: CheckCircle2,
    metric: '99.8%',
    metricLabel: 'Successful Deliveries',
    highlights: ['Dynamic 6-digit OTP code', 'Instant automated payout', 'Verified bilateral feedback'],
  },
];

const HowItWorks: React.FC = () => {
  const [activeStep, setActiveStep] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const autoPlayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const STEP_DURATION = 6000; // 6 seconds per step for clean digestion

  // Progress counter and auto-advance
  useEffect(() => {
    if (!isAutoPlaying) {
      setProgress(100);
      return;
    }

    setProgress(0);
    const intervalTime = 50;
    const increment = (intervalTime / STEP_DURATION) * 100;

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          return 100;
        }
        return prev + increment;
      });
    }, intervalTime);

    autoPlayRef.current = setTimeout(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, STEP_DURATION);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      if (autoPlayRef.current) clearTimeout(autoPlayRef.current);
    };
  }, [activeStep, isAutoPlaying]);

  const handleStepSelect = (index: number) => {
    setActiveStep(index);
    setIsAutoPlaying(false);
  };

  const current = STEPS[activeStep];

  const MOBILE_STEPS = [
    {
      label: '01 Match',
      title: 'Match Trip or Parcel',
      desc: 'Post your trip or shipment and connect with a verified flyer on the same route.',
      checks: ['Verified travel itineraries', 'Mutual request approval'],
    },
    {
      label: '02 Escrow',
      title: 'Pay Safely in Escrow',
      desc: 'Your payment stays protected in escrow and is only released after delivery.',
      checks: ['Held securely until arrival', 'Protected for both parties'],
    },
    {
      label: '03 Transit',
      title: 'Inspect & Carry Safely',
      desc: 'Meet for an open-box safety check before carrying the item on the flight.',
      checks: ['Unsealed item check', 'Compliance with flight rules'],
    },
    {
      label: '04 OTP',
      title: 'OTP Confirm & Payout',
      desc: 'The receiver enters a 6-digit OTP code at handover to unlock instant payout.',
      checks: ['6-digit OTP confirmation', 'Direct wallet settlement'],
    },
  ];

  return (
    <section
      className="relative py-14 lg:py-28 bg-[#FBFDFE] border-y border-slate-200/60 overflow-hidden select-none"
      id="how-it-works"
      aria-label="How Flyorago Works"
    >
      {/* ─── Architectural Grid Background (MNC Clean Look) ─── */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-35 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-flyora-teal/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ─── Section Header (Editorial, No Pill Clutter) ─── */}
        <div className="text-center max-w-3xl mx-auto mb-8 lg:mb-16">
          <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-flyora-navy tracking-tight leading-[1.16] mb-3">
            How Flyorago Works
          </h2>

          <p className="text-slate-500 text-xs sm:text-base leading-relaxed font-normal max-w-xl mx-auto">
            Match with verified flyers, pay safely via escrow, and confirm delivery with OTP.
          </p>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (lg:hidden): Box-Free Scroll 3D Parcel + Open Timeline
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="lg:hidden">
          <MobileLogisticsFlow />

          {/* Open Apple/Google-Style Hairline Timeline (Zero Boxes) */}
          <div className="max-w-[440px] mx-auto mt-2 divide-y divide-slate-200/70 border-t border-b border-slate-200/70">
            {MOBILE_STEPS.map((st, idx) => {
              const isSelected = activeStep === idx;
              return (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => handleStepSelect(idx)}
                  className="w-full text-left py-4 px-1 relative transition-colors focus:outline-none"
                >
                  {/* Active Left Accent Hairline */}
                  <span
                    className={`absolute left-0 top-3 bottom-3 w-[2.5px] rounded-full transition-all duration-300 ${
                      isSelected ? 'bg-flyora-teal opacity-100' : 'opacity-0'
                    }`}
                  />

                  <div className={`pl-3.5 transition-all duration-300`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-black tracking-widest ${
                            isSelected ? 'text-flyora-teal' : 'text-slate-400'
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        <h3
                          className={`text-[15px] font-extrabold tracking-tight transition-colors ${
                            isSelected ? 'text-flyora-navy' : 'text-slate-500'
                          }`}
                        >
                          {st.title}
                        </h3>
                      </div>

                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isSelected ? 'text-flyora-teal-dark' : 'text-slate-400'
                        }`}
                      >
                        {st.label.split(' ')[1]}
                      </span>
                    </div>

                    {/* Smooth Collapsible Open Detail */}
                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        isSelected ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="text-xs text-slate-600 leading-relaxed pl-7">
                          {st.desc}
                        </p>
                        {/* Subtle Animated Underline Progress */}
                        <div className="ml-7 mt-2.5 h-[2px] w-28 bg-slate-200/70 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-flyora-teal transition-all ease-linear"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="max-w-[440px] mx-auto mt-5 flex justify-center">
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-flyora-teal hover:text-flyora-navy transition-colors"
            >
              <span>Read full walkthrough</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden lg:block): Apple / Stripe Editorial Product Showcase
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="hidden lg:block">
          <div className="grid grid-cols-12 gap-12 xl:gap-16 items-center">

            {/* ── Left Column: Open Architectural Vertical Stepper (Zero Box Clutter) ── */}
            <div className="col-span-5 flex flex-col justify-between">
              <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
                {STEPS.map((step, idx) => {
                  const isCurrent = activeStep === idx;
                  const isCompleted = activeStep > idx;
                  const StepIcon = step.icon;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => handleStepSelect(idx)}
                      className="group relative w-full text-left py-5 pl-5 pr-2 transition-colors focus:outline-none"
                    >
                      {/* Animated Left Vertical Accent Bar */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isCurrent
                            ? 'bg-gradient-to-b from-[#0F766E] to-[#14B8A6] opacity-100 scale-y-100'
                            : 'bg-slate-300 opacity-0 scale-y-50'
                        }`}
                      />

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`text-xs font-black tracking-widest transition-colors duration-300 ${
                              isCurrent
                                ? 'text-flyora-teal'
                                : isCompleted
                                ? 'text-flyora-teal/70'
                                : 'text-slate-400 group-hover:text-slate-600'
                            }`}
                          >
                            {step.number}
                          </span>
                          <h3
                            className={`text-lg font-extrabold tracking-tight transition-colors duration-300 truncate ${
                              isCurrent
                                ? 'text-flyora-navy'
                                : 'text-slate-500 group-hover:text-flyora-navy'
                            }`}
                          >
                            {step.title}
                          </h3>
                        </div>

                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300 ${
                            isCurrent
                              ? 'bg-teal-50 text-flyora-teal shadow-xs scale-105'
                              : isCompleted
                              ? 'bg-teal-50/70 text-flyora-teal/80'
                              : 'bg-slate-100/80 text-slate-400 group-hover:text-slate-600'
                          }`}
                        >
                          {isCompleted ? (
                            <Check size={14} strokeWidth={2.6} />
                          ) : (
                            <StepIcon size={15} strokeWidth={2.2} />
                          )}
                        </span>
                      </div>

                      {/* Smooth Accordion Expand */}
                      <div
                        className={`grid transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isCurrent ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0 mt-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="text-[14px] text-slate-600 leading-relaxed font-normal pr-2">
                            {step.description}
                          </p>

                          <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5">
                            {step.highlights.map((item, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                              >
                                <Check size={12} strokeWidth={2.8} className="text-flyora-teal flex-shrink-0" />
                                <span>{item}</span>
                              </span>
                            ))}
                          </div>

                          {/* Sleek Progress Track */}
                          <div className="mt-4 h-[2px] w-full bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all ease-linear"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Clean CTA & Minimal Stepper Controls */}
              <div className="mt-7 flex items-center justify-between gap-4">
                <Link
                  to="/how-it-works"
                  className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white text-sm font-bold shadow-[0_10px_26px_-6px_rgba(13,148,136,0.45)] hover:shadow-[0_14px_32px_-6px_rgba(13,148,136,0.58)] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300"
                >
                  <span>Read Full Guide</span>
                  <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform duration-300" />
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAutoPlaying(!isAutoPlaying)}
                    aria-label={isAutoPlaying ? 'Pause walkthrough' : 'Resume walkthrough'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-200/90 bg-white text-xs font-semibold text-slate-500 hover:border-flyora-teal/50 hover:text-flyora-teal transition-colors"
                  >
                    {isAutoPlaying ? <Pause size={12} /> : <Play size={12} />}
                    <span>{isAutoPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStepSelect((activeStep - 1 + STEPS.length) % STEPS.length)}
                      aria-label="Previous step"
                      className="w-8 h-8 rounded-full border border-slate-200/90 bg-white flex items-center justify-center text-slate-600 hover:border-flyora-teal/50 hover:text-flyora-teal transition-colors text-xs"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepSelect((activeStep + 1) % STEPS.length)}
                      aria-label="Next step"
                      className="w-8 h-8 rounded-full border border-slate-200/90 bg-white flex items-center justify-center text-slate-600 hover:border-flyora-teal/50 hover:text-flyora-teal transition-colors text-xs"
                    >
                      →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Right Column: Studio Branded Editorial Stage with Original Logo & Layered Motion ── */}
            <div className="col-span-7">
              <div className="relative h-[520px] xl:h-[550px] w-full rounded-[28px] overflow-hidden bg-[#EEF6F7] shadow-[0_28px_80px_-18px_rgba(10,22,40,0.16)] border border-white">

                {/* Scene 01 — Editorial Traveler + Live Corridor Flight Arc */}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ease-out ${
                    activeStep === 0
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <img
                    src="/images/hero-mob-traveler.jpg"
                    alt="Verified Flyorago international traveler at airport terminal"
                    loading="eager"
                    decoding="async"
                    className={`w-full h-full object-cover object-center will-change-transform transition-transform duration-[6000ms] ease-out ${
                      activeStep === 0 ? 'scale-[1.04]' : 'scale-100'
                    }`}
                  />
                  {/* Subtle Animated Route Telemetry Curve Over Airport Glass */}
                  <svg
                    className="absolute inset-x-0 top-14 w-full h-36 pointer-events-none opacity-85"
                    viewBox="0 0 680 140"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 80 106 Q 340 16 600 76"
                      stroke="#0D9488"
                      strokeWidth="2.2"
                      strokeDasharray="6 6"
                      className="route-path"
                    />
                    <circle cx="80" cy="106" r="5" fill="#0D9488" />
                    <circle cx="600" cy="76" r="5" fill="#14B8A6" />
                  </svg>
                </div>

                {/* Scene 02 — Original Branded 3D Parcel in Studio Escrow Orbit */}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ease-out flex items-center justify-center ${
                    activeStep === 1
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(20,184,166,0.16),rgba(241,248,249,0.96)_62%,#E5F1F3_100%)]" />
                  {/* Concentric Orbital Hairline Rings */}
                  <div className="relative flex items-center justify-center -mt-10">
                    <div className="w-[320px] h-[320px] rounded-full border border-dashed border-flyora-teal/30 animate-[spin_28s_linear_infinite]" />
                    <div className="absolute w-[240px] h-[240px] rounded-full border border-teal-500/20 animate-[spin_20s_linear_infinite_reverse]" />
                    <div className="absolute w-44 h-44 rounded-full bg-flyora-teal/15 blur-2xl animate-pulse" />
                    <img
                      src="/images/flyorago-parcel-3d.png"
                      alt="Flyorago escrow-protected branded parcel"
                      loading="eager"
                      decoding="async"
                      className="relative w-52 h-52 object-contain drop-shadow-[0_24px_34px_rgba(10,22,40,0.20)] animate-float-slow"
                    />
                  </div>
                </div>

                {/* Scene 03 — Sunlit Air Corridor (Single Realistic Jet + Animated Flight Arc) */}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ease-out ${
                    activeStep === 2
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <img
                    src="/images/hero-mob-flight.jpg"
                    alt="International flight cruising above sunlit clouds"
                    loading="eager"
                    decoding="async"
                    className={`w-full h-full object-cover object-center will-change-transform transition-transform duration-[6000ms] ease-out ${
                      activeStep === 2 ? 'scale-[1.04]' : 'scale-100'
                    }`}
                  />
                  {/* Clean Animated Sky Corridor Trail Behind Aircraft */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
                    viewBox="0 0 680 540"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 590 250 Q 410 315 95 365"
                      stroke="#14B8A6"
                      strokeWidth="2.2"
                      strokeDasharray="7 7"
                      className="route-path"
                    />
                    <circle cx="95" cy="365" r="4.5" fill="#0D9488" />
                  </svg>
                </div>

                {/* Scene 04 — Authentic Airport Handover with Branded Flyorago Parcel Label */}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ease-out ${
                    activeStep === 3
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <img
                    src="/images/how-it-works-handover-branded.jpg"
                    alt="Traveler and recipient completing verified Flyorago parcel handover"
                    loading="eager"
                    decoding="async"
                    className={`w-full h-full object-cover object-center will-change-transform transition-transform duration-[6000ms] ease-out ${
                      activeStep === 3 ? 'scale-[1.04]' : 'scale-100'
                    }`}
                  />
                </div>

                {/* Top-Left Official Branded Glass Pill (Exact Original Logo) */}
                <div className="absolute top-5 left-5 z-20 inline-flex items-center gap-2.5 bg-white/92 backdrop-blur-md px-3.5 py-2 rounded-full shadow-[0_8px_24px_rgba(10,22,40,0.08)] border border-white">
                  <img
                    src="/images/flyorago_admin_logo_cropped.png"
                    alt="Flyorago"
                    className="h-5 w-auto object-contain"
                  />
                </div>

                {/* Top-Right Clean Frosted Phase Pill */}
                <div className="absolute top-5 right-5 z-20 inline-flex items-center gap-2 bg-white/92 backdrop-blur-md text-flyora-navy px-3.5 py-1.5 rounded-full border border-white shadow-[0_8px_24px_rgba(10,22,40,0.08)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-flyora-teal animate-pulse" />
                  <span className="text-[11px] font-extrabold tracking-wider uppercase text-flyora-navy">
                    Step {current.number} · {current.badge}
                  </span>
                </div>

                {/* Bottom Luminous Frosted Glass Bar (Clean Apple / Stripe Style, Zero Dark Scrim Sludge) */}
                <div className="absolute inset-x-5 bottom-5 z-20 rounded-2xl bg-white/88 backdrop-blur-xl border border-white/95 shadow-[0_14px_38px_rgba(10,22,40,0.12)] px-6 py-4">
                  <div className="flex items-center justify-between gap-6">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-widest text-flyora-teal mb-0.5">
                        {current.subtitle}
                      </p>
                      <h4 className="text-lg xl:text-xl font-black text-flyora-navy tracking-tight">
                        {current.title}
                      </h4>
                    </div>

                    {/* Interactive Stage Dots / Step Selector */}
                    <div className="flex items-center gap-2">
                      {STEPS.map((st, i) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleStepSelect(i)}
                          aria-label={`Jump to step ${st.number}`}
                          className={`h-2 rounded-full transition-all duration-300 ${
                            activeStep === i
                              ? 'w-8 bg-flyora-teal'
                              : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* ─── Clean Architectural Trust Strip (Borderless, Zero Card Clutter) ─── */}
          <div className="mt-16 pt-8 border-t border-slate-200/75 grid grid-cols-4 gap-8">
            {[
              { label: 'Bank-Grade Escrow', desc: 'Zero payout before verified delivery', icon: Lock },
              { label: 'Biometric KYC Check', desc: '100% ID-verified travelers & senders', icon: ShieldCheck },
              { label: 'Global Corridors', desc: 'Connecting India, US, UK, Canada & UAE', icon: Globe },
              { label: '24/7 Priority Support', desc: 'Live dispatch team always on standby', icon: Sparkles },
            ].map((item, idx) => {
              const PillarIcon = item.icon;
              return (
                <div key={idx} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-teal-50/90 flex items-center justify-center text-flyora-teal flex-shrink-0 mt-0.5">
                    <PillarIcon size={15} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-flyora-navy tracking-tight">{item.label}</h4>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </section>
  );
};

export default HowItWorks;
