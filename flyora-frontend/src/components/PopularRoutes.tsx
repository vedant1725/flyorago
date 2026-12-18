import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plane, Clock, ShieldCheck } from 'lucide-react';
import { useInViewReveal } from '../hooks/useElementScrollProgress';
import { SectionSantaGiftDrop } from './SectionSantaGiftDrop';

interface RouteData {
  id: string;
  fromCity: string;
  fromCode: string;
  fromCountry: string;
  toCity: string;
  toCode: string;
  toCountry: string;
  deliveryWindow: string;
  corridorLabel: string;
  to: string;
  arcCurve: string;
}

const routes: RouteData[] = [
  {
    id: 'r1',
    fromCity: 'Ahmedabad',
    fromCode: 'AMD',
    fromCountry: 'in',
    toCity: 'London',
    toCode: 'LHR',
    toCountry: 'gb',
    deliveryWindow: '2–5 Days',
    corridorLabel: 'India → UK Corridor',
    to: '/india-to-uk',
    arcCurve: 'M 72 156 Q 270 36 468 118',
  },
  {
    id: 'r2',
    fromCity: 'Mumbai',
    fromCode: 'BOM',
    fromCountry: 'in',
    toCity: 'Dubai',
    toCode: 'DXB',
    toCountry: 'ae',
    deliveryWindow: '1–3 Days',
    corridorLabel: 'India → UAE Corridor',
    to: '/india-to-uae',
    arcCurve: 'M 72 146 Q 270 62 468 134',
  },
  {
    id: 'r3',
    fromCity: 'Delhi',
    fromCode: 'DEL',
    fromCountry: 'in',
    toCity: 'Toronto',
    toCode: 'YYZ',
    toCountry: 'ca',
    deliveryWindow: '3–6 Days',
    corridorLabel: 'India → Canada Corridor',
    to: '/india-to-canada',
    arcCurve: 'M 72 162 Q 270 22 468 106',
  },
  {
    id: 'r4',
    fromCity: 'Bengaluru',
    fromCode: 'BLR',
    fromCountry: 'in',
    toCity: 'New York',
    toCode: 'JFK',
    toCountry: 'us',
    deliveryWindow: '2–6 Days',
    corridorLabel: 'India → USA Corridor',
    to: '/india-to-usa',
    arcCurve: 'M 72 158 Q 270 30 468 112',
  },
];

const PopularRoutes: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInViewReveal(sectionRef, 0.12);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % routes.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activeRoute = routes[activeIndex];

  return (
    <section
      ref={sectionRef}
      className="py-14 lg:py-24 bg-white relative overflow-hidden"
      id="routes"
    >
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute top-1/4 left-0 w-full h-[500px] bg-[radial-gradient(ellipse_at_center,rgba(20,184,166,0.03),transparent_70%)]" />
      </div>

      <div className="container-flyora relative z-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 lg:gap-6 mb-8 lg:mb-14">
          <div className="flex items-center gap-6 lg:gap-8">
            <div className="max-w-2xl">
              <span className="md:hidden inline-block py-1 px-3 rounded-full bg-flyora-teal/10 border border-flyora-teal/20 text-flyora-teal-dark font-bold text-[11px] uppercase tracking-widest mb-3">
                Global Network
              </span>
              <h2 className="text-[28px] md:text-4xl lg:text-5xl font-black text-flyora-navy mb-2.5 lg:mb-3 leading-tight tracking-tight">
                Popular Corridors Connecting <br className="hidden md:block" />
                India &amp; the World
              </h2>
              <p className="text-xs sm:text-base lg:text-lg text-flyora-gray-600 leading-relaxed">
                <span className="lg:hidden">High-demand flight routes shared by verified travelers.</span>
                <span className="hidden lg:inline">
                  Direct international flight corridors shared by KYC-verified travelers.
                </span>
              </p>
            </div>
            <SectionSantaGiftDrop />
          </div>
          <Link
            to="/international-package-delivery"
            className="inline-flex items-center gap-2 text-flyora-teal font-bold group hover:text-flyora-navy transition-colors shrink-0 text-sm lg:text-base"
          >
            <span>Explore Global Delivery</span>
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (md:hidden): Preserved Airport Corridor List
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="md:hidden divide-y divide-slate-200/75 border-y border-slate-200/75">
          {routes.map((route) => (
            <Link
              key={`mob-${route.id}`}
              to={route.to}
              className="flex items-center justify-between py-4 px-1 group active:opacity-75 transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex items-center -space-x-2 shrink-0">
                  <img
                    src={`https://flagcdn.com/w40/${route.fromCountry}.png`}
                    alt={route.fromCity}
                    className="w-7 h-7 rounded-full object-cover border-2 border-white shadow-xs"
                  />
                  <img
                    src={`https://flagcdn.com/w40/${route.toCountry}.png`}
                    alt={route.toCity}
                    className="w-7 h-7 rounded-full object-cover border-2 border-white shadow-xs"
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[14.5px] font-black text-flyora-navy tracking-tight">
                    <span>{route.fromCity}</span>
                    <Plane size={12} className="text-flyora-teal shrink-0 animate-plane-gentle" />
                    <span>{route.toCity}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium mt-0.5">
                    <span className="font-bold text-flyora-teal-dark">{route.fromCode} → {route.toCode}</span>
                    <span className="text-slate-300">•</span>
                    <span>{route.deliveryWindow}</span>
                    <span className="text-slate-300">•</span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active
                    </span>
                  </div>
                </div>
              </div>
              <ArrowRight size={16} className="text-flyora-teal shrink-0 group-hover:translate-x-1 transition-transform" />
            </Link>
          ))}
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden md:block): Google / Microsoft Interactive Corridor Stage
        ════════════════════════════════════════════════════════════════════════ */}
        <div
          className="hidden md:grid grid-cols-12 gap-8 lg:gap-12 items-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            opacity: inView ? 1 : 0,
            transform: inView ? 'translateY(0)' : 'translateY(24px)',
          }}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Left Column (5 cols): Open Hairline Interactive Route Selector */}
          <div className="col-span-5 divide-y divide-slate-200/80 border-y border-slate-200/80">
            {routes.map((route, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <div
                  key={route.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className="group relative py-5 pl-5 pr-2 cursor-pointer transition-colors"
                >
                  {/* Animated Vertical Active Beam */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isSelected
                      ? 'bg-gradient-to-b from-[#0F766E] to-[#14B8A6] opacity-100 scale-y-100'
                      : 'bg-slate-300 opacity-0 scale-y-50'
                      }`}
                  />

                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      {/* Dual Real Circular Flags */}
                      <div className="flex items-center -space-x-2 shrink-0">
                        <img
                          src={`https://flagcdn.com/w80/${route.fromCountry}.png`}
                          alt={route.fromCity}
                          className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-sm"
                        />
                        <img
                          src={`https://flagcdn.com/w80/${route.toCountry}.png`}
                          alt={route.toCity}
                          className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-base font-black text-flyora-navy tracking-tight">
                          <span className={isSelected ? 'text-flyora-navy' : 'text-slate-600 group-hover:text-flyora-navy transition-colors'}>
                            {route.fromCity}
                          </span>
                          <Plane
                            size={13}
                            className={`transition-all duration-300 ${isSelected ? 'text-flyora-teal translate-x-0.5' : 'text-slate-300'
                              }`}
                          />
                          <span className={isSelected ? 'text-flyora-navy' : 'text-slate-600 group-hover:text-flyora-navy transition-colors'}>
                            {route.toCity}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mt-1">
                          <span className={`font-bold ${isSelected ? 'text-flyora-teal-dark' : 'text-slate-400'}`}>
                            {route.fromCode} → {route.toCode}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span>{route.deliveryWindow}</span>
                        </div>
                      </div>
                    </div>

                    <Link
                      to={route.to}
                      aria-label={`Explore ${route.fromCity} to ${route.toCity}`}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full transition-all duration-300 shrink-0 ${isSelected
                        ? 'bg-teal-50 text-flyora-teal-dark hover:bg-flyora-teal hover:text-white'
                        : 'text-slate-400 hover:text-flyora-teal'
                        }`}
                    >
                      <span>View</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column (7 cols): Live Animated Global Trajectory Canvas */}
          <div className="col-span-7">
            <div className="relative rounded-[28px] bg-gradient-to-br from-[#F2F9FA] via-white to-[#EAF4F6] border border-white shadow-[0_26px_75px_-18px_rgba(10,22,40,0.12)] p-8 xl:p-10 overflow-hidden">
              {/* Subtle Architectural Dot Grid */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-45"
                style={{
                  backgroundImage: 'radial-gradient(circle, rgba(13,148,136,0.18) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              {/* Top Branded Header */}
              <div className="relative z-10 flex items-center justify-between mb-6">
                <img
                  src="/images/flyorago_admin_logo_cropped.png"
                  alt="Flyorago"
                  className="h-5 w-auto object-contain"
                />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-white px-3 py-1 rounded-full shadow-xs border border-emerald-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Active Corridor
                </span>
              </div>

              {/* Animated Curved Trajectory Stage */}
              <div className="relative z-10 h-[210px] rounded-2xl bg-white/90 border border-slate-100 shadow-[0_12px_36px_-12px_rgba(10,22,40,0.08)] overflow-hidden flex items-center justify-between px-8 xl:px-12">
                {/* Animated SVG Flight Arc */}
                <svg
                  key={activeRoute.id}
                  viewBox="0 0 540 200"
                  fill="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d={activeRoute.arcCurve}
                    stroke="#CCFBF1"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={activeRoute.arcCurve}
                    stroke="#0D9488"
                    strokeWidth="2.5"
                    strokeDasharray="7 7"
                    strokeLinecap="round"
                    className="route-path"
                  />
                  {/* Traveling Beacon Along Exact SVG Curve */}
                  <circle r="4.5" fill="#0F766E">
                    <animateMotion dur="2.8s" repeatCount="indefinite" path={activeRoute.arcCurve} />
                  </circle>
                  <circle r="10" fill="#14B8A6" opacity="0.22">
                    <animateMotion dur="2.8s" repeatCount="indefinite" path={activeRoute.arcCurve} />
                  </circle>
                </svg>

                {/* Origin Endpoint */}
                <div className="relative z-10 flex flex-col items-start bg-white/95 pr-3 py-2 rounded-xl">
                  <div className="flex items-center gap-2.5 mb-2">
                    <img
                      src={`https://flagcdn.com/w80/${activeRoute.fromCountry}.png`}
                      alt={activeRoute.fromCity}
                      className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-sm"
                    />
                    <span className="text-xs font-black tracking-widest text-flyora-teal uppercase">
                      {activeRoute.fromCode}
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-flyora-navy tracking-tight leading-none">
                    {activeRoute.fromCity}
                  </h3>
                  <span className="text-[11px] text-slate-400 font-semibold mt-1">Origin City</span>
                </div>

                {/* Center Floating Plane Pill */}
                <div className="relative z-10 -mt-12 w-11 h-11 rounded-full bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-[0_10px_26px_rgba(13,148,136,0.38)] flex items-center justify-center animate-float-slow">
                  <Plane size={18} />
                </div>

                {/* Destination Endpoint */}
                <div className="relative z-10 flex flex-col items-end text-right bg-white/95 pl-3 py-2 rounded-xl">
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className="text-xs font-black tracking-widest text-flyora-navy uppercase">
                      {activeRoute.toCode}
                    </span>
                    <img
                      src={`https://flagcdn.com/w80/${activeRoute.toCountry}.png`}
                      alt={activeRoute.toCity}
                      className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-sm"
                    />
                  </div>
                  <h3 className="text-xl font-black text-flyora-navy tracking-tight leading-none">
                    {activeRoute.toCity}
                  </h3>
                  <span className="text-[11px] text-slate-400 font-semibold mt-1">Destination</span>
                </div>
              </div>

              {/* Clean Footer Strip & Route Action */}
              <div className="relative z-10 mt-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-6 text-xs font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <Clock size={14} className="text-flyora-teal" />
                    <span>{activeRoute.deliveryWindow}</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck size={14} className="text-flyora-teal" />
                    <span>KYC &amp; Escrow Protected</span>
                  </span>
                </div>

                <Link
                  to={activeRoute.to}
                  className="group relative overflow-hidden inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white text-xs font-bold shadow-[0_10px_24px_-6px_rgba(13,148,136,0.45)] hover:shadow-[0_14px_30px_-6px_rgba(13,148,136,0.6)] hover:-translate-y-0.5 transition-all duration-300"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-hero-sheen"
                  />
                  <span className="relative z-10">{activeRoute.corridorLabel}</span>
                  <ArrowRight size={14} className="relative z-10 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PopularRoutes;
