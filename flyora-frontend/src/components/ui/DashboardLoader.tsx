import React from 'react';

interface DashboardLoaderProps {
  active: boolean;
}

/**
 * Centered Flyorago orbital loader overlay (box-free) scoped strictly to the main
 * dashboard content area so desktop sidebar and mobile nav bars stay crisp.
 */
export const DashboardLoader: React.FC<DashboardLoaderProps> = ({ active }) => {
  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading dashboard data"
      className="fixed inset-x-0 top-14 bottom-16 lg:top-0 lg:bottom-0 lg:left-[240px] z-30 flex flex-col items-center justify-center bg-white/55 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto select-none"
    >
      <div className="relative flex flex-col items-center">
        {/* Box-Free Orbital Logo Loader */}
        <div className="relative w-24 h-24 flex items-center justify-center">
          {/* Subtle Expanding Teal Pulse Aura */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-flyora-teal/30 animate-ping"
            style={{ animationDuration: '2s' }}
          />
          {/* Soft Ambient Glow */}
          <span
            aria-hidden="true"
            className="absolute inset-2 rounded-full bg-flyora-teal/15 blur-xl"
          />
          {/* Outer Rotating Teal Arc */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-[#0D9488] border-r-[#14B8A6]/45 animate-spin"
          />
          {/* Inner Counter-Rotating Arc */}
          <span
            aria-hidden="true"
            className="absolute inset-2.5 rounded-full border-[2px] border-transparent border-b-[#0F766E] border-l-[#2DD4BF]/55 animate-[spin_1.3s_linear_infinite_reverse]"
          />
          {/* Pure Floating Official Flyorago Logo (No Box) */}
          <img
            src="/images/flyorago-header-icon.png"
            alt="Flyorago"
            className="relative w-10 h-10 object-contain drop-shadow-[0_6px_16px_rgba(13,148,136,0.35)] animate-pulse"
          />
        </div>

        <span className="mt-4 text-[11px] font-extrabold tracking-[0.22em] uppercase text-flyora-navy/80">
          Loading...
        </span>
      </div>
    </div>
  );
};
