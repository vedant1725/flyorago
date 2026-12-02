import React, { useRef } from 'react';
import { useElementScrollProgress } from '../hooks/useElementScrollProgress';

/**
 * Open-canvas scroll-driven 3D Commercial Airplane PNG fly-by for mobile view.
 * Enters smoothly from the right sky on scroll, banks across center view trailing
 * a delicate teal contrail, and exits smoothly to the upper left.
 */
const MobilePlaneScrollFly: React.FC = () => {
  const skyRef = useRef<HTMLDivElement>(null);
  const p = useElementScrollProgress(skyRef);

  // Diagonal flight path (Right-Bottom -> Center -> Left-Top)
  let xVw = 0;
  let yPx = 0;
  let rotDeg = 0;
  let scaleVal = 1;
  let opacityVal = 1;

  if (p < 0.36) {
    const t = p / 0.36;
    const ease = 1 - Math.pow(1 - t, 3);
    xVw = 110 * (1 - ease);
    yPx = 28 * (1 - ease);
    rotDeg = 5 * (1 - ease) + 2;
    scaleVal = 0.82 + 0.18 * ease;
    opacityVal = Math.min(1, t * 1.5);
  } else if (p <= 0.62) {
    const t = (p - 0.36) / 0.26;
    xVw = -8 * (t - 0.5);
    yPx = -6 * (t - 0.5);
    rotDeg = 2;
    scaleVal = 1.03;
    opacityVal = 1;
  } else {
    const t = (p - 0.62) / 0.38;
    const ease = t * t * t;
    xVw = -4 - 115 * ease;
    yPx = -3 - 34 * ease;
    rotDeg = 2 + 7 * ease;
    scaleVal = 1.03 - 0.18 * ease;
    opacityVal = Math.max(0, 1 - t * 0.9);
  }

  return (
    <div
      ref={skyRef}
      className="lg:hidden relative w-full py-4 my-1 overflow-hidden select-none pointer-events-none"
      aria-hidden="true"
    >
      <div className="relative h-48 sm:h-56 flex items-center justify-center">
        {/* Soft Atmospheric Cyan Glow */}
        <div
          className="absolute w-64 h-32 rounded-full bg-flyora-teal/12 blur-3xl"
          style={{ transform: `translate3d(${xVw * 0.5}vw, ${yPx}px, 0)` }}
        />

        {/* Delicate Flight Trajectory Curve */}
        <svg
          viewBox="0 0 400 90"
          className="absolute inset-x-0 w-full h-28 opacity-40"
          preserveAspectRatio="none"
        >
          <path
            d="M 420 70 Q 200 28 -20 18"
            fill="none"
            stroke="#0D9488"
            strokeWidth="1.5"
            strokeDasharray="5 6"
          />
        </svg>

        {/* Scroll-Driven 3D Flyorago Airplane PNG (Mirrored left so nose flies forward Right -> Left) */}
        <div
          className="relative z-10 flex items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${xVw}vw, ${yPx}px, 0) rotate(${rotDeg}deg) scale(${scaleVal})`,
            opacity: opacityVal,
          }}
        >
          {/* Subtle Teal Slipstream Behind Tail (on the right) */}
          <div className="absolute -right-8 top-1/2 -translate-y-1/2 w-24 h-1 bg-gradient-to-l from-transparent via-flyora-teal/40 to-transparent blur-[2px] rounded-full" />
          <div className="animate-float-slow">
            <img
              src="/images/flyorago-plane-3d.png"
              alt="Flyorago international flight"
              className="w-64 sm:w-72 h-auto object-contain -scale-x-100 drop-shadow-[0_24px_28px_rgba(10,22,40,0.16)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobilePlaneScrollFly;
