import React from 'react';
import { Plane, ShieldCheck, Lock, CheckCircle2, MapPin, Package } from 'lucide-react';

/**
 * Clean, MNC-grade dual-track animation exclusively for mobile view:
 * 1. Parcel Glide Track: Branded parcel with original Flyorago logo glides smoothly
 *    from Sender -> Escrow Shield -> OTP Delivery.
 * 2. Traveler Trip Track: Traveler flight glides smoothly along a curved aviation arc
 *    syncing spare luggage space between cities.
 */
const MobileLogisticsFlow: React.FC = () => {
  return (
    <div className="lg:hidden w-full max-w-[440px] mx-auto my-6 space-y-3.5 select-none">
      {/* ─── Card 1: Branded Parcel Delivery Track (Parcel gliding from side with official logo) ─── */}
      <div className="relative rounded-[24px] bg-white border border-slate-200/85 shadow-[0_12px_36px_rgba(10,22,40,0.06)] p-4 overflow-hidden">
        {/* Top Micro Label */}
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <img
              src="/images/flyorago-header-icon.png"
              alt="Flyorago"
              className="w-5 h-5 object-contain"
            />
            <span className="text-[11px] font-extrabold text-flyora-navy tracking-wide uppercase">
              Parcel Transit
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-flyora-teal-dark bg-teal-50 border border-teal-100 px-2.5 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-flyora-teal animate-pulse" />
            Escrow Protected
          </span>
        </div>

        {/* Animated Parcel Conveyor Stage */}
        <div className="relative h-20 rounded-2xl bg-gradient-to-r from-slate-50 via-teal-50/45 to-emerald-50/50 border border-slate-100 flex items-center justify-between px-3.5 overflow-hidden">
          {/* Background Track Line */}
          <div className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-[2px] bg-slate-200/80 rounded-full" />
          <div className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-[2px] overflow-hidden rounded-full">
            <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-flyora-teal to-transparent animate-track-beam" />
          </div>

          {/* Left Node: Sender */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-flyora-navy">
              <Package size={16} />
            </div>
            <span className="text-[9.5px] font-bold text-slate-500 mt-1">Sender</span>
          </div>

          {/* Center Checkpoint: Escrow Lock */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-8 h-8 rounded-full bg-white border border-teal-200 shadow-xs flex items-center justify-center text-flyora-teal">
              <Lock size={13} />
            </div>
            <span className="text-[9.5px] font-bold text-flyora-teal-dark mt-1">Escrow</span>
          </div>

          {/* Right Node: OTP Verified Delivery */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 shadow-xs flex items-center justify-center text-emerald-600">
              <CheckCircle2 size={16} />
            </div>
            <span className="text-[9.5px] font-bold text-emerald-700 mt-1">Delivered</span>
          </div>

          {/* Moving Parcel Unit with Official Header Logo Gliding Left -> Right */}
          <div className="animate-parcel-glide absolute top-[46%] pointer-events-none z-20">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-flyora-teal/40 shadow-[0_6px_18px_rgba(13,148,136,0.22)]">
              <img
                src="/images/flyorago-header-icon.png"
                alt=""
                className="w-4 h-4 object-contain"
              />
              <span className="text-[9.5px] font-black text-flyora-navy tracking-tight">
                PARCEL
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Card 2: Traveler Trip Curved Flight Arc Animation ─── */}
      <div className="relative rounded-[24px] bg-gradient-to-br from-[#0A1628] via-[#10233F] to-[#0D3B3E] text-white shadow-[0_14px_38px_rgba(10,22,40,0.16)] p-4 overflow-hidden">
        {/* Subtle Ambient Glow */}
        <div className="absolute -top-10 -right-10 w-36 h-36 bg-flyora-teal/25 rounded-full blur-2xl pointer-events-none" />

        {/* Header Strip */}
        <div className="flex items-center justify-between mb-2 relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
              <img
                src="/images/flyorago-header-icon.png"
                alt="Flyorago"
                className="w-4 h-4 object-contain"
              />
            </div>
            <span className="text-[11px] font-extrabold tracking-wide uppercase text-white/90">
              Traveler Trip Sync
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-300 bg-teal-500/15 border border-teal-400/25 px-2.5 py-0.5 rounded-full">
            <ShieldCheck size={11} />
            KYC Verified
          </span>
        </div>

        {/* SVG Curved Flight Arc + Smooth Animated Plane */}
        <div className="relative h-20 w-full flex items-end justify-between px-2 pt-2">
          {/* SVG Arc Path */}
          <svg
            viewBox="0 0 320 75"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="mobArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.25" />
                <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.35" />
              </linearGradient>
            </defs>
            {/* Base Dashed Curve */}
            <path
              id="mobFlightArc"
              d="M 28 58 Q 160 4 292 58"
              fill="none"
              stroke="url(#mobArcGrad)"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
          </svg>

          {/* Animated Plane Traveling Smoothly Along Curved Arc */}
          <div className="animate-arc-plane absolute z-20 pointer-events-none">
            <div className="flex items-center gap-1 bg-white text-flyora-navy px-2 py-1 rounded-full shadow-[0_4px_14px_rgba(45,212,191,0.45)] border border-teal-200">
              <Plane size={12} className="text-flyora-teal rotate-12" />
              <img
                src="/images/flyorago-header-icon.png"
                alt=""
                className="w-3.5 h-3.5 object-contain"
              />
            </div>
          </div>

          {/* Left Airport Hub */}
          <div className="relative z-10 flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 px-2.5 py-1 rounded-xl">
            <MapPin size={11} className="text-teal-300" />
            <span className="text-[10.5px] font-bold">Origin</span>
          </div>

          {/* Center Subtitle */}
          <span className="relative z-10 text-[10px] font-medium text-white/70 pb-1">
            Extra Luggage Space
          </span>

          {/* Right Airport Hub */}
          <div className="relative z-10 flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 px-2.5 py-1 rounded-xl">
            <MapPin size={11} className="text-sky-300" />
            <span className="text-[10.5px] font-bold">Destination</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileLogisticsFlow;
