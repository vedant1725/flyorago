import React, { useState } from 'react';

interface SectionSantaGiftDropProps {
  className?: string;
}

export const SectionSantaGiftDrop: React.FC<SectionSantaGiftDropProps> = ({ className = '' }) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 12, y: nx * 12 });
  };

  return (
    <div
      aria-hidden="true"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className={`hidden lg:flex items-center justify-center select-none relative w-[210px] h-[190px] shrink-0 ${className}`}
    >
      <style>{`
        @keyframes flyoraSantaPoise {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
      `}</style>

      {/* Soft Studio Spotlight Glow */}
      <div className="pointer-events-none absolute inset-2 bg-[radial-gradient(ellipse_at_center,rgba(13,148,136,0.10)_0%,rgba(245,158,11,0.05)_45%,transparent_75%)] blur-xl" />

      {/* Grounded Studio Contact Shadow */}
      <div className="pointer-events-none absolute bottom-1.5 lg:bottom-2 w-16 lg:w-28 h-2.5 lg:h-3 rounded-full bg-slate-900/12 blur-md" />

      {/* Interactive 3D Parallax + Clean Transparent PNG Santa Traveler */}
      <div
        className="pointer-events-none relative z-10 transition-transform duration-200 ease-out"
        style={{
          transform: `perspective(800px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        <div style={{ animation: 'flyoraSantaPoise 5s ease-in-out infinite' }}>
          <img
            src="/images/flyora-santa-traveler.png"
            alt="Flyorago Verified Santa Traveler"
            className="w-24 h-24 sm:w-28 sm:h-28 lg:w-44 lg:h-44 xl:w-48 xl:h-48 object-contain drop-shadow-[0_14px_22px_rgba(10,22,40,0.16)]"
          />
        </div>
      </div>
    </div>
  );
};
