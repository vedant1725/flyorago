import React from 'react';
import {
  ArrowRight, Plane
} from 'lucide-react';
import { Link } from 'react-router-dom';
import airportBackground from '../assets/airport-background.webp';
import heroWomanCutout from '../assets/hero-woman-cutout.webp';
import MobileHeroShowcase from './MobileHeroShowcase';
import { trackEvent } from '../utils/analytics';

const Hero: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  React.useEffect(() => {
    const rawUserId = window.localStorage.getItem('flyora_user_id');
    setIsLoggedIn(Boolean(rawUserId && rawUserId !== 'undefined' && rawUserId !== 'null'));
  }, []);

  const senderCtaTarget = isLoggedIn ? '/sender' : '/send-package-internationally';
  const travelerCtaTarget = isLoggedIn ? '/traveler' : '/travelers-earn-money';

  return (
    <section
      className="relative overflow-hidden"
      id="hero"
      aria-label="Hero section"
    >
      {/* LAYER 1 — Background: Airport (desktop full bleed) */}
      <div className="absolute inset-0 z-0">
        <img
          src={airportBackground}
          alt=""
          aria-hidden="true"
          width={1440}
          height={1440}
          decoding="async"
          className="hidden lg:block w-full h-full object-cover opacity-90"
          style={{ objectPosition: 'center center' }}
        />
      </div>

      {/* LAYER 2 — White gradient from left for text legibility */}
      <div
        className="hidden lg:block absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(to right, rgba(245,250,255,0.98) 0%, rgba(240,252,250,0.92) 30%, rgba(235,250,248,0.72) 50%, rgba(230,248,246,0.30) 68%, transparent 100%)',
        }}
      />

      {/* LAYER 3 — World Map Dot Pattern overlay */}
      <div
        className="hidden lg:block absolute inset-0 z-10 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(13,148,136,0.18) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* LAYER 4 — SVG Airplane Decoration */}
      <svg
        className="hidden lg:block absolute inset-0 w-full h-full z-20 pointer-events-none"
        viewBox="0 0 1440 700"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g transform="translate(610,158) rotate(-30)" className="plane-icon" opacity="0.85">
          <rect x="-28" y="-5" width="56" height="10" rx="5" fill="white" />
          <polygon points="0,-4 -22,14 22,14" fill="white" opacity="0.9" />
          <polygon points="26,-4 18,-14 34,-4" fill="white" opacity="0.9" />
          <ellipse cx="-10" cy="14" rx="8" ry="4" fill="white" opacity="0.75" />
          <ellipse cx="10" cy="14" rx="8" ry="4" fill="white" opacity="0.75" />
        </g>
      </svg>

      {/* LAYER 4.5 — Woman Cutout (Desktop Foreground Layer) */}
      <div className="hidden lg:flex absolute right-0 bottom-0 lg:inset-x-0 lg:top-10 z-[25] pointer-events-none justify-end lg:justify-center lg:translate-x-32 translate-y-2 lg:translate-y-6 items-end h-[55vh] lg:h-auto overflow-hidden sm:overflow-visible">
        <img
          src={heroWomanCutout}
          alt="Verified Flyorago international traveler carrying luggage"
          width={1100}
          height={733}
          {...({ fetchpriority: 'high' } as Record<string, string>)}
          decoding="async"
          className="h-full w-auto object-contain object-bottom max-w-none origin-bottom-right scale-[1.15] lg:scale-100"
        />
      </div>

      {/* LAYER 5 — Unified Responsive Content (Single H1 across mobile and desktop) */}
      <div className="relative z-30 w-full pt-[104px] sm:pt-[118px] lg:pt-32 lg:pb-16 flex flex-col justify-center lg:min-h-[100dvh] bg-gradient-to-b from-white via-[#F6FBFA] to-white lg:bg-none overflow-hidden lg:overflow-visible">
        {/* Mobile Background Abstract Elements */}
        <div className="lg:hidden absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-flyora-teal/10 blur-[60px] pointer-events-none" />
        <div className="lg:hidden absolute top-1/3 left-0 -ml-16 w-56 h-56 rounded-full bg-flyora-blue/5 blur-[50px] pointer-events-none" />

        <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 relative z-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-14 items-center">
            <div className="max-w-xl w-full mx-auto lg:mx-0 flex flex-col items-center text-center lg:items-start lg:text-left z-30">
              {/* Single Semantic H1 */}
              <h1
                className="font-black text-flyora-navy leading-[1.1] lg:leading-[1.07] tracking-tight mb-4 lg:mb-5 text-[2.25rem] sm:text-[2.75rem] lg:text-[clamp(3rem,4.5vw,4.5rem)] w-full"
                id="hero-headline"
              >
                Your Journey
                <br />
                <span
                  style={{
                    background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}
                >
                  Carries More
                </span>
                <br />
                Than You.
              </h1>

              {/* Description */}
              <p className="text-[14px] sm:text-[15px] lg:text-base text-flyora-gray-600 leading-relaxed mb-8 lg:mb-7 max-w-[300px] sm:max-w-sm font-medium lg:font-normal">
                Connect with verified travelers who have extra luggage space and ship your
                packages safely, affordably, and reliably worldwide.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col lg:flex-row lg:flex-wrap gap-3.5 lg:gap-4 mb-6 lg:mb-4 w-full max-w-[320px] sm:max-w-[340px] lg:max-w-none lg:w-auto relative z-30">
                <Link
                  id="hero-find-traveler-btn"
                  to={senderCtaTarget}
                  onClick={() => trackEvent('cta_click', { location: 'hero', cta: 'find_traveler' })}
                  className="group relative overflow-hidden inline-flex items-center justify-center lg:justify-start gap-2.5 w-full lg:w-auto py-4 px-6 lg:py-3.5 lg:px-7 bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white font-extrabold lg:font-bold text-[15px] lg:text-sm rounded-2xl lg:rounded-xl ring-1 ring-inset ring-white/25 shadow-[0_12px_30px_-6px_rgba(13,148,136,0.48)] hover:shadow-[0_18px_38px_-6px_rgba(13,148,136,0.62)] hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  {/* Specular light sweep */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-hero-sheen"
                  />
                  {/* Soft radial highlight on hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/15 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />
                  <span className="relative z-10">Find a Traveler</span>
                  <span
                    aria-hidden="true"
                    className="relative z-10 inline-flex items-center justify-center w-4 h-4 overflow-hidden"
                  >
                    <ArrowRight
                      size={16}
                      className="transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-5 group-hover:opacity-0"
                    />
                    <ArrowRight
                      size={16}
                      className="absolute -translate-x-5 opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100"
                    />
                  </span>
                </Link>

                <Link
                  id="hero-post-trip-btn"
                  to={travelerCtaTarget}
                  onClick={() => trackEvent('cta_click', { location: 'hero', cta: 'post_trip' })}
                  className="group relative overflow-hidden inline-flex items-center justify-center lg:justify-start gap-2.5 w-full lg:w-auto py-4 px-6 lg:py-3.5 lg:px-7 bg-white/95 backdrop-blur-xl text-flyora-navy font-extrabold lg:font-bold text-[15px] lg:text-sm rounded-2xl lg:rounded-xl border border-flyora-teal/35 shadow-[0_8px_24px_-6px_rgba(10,22,40,0.10)] hover:border-flyora-teal hover:text-flyora-teal-dark hover:shadow-[0_14px_32px_-6px_rgba(13,148,136,0.22)] hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  {/* Subtle teal-tinted frost wash on hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-teal-50/90 via-white/40 to-emerald-50/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />
                  <span className="relative z-10 inline-flex items-center justify-center w-6 h-6 rounded-full bg-teal-50 text-flyora-teal group-hover:bg-flyora-teal group-hover:text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <Plane
                      size={13}
                      className="-rotate-45 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                  <span className="relative z-10">Post Your Trip</span>
                  <ArrowRight
                    size={15}
                    className="relative z-10 hidden lg:inline text-flyora-teal transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                  />
                </Link>
              </div>

              {/* 1-Click Direct Android APK Download */}
              <div className="mt-4 flex justify-center lg:justify-start">
                <a
                  href="/FlyoraGo.apk"
                  download="FlyoraGo.apk"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-50/90 hover:bg-teal-100 text-flyora-navy border border-teal-200 text-xs font-bold shadow-xs transition-all duration-200"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Download Android App (Direct APK)</span>
                  <ArrowRight size={13} className="text-flyora-teal" />
                </a>
              </div>
            </div>

            <div className="hidden lg:block pointer-events-none" />
          </div>
        </div>

        {/* Mobile Hero Visual Showcase (Google / Meta Tier Animated Multi-Image Deck) */}
        <MobileHeroShowcase />
      </div>

      {/* Bottom fade to white (Desktop only so mobile trust strip stays crisp) */}
      <div className="hidden lg:block absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-white to-transparent pointer-events-none z-30" />
    </section>
  );
};

export default Hero;
