import React, { useState, useEffect, useRef } from 'react';
import { SectionSantaGiftDrop } from './SectionSantaGiftDrop';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Lock, PackageCheck,
  Plane, UserCheck, Check, ArrowRight
} from 'lucide-react';

import MobilePlaneScrollFly from './MobilePlaneScrollFly';
import { useInViewReveal } from '../hooks/useElementScrollProgress';

const DESKTOP_PILLARS = [
  {
    icon: UserCheck,
    title: 'KYC Verified Travellers',
    desc: 'Govt ID and live selfie verification required before accepting parcels.',
  },
  {
    icon: Lock,
    title: 'Escrow Protected Vault',
    desc: 'Payment stays locked securely until confirmed delivery.',
  },
  {
    icon: PackageCheck,
    title: 'Open Safety Check',
    desc: 'Unsealed visual check at handover ensures flight compliance.',
  },
  {
    icon: Check,
    title: '6-Digit OTP Release',
    desc: 'Payout unlocks only when the right receiver confirms the OTP.',
  },
];

const DESKTOP_PROTOCOL = [
  {
    step: '01',
    label: 'KYC',
    title: 'Identity Verified',
    summary: 'Passport & biometric check approved',
    icon: UserCheck,
  },
  {
    step: '02',
    label: 'Escrow',
    title: 'Payment Locked',
    summary: 'Funds held securely until arrival',
    icon: Lock,
  },
  {
    step: '03',
    label: 'Transit',
    title: 'Checked & In Flight',
    summary: 'Open-box verified carry-on transit',
    icon: Plane,
  },
  {
    step: '04',
    label: 'OTP',
    title: 'Confirmed & Paid',
    summary: '6-digit PIN releases instant payout',
    icon: ShieldCheck,
  },
];

const MOBILE_TRUST_CARDS = [
  {
    icon: UserCheck,
    title: 'KYC Verified Flyers',
    desc: 'Govt ID & selfie checked before accepting parcels.',
  },
  {
    icon: Lock,
    title: 'Escrow Protected',
    desc: 'Payment stays safe until delivery is confirmed.',
  },
  {
    icon: PackageCheck,
    title: 'Open Safety Check',
    desc: 'Unsealed inspection before every flight handover.',
  },
  {
    icon: Check,
    title: '6-Digit OTP Lock',
    desc: 'Released only when the right receiver verifies OTP.',
  },
];

const WhyChoose: React.FC = () => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const mobileTrustRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const mobileInView = useInViewReveal(mobileTrustRef, 0.12);
  const desktopInView = useInViewReveal(desktopRef, 0.12);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % DESKTOP_PROTOCOL.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activeProtocol = DESKTOP_PROTOCOL[activeStepIndex];
  const ActiveIcon = activeProtocol.icon;

  return (
    <section
      className="relative py-14 lg:py-24 bg-[#F8FAFC] border-b border-slate-200/60 overflow-hidden select-none"
      id="why-choose"
      aria-label="Why Choose Flyorago"
    >
      {/* Background Architectural Grid Accent */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 relative z-10">

        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-start gap-6 lg:gap-10 mb-6 lg:mb-14 px-1">
          <div className="max-w-3xl mx-auto lg:mx-0 text-center lg:text-left">
            <div className="lg:hidden inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-teal-200/80 shadow-xs mb-3">
              <span className="w-2 h-2 rounded-full bg-flyora-teal animate-pulse" />
              <span className="text-[11px] font-bold text-flyora-teal-dark tracking-wide uppercase">
                Trust & Safety
              </span>
            </div>

            <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-flyora-navy tracking-tight leading-[1.16] mb-2.5">
              Built on Trust. Designed for Speed.
            </h2>

            <p className="text-slate-500 text-xs sm:text-base leading-relaxed font-normal max-w-xl mx-auto lg:mx-0">
              Verified travelers, escrow protection, and OTP delivery across global routes.
            </p>
          </div>

          <SectionSantaGiftDrop className="lg:mr-8" />
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (lg:hidden): Upright Scroll 3D Airplane + Balanced Open Features
        ════════════════════════════════════════════════════════════════════════ */}
        <div ref={mobileTrustRef} className="lg:hidden max-w-[440px] mx-auto">
          <MobilePlaneScrollFly />

          {/* Balanced, Well-Padded Open Editorial Trust Grid (Zero Box Clutter, Zero Edge Touch) */}
          <div className="px-3 sm:px-4 pt-5 pb-2 grid grid-cols-2 gap-x-6 gap-y-7 border-t border-slate-200/70">
            {MOBILE_TRUST_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={idx}
                  className="flex flex-col items-start transition-all duration-700 ease-out"
                  style={{
                    opacity: mobileInView ? 1 : 0,
                    transform: mobileInView ? 'translateY(0)' : 'translateY(18px)',
                    transitionDelay: `${idx * 90}ms`,
                  }}
                >
                  <div className="w-8 h-8 rounded-full bg-teal-50/90 flex items-center justify-center text-flyora-teal mb-2.5">
                    <Icon size={16} strokeWidth={2.2} />
                  </div>
                  <h3 className="text-[13.5px] font-extrabold text-flyora-navy leading-snug mb-1">
                    {card.title}
                  </h3>
                  <p className="text-[11.5px] text-slate-500 leading-relaxed font-normal">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden lg:grid): Google / Meta Open Architectural Trust UI
        ════════════════════════════════════════════════════════════════════════ */}
        <div
          ref={desktopRef}
          className="hidden lg:grid grid-cols-12 gap-12 xl:gap-16 items-center"
        >
          {/* Left Column: Open 2x2 Architectural Pillars (Zero Card Boxes, Zero Filler Text) */}
          <div className="col-span-6">
            <div className="grid grid-cols-2 gap-x-10 gap-y-10 py-6 border-y border-slate-200/80">
              {DESKTOP_PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="group transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      opacity: desktopInView ? 1 : 0,
                      transform: desktopInView ? 'translateY(0)' : 'translateY(20px)',
                      transitionDelay: `${idx * 85}ms`,
                    }}
                  >
                    <div className="w-10 h-10 rounded-full bg-teal-50 text-flyora-teal flex items-center justify-center mb-4 group-hover:bg-flyora-teal group-hover:text-white group-hover:scale-105 transition-all duration-300 shadow-xs">
                      <Icon size={18} strokeWidth={2.2} />
                    </div>
                    <h3 className="text-base font-extrabold text-flyora-navy tracking-tight mb-1.5">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-slate-500 leading-relaxed font-normal">
                      {pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 flex items-center gap-6">
              <Link
                to="/safety"
                className="group inline-flex items-center gap-2 text-sm font-bold text-flyora-teal hover:text-flyora-navy transition-colors"
              >
                <span>Explore safety &amp; escrow standards</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform duration-300" />
              </Link>
            </div>
          </div>

          {/* Right Column: Clean Interactive Trust Flow Stage (Google / Stripe Aesthetic) */}
          <div
            className="col-span-6"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div className="relative rounded-[28px] bg-gradient-to-br from-[#F1F9F9] via-white to-[#EAF4F6] p-8 xl:p-10 shadow-[0_24px_70px_-18px_rgba(10,22,40,0.12)] border border-white overflow-hidden">
              {/* Subtle Ambient Aura */}
              <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-flyora-teal/10 blur-3xl pointer-events-none" />

              {/* Top Official Logo Header */}
              <div className="relative z-10 flex items-center justify-between mb-8">
                <img
                  src="/images/flyorago_admin_logo_cropped.png"
                  alt="Flyorago"
                  className="h-5 w-auto object-contain"
                />
                <span className="text-[11px] font-bold tracking-widest uppercase text-flyora-teal">
                  0{activeStepIndex + 1} / 0{DESKTOP_PROTOCOL.length}
                </span>
              </div>

              {/* Smooth Animated Interactive 4-Node Rail */}
              <div className="relative z-10 mb-8 px-2">
                {/* Track Line Background + Animated Fill */}
                <div className="absolute top-5 left-8 right-8 h-[2px] bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      width: `${(activeStepIndex / (DESKTOP_PROTOCOL.length - 1)) * 100}%`,
                    }}
                  />
                </div>

                <div className="relative grid grid-cols-4 gap-2">
                  {DESKTOP_PROTOCOL.map((item, idx) => {
                    const NodeIcon = item.icon;
                    const isActive = idx === activeStepIndex;
                    const isPassed = idx < activeStepIndex;

                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => setActiveStepIndex(idx)}
                        className="flex flex-col items-center text-center group focus:outline-none"
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                            isActive
                              ? 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-[0_8px_22px_rgba(13,148,136,0.4)] scale-110 ring-4 ring-teal-500/15'
                              : isPassed
                              ? 'bg-teal-50 text-flyora-teal border border-teal-200'
                              : 'bg-white text-slate-400 border border-slate-200 group-hover:border-flyora-teal/40'
                          }`}
                        >
                          <NodeIcon size={16} strokeWidth={2.2} />
                        </div>
                        <span
                          className={`mt-2.5 text-xs font-extrabold tracking-tight transition-colors ${
                            isActive ? 'text-flyora-navy' : 'text-slate-400 group-hover:text-slate-600'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Smooth Active Protocol Spotlight Card */}
              <div className="relative z-10 rounded-2xl bg-white/95 border border-slate-100 shadow-[0_10px_30px_-10px_rgba(10,22,40,0.08)] p-6 flex items-center justify-between gap-6">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center flex-shrink-0 shadow-sm transition-all duration-300">
                    <ActiveIcon size={22} strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-flyora-navy tracking-tight">
                      {activeProtocol.title}
                    </h3>
                    <p className="text-sm text-slate-500 font-normal mt-0.5 truncate">
                      {activeProtocol.summary}
                    </p>
                  </div>
                </div>

                {/* Subtle Live Visual Micro-Graphic (3D Parcel or OTP Pulse) */}
                {activeStepIndex === 3 ? (
                  <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50/80 border border-teal-100 flex-shrink-0">
                    {[4, 8, 2, 9, 1, 6].map((digit, i) => (
                      <span
                        key={i}
                        className="w-5 h-6 rounded bg-white text-flyora-navy font-black text-xs flex items-center justify-center shadow-sm border border-teal-100"
                      >
                        {digit}
                      </span>
                    ))}
                  </div>
                ) : (
                  <img
                    src="/images/flyorago-parcel-3d.png"
                    alt=""
                    aria-hidden="true"
                    className="w-14 h-14 object-contain flex-shrink-0 animate-float-slow drop-shadow-md"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};

export default WhyChoose;
