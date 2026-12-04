import React, { useRef } from 'react';
import { useElementScrollProgress } from '../hooks/useElementScrollProgress';

/**
 * Open-canvas scroll-driven 3D Commercial Airplane PNG fly-by for mobile view.
 * Flies straight, level, and upright from Left -> Center -> Right on scroll,
 * matching the natural forward orientation of the aircraft.
 */
const MobilePlaneScrollFly: React.FC = () => {
  const skyRef = useRef<HTMLDivElement>(null);
  const p = useElementScrollProgress(skyRef);

  // Clean forward flight trajectory (Left -> Center -> Right), completely upright & straight
  let xVw = 0;
  let yPx = 0;
  let scaleVal = 1;
  let opacityVal = 1;

  if (p < 0.36) {
    const t = p / 0.36;
    const ease = 1 - Math.pow(1 - t, 3);
    xVw = -110 * (1 - ease);
    yPx = 18 * (1 - ease);
    scaleVal = 0.86 + 0.14 * ease;
    opacityVal = Math.min(1, t * 1.5);
  } else if (p <= 0.62) {
    const t = (p - 0.36) / 0.26;
    xVw = 6 * (t - 0.5);
    yPx = -4 * (t - 0.5);
    scaleVal = 1.02;
    opacityVal = 1;
  } else {
    const t = (p - 0.62) / 0.38;
    const ease = t * t * t;
    xVw = 3 + 115 * ease;
    yPx = -2 - 22 * ease;
    scaleVal = 1.02 - 0.16 * ease;
    opacityVal = Math.max(0, 1 - t * 0.9);
  }

  return (
    <div
      ref={skyRef}
      className="lg:hidden relative w-full py-4 my-1 overflow-hidden select-none pointer-events-none"
      aria-hidden="true"
    >
      <div className="relative h-44 sm:h-52 flex items-center justify-center">
        {/* Soft Atmospheric Cyan Glow */}
        <div
          className="absolute w-64 h-28 rounded-full bg-flyora-teal/12 blur-3xl"
          style={{ transform: `translate3d(${xVw * 0.5}vw, ${yPx}px, 0)` }}
        />

        {/* Delicate Ascending Left-to-Right Flight Curve */}
        <svg
          viewBox="0 0 400 80"
          className="absolute inset-x-0 w-full h-24 opacity-40"
          preserveAspectRatio="none"
        >
          <path
            d="M -20 62 Q 200 26 420 18"
            fill="none"
            stroke="#0D9488"
            strokeWidth="1.5"
            strokeDasharray="5 6"
          />
        </svg>

        {/* Scroll-Driven 3D Flyorago Airplane PNG (Straight, Level & Upright Forward) */}
        <div
          className="relative z-10 flex items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${xVw}vw, ${yPx}px, 0) scale(${scaleVal})`,
            opacity: opacityVal,
          }}
        >
          {/* Subtle Teal Slipstream Behind Tail (on the left) */}
          <div className="absolute -left-8 top-1/2 -translate-y-1/2 w-24 h-1 bg-gradient-to-r from-transparent via-flyora-teal/40 to-transparent blur-[2px] rounded-full" />
          <div className="animate-float-slow">
            <img
              src="/images/flyorago-plane-3d.png"
              alt="Flyorago international flight"
              className="w-60 sm:w-68 h-auto object-contain drop-shadow-[0_22px_28px_rgba(10,22,40,0.16)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobilePlaneScrollFly;
