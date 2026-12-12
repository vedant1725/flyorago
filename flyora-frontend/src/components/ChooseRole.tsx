import React, { useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plane, Package, ArrowRight, ArrowLeftRight
} from 'lucide-react';
import { useInViewReveal } from '../hooks/useElementScrollProgress';

const TRAVELLER_STEPS = [
  {
    title: 'Publish Your Itinerary',
    desc: 'Share departure, destination, travel date, and spare baggage allowance.',
  },
  {
    title: 'Inspect & Accept Requests',
    desc: 'Review parcel details and perform an open-box safety check before flight.',
  },
  {
    title: 'Deliver & Receive Payout',
    desc: 'Confirm handover with receiver 6-digit OTP to unlock wallet payout.',
  },
];

const SENDER_STEPS = [
  {
    title: 'Post Package Details',
    desc: 'Enter item category, weight, corridor, and preferred delivery window.',
  },
  {
    title: 'Match KYC-Verified Flyer',
    desc: 'Connect directly with a verified traveller flying your exact route.',
  },
  {
    title: 'Escrow & OTP Handover',
    desc: 'Payment stays protected in escrow until the receiver verifies OTP.',
  },
];

interface RoleSpotlightCardProps {
  role: 'traveller' | 'sender';
  visible: boolean;
  delayMs: number;
}

const RoleSpotlightCard: React.FC<RoleSpotlightCardProps> = ({ role, visible, delayMs }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ x: 50, y: 20, active: false });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setSpot((prev) => ({ ...prev, active: false }));
  }, []);

  const isSender = role === 'sender';
  const steps = isSender ? SENDER_STEPS : TRAVELLER_STEPS;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="group relative rounded-[28px] p-[1px] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(28px)',
        transitionDelay: `${delayMs}ms`,
        background: spot.active
          ? `radial-gradient(460px circle at ${spot.x}% ${spot.y}%, rgba(13,148,136,0.42), rgba(226,232,240,0.8) 55%)`
          : 'linear-gradient(145deg, rgba(226,232,240,0.9), rgba(241,245,249,0.6))',
      }}
    >
      <div className="relative h-full rounded-[27px] bg-white p-9 xl:p-10 overflow-hidden flex flex-col justify-between shadow-[0_18px_50px_-20px_rgba(10,22,40,0.08)] group-hover:shadow-[0_28px_70px_-20px_rgba(13,148,136,0.16)] transition-shadow duration-500">
        {/* Microsoft Fluent / Stripe Cursor Spotlight Aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(420px circle at ${spot.x}% ${spot.y}%, rgba(20,184,166,0.07), transparent 65%)`,
          }}
        />

        <div className="relative z-10">
          {/* Header Row with Subtle Floating Brand Accent */}
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <div
                className={`inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 ${
                  isSender
                    ? 'bg-teal-50 text-flyora-teal group-hover:bg-flyora-teal group-hover:text-white shadow-xs'
                    : 'bg-slate-100 text-flyora-navy group-hover:bg-flyora-navy group-hover:text-white shadow-xs'
                }`}
              >
                {isSender ? (
                  <Package
                    size={21}
                    strokeWidth={2.1}
                    className="transition-transform duration-500 group-hover:-translate-y-0.5"
                  />
                ) : (
                  <Plane
                    size={21}
                    strokeWidth={2.1}
                    className="-rotate-45 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                )}
              </div>

              <h3 className="text-2xl font-black text-flyora-navy tracking-tight">
                {isSender ? 'For Senders' : 'For Travellers'}
              </h3>
            </div>

            {/* Clean Visual Brand Object (Levitates Gently on Hover) */}
            <div className="w-16 h-16 flex items-center justify-center">
              <img
                src={isSender ? '/images/flyorago-parcel-3d.png' : '/images/flyorago-header-icon.png'}
                alt=""
                aria-hidden="true"
                className="w-14 h-14 object-contain opacity-90 drop-shadow-[0_10px_18px_rgba(10,22,40,0.12)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-translate-y-1"
              />
            </div>
          </div>

          <p className="text-sm text-slate-500 leading-relaxed font-normal mb-7 max-w-md">
            {isSender
              ? 'Send documents and personal parcels safely with KYC-verified travellers flying your route.'
              : 'Share spare luggage space on your upcoming flight and receive payout after handover.'}
          </p>

          {/* Clean Open Hairline Steps (Zero Nested Grey Boxes) */}
          <div className="divide-y divide-slate-200/75 border-y border-slate-200/75 mb-8">
            {steps.map((st, i) => (
              <div
                key={st.title}
                className="flex items-start gap-4 py-4 transition-transform duration-300 group-hover:translate-x-0.5"
                style={{ transitionDelay: `${i * 40}ms` }}
              >
                <span className="text-xs font-black tracking-widest text-flyora-teal pt-0.5 tabular-nums">
                  0{i + 1}
                </span>
                <div>
                  <h4 className="text-sm font-bold text-flyora-navy tracking-tight">
                    {st.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed mt-0.5 font-normal">
                    {st.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hero-Matched Specular CTA Button */}
        <Link
          to={isSender ? '/sender' : '/traveler'}
          className={`relative z-10 overflow-hidden w-full py-4 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
            isSender
              ? 'bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white shadow-[0_12px_28px_-6px_rgba(13,148,136,0.45)] hover:shadow-[0_16px_36px_-6px_rgba(13,148,136,0.60)]'
              : 'bg-flyora-navy hover:bg-flyora-navy-light text-white shadow-[0_12px_28px_-6px_rgba(10,22,40,0.32)] hover:shadow-[0_16px_36px_-6px_rgba(10,22,40,0.44)]'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-hero-sheen"
          />
          <span className="relative z-10">
            {isSender ? 'Post a Package Request' : 'Register as a Traveller'}
          </span>
          <ArrowRight
            size={15}
            className="relative z-10 transition-transform duration-300 group-hover:translate-x-1"
          />
        </Link>
      </div>
    </div>
  );
};

const ChooseRole: React.FC = () => {
  const [mobileRole, setMobileRole] = useState<'traveller' | 'sender'>('sender');
  const desktopSectionRef = useRef<HTMLDivElement>(null);
  const desktopInView = useInViewReveal(desktopSectionRef, 0.12);

  return (
    <section
      className="relative py-14 lg:py-24 bg-white border-b border-slate-200/60 overflow-hidden select-none"
      id="choose-role"
      aria-label="Choose Your Role"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 lg:mb-14">
          <div className="lg:hidden inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 shadow-xs mb-3">
            <span className="w-2 h-2 rounded-full bg-flyora-teal" />
            <span className="text-[11px] font-bold text-slate-700 tracking-wide uppercase">
              Two Ways to Use Flyorago
            </span>
          </div>

          <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-flyora-navy tracking-tight leading-[1.18] mb-2.5 lg:mb-3">
            Built for Travellers and Senders
          </h2>

          <p className="text-slate-500 text-xs sm:text-base lg:text-lg leading-relaxed font-normal max-w-xl mx-auto">
            Carry approved items using spare baggage space, or send packages safely with verified flyers.
          </p>

          {/* Mobile Apple-Style Underline Role Switcher (No Box) */}
          <div className="lg:hidden mt-6 flex items-center justify-center gap-8 border-b border-slate-200/80 max-w-[300px] mx-auto">
            {[
              { id: 'sender', label: 'For Senders' },
              { id: 'traveller', label: 'For Travellers' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileRole(tab.id as 'traveller' | 'sender')}
                className={`relative pb-3 text-sm font-extrabold transition-colors ${
                  mobileRole === tab.id ? 'text-flyora-navy' : 'text-slate-400'
                }`}
              >
                {tab.label}
                {mobileRole === tab.id && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-flyora-teal rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* Mobile Apple-Style Underline Role Switcher (No Box) */}
          <div className="lg:hidden mt-6 flex items-center justify-center gap-8 border-b border-slate-200/80 max-w-[300px] mx-auto">
            {[
              { id: 'sender', label: 'For Senders' },
              { id: 'traveller', label: 'For Travellers' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileRole(tab.id as 'traveller' | 'sender')}
                className={`relative pb-3 text-sm font-extrabold transition-colors ${
                  mobileRole === tab.id ? 'text-flyora-navy' : 'text-slate-400'
                }`}
              >
                {tab.label}
                {mobileRole === tab.id && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-flyora-teal rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            MOBILE VIEW ONLY (lg:hidden): Plain Open Editorial Flow (Zero Boxes)
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="lg:hidden max-w-[440px] mx-auto">
          {mobileRole === 'sender' ? (
            <div key="mob-sender" className="animate-fade-in-fast">
              <div className="flex items-center gap-2.5 mb-2">
                <Package size={18} className="text-flyora-teal" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-flyora-teal-dark">
                  Escrow & OTP Protected
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Send documents and personal parcels safely with KYC-verified travelers flying your route.
              </p>

              <div className="divide-y divide-slate-200/70 border-y border-slate-200/70 mb-6">
                {[
                  { title: 'Post Package Details', desc: 'Share weight, corridor, and preferred date.' },
                  { title: 'Match Verified Flyer', desc: 'Connect with a traveler heading there.' },
                  { title: 'Confirm via 6-Digit OTP', desc: 'Escrow unlocks only after receiver confirms.' },
                ].map((st, i) => (
                  <div key={i} className="flex items-start gap-3.5 py-3.5">
                    <span className="text-xs font-black text-flyora-teal pt-0.5">0{i + 1}</span>
                    <div>
                      <h4 className="text-xs font-extrabold text-flyora-navy">{st.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{st.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Link
                to="/sender"
                className="w-full py-3.5 px-6 rounded-full bg-flyora-teal text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-transform"
              >
                <span>Post a Package Request</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div key="mob-traveller" className="animate-fade-in-fast">
              <div className="flex items-center gap-2.5 mb-2">
                <Plane size={18} className="text-flyora-teal -rotate-45" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-flyora-teal-dark">
                  Share Spare Luggage
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Share extra luggage capacity on your upcoming trip and receive payout after handover.
              </p>

              <div className="divide-y divide-slate-200/70 border-y border-slate-200/70 mb-6">
                {[
                  { title: 'Add Upcoming Trip', desc: 'List route, flight date, and spare weight.' },
                  { title: 'Inspect Before Pickup', desc: 'Review open contents before carrying.' },
                  { title: 'Deliver & Receive Payout', desc: 'Verify receiver OTP for direct release.' },
                ].map((st, i) => (
                  <div key={i} className="flex items-start gap-3.5 py-3.5">
                    <span className="text-xs font-black text-flyora-teal pt-0.5">0{i + 1}</span>
                    <div>
                      <h4 className="text-xs font-extrabold text-flyora-navy">{st.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{st.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Link
                to="/traveler"
                className="w-full py-3.5 px-6 rounded-full bg-flyora-navy text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-transform"
              >
                <span>Register as a Traveller</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>

        {/* ════════════════════════════════════════════════════════════════════════
            DESKTOP VIEW ONLY (hidden lg:block): Google / Microsoft Reveal Spotlight Dual Panels
        ════════════════════════════════════════════════════════════════════════ */}
        <div ref={desktopSectionRef} className="hidden lg:block relative">
          <div className="grid grid-cols-2 gap-8 xl:gap-10 items-stretch relative">
            {/* Subtle Floating Exchange Bridge Icon Between Panels */}
            <div
              aria-hidden="true"
              className="hidden xl:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white border border-slate-200/90 shadow-[0_8px_24px_rgba(10,22,40,0.10)] items-center justify-center text-flyora-teal transition-all duration-700"
              style={{
                opacity: desktopInView ? 1 : 0,
                transform: desktopInView
                  ? 'translate(-50%, -50%) scale(1)'
                  : 'translate(-50%, -50%) scale(0.7)',
              }}
            >
              <ArrowLeftRight size={16} strokeWidth={2.2} />
            </div>

            <RoleSpotlightCard role="traveller" visible={desktopInView} delayMs={0} />
            <RoleSpotlightCard role="sender" visible={desktopInView} delayMs={120} />
          </div>
        </div>

      </div>
    </section>
  );
};

export default ChooseRole;
