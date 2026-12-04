import React from 'react';

interface DashboardLoaderProps {
  active: boolean;
}

/**
 * Centered Flyorago glassmorphic loader overlay scoped strictly to the main
 * dashboard content area (leaves desktop sidebar and mobile nav bars unblurred).
 */
export const DashboardLoader: React.FC<DashboardLoaderProps> = ({ active }) => {
  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading dashboard data"
      className="fixed inset-x-0 top-14 bottom-16 lg:top-0 lg:bottom-0 lg:left-[240px] z-30 flex flex-col items-center justify-center bg-white/60 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto select-none"
    >
      <div className="relative flex flex-col items-center">
        {/* Soft Ambient Teal Glow */}
        <div className="absolute -inset-4 rounded-full bg-flyora-teal/15 blur-2xl pointer-events-none" />

        {/* Dual-Ring Orbital Flyorago Medallion */}
        <div className="relative w-24 h-24 rounded-3xl bg-white/95 border border-teal-100/90 shadow-[0_20px_50px_-12px_rgba(13,148,136,0.22)] flex items-center justify-center">
          {/* Outer Rotating Teal Ring */}
          <div className="absolute w-16 h-16 rounded-full border-[3px] border-teal-100 border-t-[#0D9488] animate-spin" />
          {/* Inner Counter-Rotating Ring */}
          <div className="absolute w-11 h-11 rounded-full border-[2px] border-transparent border-b-[#14B8A6] animate-[spin_1.35s_linear_infinite_reverse]" />
          {/* Official Breathing Brand Icon */}
          <img
            src="/images/flyorago-header-icon.png"
            alt="Flyorago"
            className="relative w-7 h-7 object-contain animate-pulse"
          />
        </div>

        <span className="mt-4 text-xs font-extrabold tracking-widest uppercase text-flyora-navy/75">
          Loading...
        </span>
      </div>
    </div>
  );
};
