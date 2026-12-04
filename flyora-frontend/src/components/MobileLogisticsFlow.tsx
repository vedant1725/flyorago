import React, { useRef } from 'react';
import { useElementScrollProgress } from '../hooks/useElementScrollProgress';

/**
 * Open-canvas (box-free) scroll-driven 3D Parcel fly-through animation for mobile view.
 * As the user scrolls:
 * - Enters smoothly from the left edge with subtle tilt
 * - Hovers gently centered in the reading dwell zone
 * - Glides smoothly out to the right edge on further scroll
 */
const MobileLogisticsFlow: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const p = useElementScrollProgress(stageRef);

  // Piecewise smooth glide:
  // 0.00 -> 0.38: enter from -115vw to 0
  // 0.38 -> 0.60: dwell cleanly at center (0)
  // 0.60 -> 1.00: glide out from 0 to +115vw
  let translateVw = 0;
  let rotateDeg = 0;
  let scaleVal = 1;
  let opacityVal = 1;

  if (p < 0.38) {
    const t = p / 0.38;
    const ease = 1 - Math.pow(1 - t, 3);
    translateVw = -110 * (1 - ease);
    rotateDeg = -10 * (1 - ease);
    scaleVal = 0.86 + 0.14 * ease;
    opacityVal = Math.min(1, t * 1.4);
  } else if (p <= 0.60) {
    translateVw = 0;
    rotateDeg = 0;
    scaleVal = 1.02;
    opacityVal = 1;
  } else {
    const t = (p - 0.60) / 0.40;
    const ease = t * t * t;
    translateVw = 115 * ease;
    rotateDeg = 10 * ease;
    scaleVal = 1.02 - 0.14 * ease;
    opacityVal = Math.max(0, 1 - t * 0.9);
  }

  return (
    <div
      ref={stageRef}
      className="lg:hidden relative w-full py-6 my-2 overflow-hidden select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Subtle Open Horizon Route Line (No Card Box) */}
      <div className="relative h-56 sm:h-64 flex items-center justify-center">
        {/* Soft Ambient Radial Glow Behind Parcel */}
        <div
          className="absolute w-52 h-52 rounded-full bg-flyora-teal/15 blur-3xl transition-transform duration-150"
          style={{ transform: `translate3d(${translateVw * 0.45}vw, 0, 0)` }}
        />

        {/* Delicate Dashed Air-Delivery Path Across Viewport */}
        <svg
          viewBox="0 0 400 80"
          className="absolute inset-x-0 w-full h-24 opacity-45"
          preserveAspectRatio="none"
        >
          <path
            d="M -20 55 Q 200 10 420 55"
            fill="none"
            stroke="#0D9488"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
        </svg>

        {/* Scroll-Driven Large 3D Flyorago Parcel PNG (Official Header Logo Printed on Face) */}
        <div
          className="relative z-10 flex flex-col items-center will-change-transform"
          style={{
            transform: `translate3d(${translateVw}vw, 0, 0) rotate(${rotateDeg}deg) scale(${scaleVal})`,
            opacity: opacityVal,
          }}
        >
          <img
            src="/images/flyorago-parcel-3d.png"
            alt="Flyorago verified parcel box"
            className="w-44 sm:w-52 h-auto object-contain animate-float-slow drop-shadow-[0_22px_32px_rgba(10,22,40,0.18)]"
          />
          {/* Natural Soft Elliptical Contact Shadow */}
          <div className="w-28 h-3 -mt-2 rounded-full bg-flyora-navy/15 blur-md" />
        </div>
      </div>
    </div>
  );
};

export default MobileLogisticsFlow;
