import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plane, Lock, MapPin, Users, Globe, CheckCircle2 } from 'lucide-react';

interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  tag: string;
  title: string;
  route: string;
  status: string;
  icon: React.ReactNode;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'traveler',
    image: '/images/hero-mob-traveler.jpg',
    alt: 'Verified international traveler in sunlit airport terminal',
    tag: 'KYC Verified',
    title: 'Trusted Flyers Worldwide',
    route: 'BOM → JFK',
    status: '+14 kg Spare Space',
    icon: <ShieldCheck size={14} className="text-emerald-600" />,
  },
  {
    id: 'flight',
    image: '/images/hero-mob-flight.jpg',
    alt: 'Commercial flight cruising above clouds on global corridor',
    tag: 'Live Transit',
    title: 'Direct Air Corridors',
    route: 'DEL → LHR',
    status: 'Express 18h Delivery',
    icon: <Plane size={14} className="text-flyora-teal" />,
  },
  {
    id: 'handover',
    image: '/images/hero-mob-handover.jpg',
    alt: 'Safe peer-to-peer package handover in modern arrival lounge',
    tag: 'Escrow & OTP',
    title: 'Zero-Risk Handover',
    route: 'DXB → YYZ',
    status: '6-Digit OTP Verified',
    icon: <Lock size={14} className="text-flyora-blue" />,
  },
];

const MobileHeroShowcase: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [isPaused]);

  const currentSlide = HERO_SLIDES[activeIndex];

  return (
    <div
      className="lg:hidden relative w-full max-w-[460px] mx-auto px-4 sm:px-6 mt-2 pb-10 z-20"
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Subtle Ambient Glow Matching Brand Palette */}
      <div className="absolute -inset-2 bg-gradient-to-tr from-flyora-teal/15 via-sky-200/20 to-flyora-blue/10 rounded-[36px] blur-2xl pointer-events-none" />

      {/* Main MNC-Grade Visual Frame */}
      <div className="relative rounded-[28px] bg-white/90 backdrop-blur-xl border border-white shadow-[0_20px_50px_rgba(10,22,40,0.10)] p-2 overflow-hidden">
        {/* Top Interactive Story Progress Bars */}
        <div className="grid grid-cols-3 gap-1.5 px-2 pt-1 pb-2">
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const isPast = idx < activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View ${slide.title}`}
                className="group relative h-1 rounded-full bg-slate-200/80 overflow-hidden focus:outline-none"
              >
                <div
                  key={isActive ? `active-${activeIndex}` : `idle-${idx}`}
                  style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
                  className={`h-full rounded-full transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-flyora-teal to-teal-400 animate-story-progress'
                      : isPast
                      ? 'w-full bg-flyora-teal/50'
                      : 'w-0 bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Visual Viewport with Crossfade + Subtle Ken Burns Pan */}
        <div className="relative aspect-[16/10] w-full rounded-[22px] overflow-hidden bg-slate-100">
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <img
                key={slide.id}
                src={slide.image}
                alt={slide.alt}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                  isActive
                    ? 'opacity-100 scale-105'
                    : 'opacity-0 scale-100 pointer-events-none'
                }`}
                style={{
                  transformOrigin: idx === 1 ? 'center center' : 'center 30%',
                }}
              />
            );
          })}

          {/* Soft Editorial Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/75 via-[#0A1628]/15 to-black/10 pointer-events-none" />

          {/* Floating Top-Left Live Tag */}
          <div
            key={`tag-${currentSlide.id}`}
            className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md border border-white/80 shadow-sm animate-fade-in-fast"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[10px] font-extrabold text-flyora-navy tracking-wide uppercase">
              {currentSlide.tag}
            </span>
          </div>

          {/* Floating Top-Right Animated Route Corridor Pill */}
          <div
            key={`route-${currentSlide.id}`}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A1628]/75 backdrop-blur-md border border-white/20 text-white shadow-sm animate-fade-in-fast"
          >
            <MapPin size={10} className="text-flyora-teal-bright" />
            <span className="text-[10px] font-bold tracking-wider">{currentSlide.route}</span>
          </div>

          {/* Bottom Integrated Glass Caption + Status */}
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
            <div
              key={`caption-${currentSlide.id}`}
              className="animate-slide-up-subtle"
            >
              <p className="text-[15px] font-extrabold text-white tracking-tight leading-tight drop-shadow-sm">
                {currentSlide.title}
              </p>
              <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-md shadow-sm">
                {currentSlide.icon}
                <span className="text-[10.5px] font-bold text-flyora-navy">
                  {currentSlide.status}
                </span>
              </div>
            </div>

            {/* Interactive Multi-Image Thumbnail Selector Stack */}
            <div className="flex items-center -space-x-1.5 bg-white/20 backdrop-blur-md p-1 rounded-full border border-white/25">
              {HERO_SLIDES.map((thumb, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={thumb.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Select ${thumb.tag}`}
                    className={`relative w-7 h-7 rounded-full overflow-hidden border-2 transition-all duration-300 ${
                      isSelected
                        ? 'border-flyora-teal-bright scale-110 z-20 shadow-md ring-2 ring-white/50'
                        : 'border-white/80 opacity-80 hover:opacity-100 z-10'
                    }`}
                  >
                    <img
                      src={thumb.image}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean Animated Corridor Flight Path Bar */}
        <div className="mt-2 px-3 py-2 rounded-[16px] bg-slate-50/90 border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
              <Plane size={13} className="text-flyora-teal animate-plane-gentle" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-flyora-navy truncate">
                Escrow-Protected Air Delivery
              </p>
              <p className="text-[10px] font-medium text-slate-500 truncate">
                Instant matching across 120+ countries
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-1 text-[10px] font-extrabold text-flyora-teal-dark bg-teal-50/80 px-2.5 py-1 rounded-full border border-teal-100">
            <span>Verified</span>
            <CheckCircle2 size={11} className="text-flyora-teal" />
          </div>
        </div>
      </div>

      {/* Compact Mobile Trust Metrics Strip (Clean Google/Stripe Density) */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[
          { icon: <Users size={13} className="text-flyora-teal" />, value: '50K+', label: 'Users' },
          { icon: <Globe size={13} className="text-flyora-teal" />, value: '120+', label: 'Countries' },
          { icon: <CheckCircle2 size={13} className="text-flyora-teal" />, value: '99.8%', label: 'Success' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/70 shadow-[0_2px_10px_rgba(10,22,40,0.03)]"
          >
            {stat.icon}
            <div className="leading-none">
              <p className="text-xs font-black text-flyora-navy">{stat.value}</p>
              <p className="text-[9.5px] font-semibold text-slate-500 mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MobileHeroShowcase;
