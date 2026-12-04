import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import {
  ShieldCheck, TrendingUp, AlertTriangle, ChevronRight, Activity,
  ArrowUpRight, ArrowDownRight, UserCheck, ShieldAlert, Search,
  X, Star, Award, Zap, CheckCircle2, Info
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import '../pages/dashboard.css';

// Module-level memory cache for 0ms instant loading
let trustCache: any = null;

const TIERS = [
  {
    key: 'STANDARD',
    range: '0 - 499 PTS',
    min: 0,
    max: 499,
    title: 'Standard Tier',
    accent: 'text-slate-500',
    perks: ['Base parcel delivery', 'Standard escrow protection', 'Up to 5 kg booking cap'],
  },
  {
    key: 'SILVER',
    range: '500 - 749 PTS',
    min: 500,
    max: 749,
    title: 'Silver Tier',
    accent: 'text-teal-700',
    perks: ['15 kg booking allowance', 'Verified traveler badge', 'Standard platform fee'],
  },
  {
    key: 'GOLD',
    range: '750 - 899 PTS',
    min: 750,
    max: 899,
    title: 'Gold Tier',
    accent: 'text-amber-600',
    perks: ['Priority match placement', 'Reduced platform fee (5%)', '30 kg luggage capacity'],
  },
  {
    key: 'ELITE',
    range: '900 - 1000 PTS',
    min: 900,
    max: 1000,
    title: 'Elite VIP',
    accent: 'text-flyora-teal-dark',
    perks: ['Zero hold on payouts', 'Priority dispute resolution', 'Unlimited luggage capacity'],
  },
];

const TrustDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'positive' | 'negative'>('all');

  const [profile, setProfile] = useState<any>(() => {
    if (trustCache) return trustCache;
    try {
      const saved = localStorage.getItem('flyora_cache_trust');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let isMounted = true;

    apiFetch('/api/trust/profile/')
      .then(res => {
        if (!isMounted) return;
        let data = res?.data || res;
        if (data?.data && typeof data.data.score === 'number') {
          data = data.data;
        }
        if (data && typeof data.score === 'number') {
          setProfile(data);
          trustCache = data;
          try { localStorage.setItem('flyora_cache_trust', JSON.stringify(data)); } catch { }
        }
      })
      .catch(err => {
        console.error('Trust score fetch error:', err);
      });

    return () => { isMounted = false; };
  }, []);

  const currentProfile = profile || {
    score: 695,
    level: 'SILVER',
    status: 'ACTIVE',
    ai_confidence_score: 95,
    delivery_success_rate: 100.0,
    cancellation_rate: 0.0,
    fraud_risk_score: 0.0,
    activity_logs: []
  };

  const score = Number(currentProfile.score || 0);
  const scorePercentage = Math.min(100, Math.max(0, (score / 1000) * 100));

  // Smooth count-up animation for the hero score
  const [displayScore, setDisplayScore] = useState(score);
  useEffect(() => {
    let rafId = 0;
    const startVal = 0;
    const duration = 850;
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(startVal + (score - startVal) * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [score]);

  const tierInfo = useMemo(() => {
    if (score >= 900) {
      return {
        key: 'ELITE',
        name: 'ELITE',
        headline: 'Elite Trust Standing',
        badgeBg: 'bg-teal-50 text-flyora-teal-dark border-teal-200',
        nextTier: 'Max Level',
        ptsNeeded: 0,
        progressToNext: 100,
      };
    }
    if (score >= 750) {
      return {
        key: 'GOLD',
        name: 'GOLD',
        headline: 'Gold Trust Standing',
        badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
        nextTier: 'Elite (900)',
        ptsNeeded: 900 - score,
        progressToNext: ((score - 750) / 150) * 100,
      };
    }
    if (score >= 500) {
      return {
        key: 'SILVER',
        name: 'SILVER',
        headline: 'Verified Trust Standing',
        badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
        nextTier: 'Gold (750)',
        ptsNeeded: 750 - score,
        progressToNext: ((score - 500) / 250) * 100,
      };
    }
    return {
      key: 'STANDARD',
      name: 'STANDARD',
      headline: 'Building Trust Score',
      badgeBg: 'bg-slate-100 text-slate-700 border-slate-200',
      nextTier: 'Silver (500)',
      ptsNeeded: 500 - score,
      progressToNext: (score / 500) * 100,
    };
  }, [score]);

  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (circumference * scorePercentage) / 100;

  const filteredLogs = useMemo(() => {
    let list = currentProfile.activity_logs || [];
    if (activityFilter === 'positive') {
      list = list.filter((l: any) => Number(l.score_change) > 0);
    } else if (activityFilter === 'negative') {
      list = list.filter((l: any) => Number(l.score_change) < 0);
    }
    if (headerSearchQuery.trim()) {
      const q = headerSearchQuery.toLowerCase().trim();
      list = list.filter((l: any) => l.reason?.toLowerCase().includes(q));
    }
    return list;
  }, [currentProfile.activity_logs, activityFilter, headerSearchQuery]);

  const positiveEventsCount = useMemo(
    () => (currentProfile.activity_logs || []).filter((l: any) => Number(l.score_change) > 0).length,
    [currentProfile.activity_logs]
  );

  const deliveryRate = Number(currentProfile.delivery_success_rate ?? 100);
  const cancelRate = Number(currentProfile.cancellation_rate ?? 0);
  const fraudRisk = Number(currentProfile.fraud_risk_score ?? 0);

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <Sidebar activeItem="Trust Score" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col min-h-screen relative pb-28 lg:pb-12">

        {/* ─── Top Header ─── */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-8 xl:px-10 shrink-0 gap-3 sm:gap-6 relative z-30">
          <div className="relative flex-1 max-w-md">
            <div className="flex items-center gap-3 bg-white border border-slate-200/80 hover:border-slate-300 rounded-full px-4 py-2.5 shadow-[0_2px_10px_rgba(10,22,40,0.03)] transition-all">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={headerSearchQuery}
                onChange={e => setHeaderSearchQuery(e.target.value)}
                placeholder="Search trust events..."
                className="flex-1 bg-transparent text-sm text-slate-800 font-medium border-0 outline-none ring-0 placeholder:text-slate-400"
              />
              {headerSearchQuery && (
                <button onClick={() => setHeaderSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <NotificationDropdown />
            <HeaderProfileDropdown />
          </div>
        </header>

        {/* ─── Main Content ─── */}
        <div className="px-4 sm:px-8 xl:px-10 space-y-6 relative z-20">

          {/* ─── Compact Page Header ─── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight">
                Trust <span className="text-flyora-teal">Score</span>
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                Real-time reliability & verification rating.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/kyc')}
              className="w-full sm:w-auto justify-center bg-gradient-to-r from-[#0F766E] to-[#14B8A6] hover:shadow-lg text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-teal-500/20 hover:-translate-y-0.5 active:scale-[0.98] transition-all flex items-center gap-2 shrink-0"
            >
              <ShieldCheck size={16} strokeWidth={2.4} />
              <span>Verify ID & KYC</span>
            </button>
          </div>

          {/* ─── Hero Score Card (Google / Meta Animated Intelligence Stage) ─── */}
          <div className="bg-white rounded-[26px] border border-slate-200/80 shadow-[0_12px_40px_-14px_rgba(10,22,40,0.08)] p-5 sm:p-7 xl:p-8 relative overflow-hidden">
            {/* Subtle Ambient Mesh */}
            <div className="absolute -top-24 -right-24 w-80 h-80 bg-flyora-teal/12 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute -bottom-24 left-10 w-64 h-64 bg-sky-400/10 rounded-full blur-[70px] pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row items-center gap-7 lg:gap-10">
              {/* Multi-Ring Animated Radial Gauge */}
              <div className="relative flex-shrink-0 flex items-center justify-center w-[204px] h-[204px]">
                <div className="absolute inset-5 rounded-full bg-flyora-teal/10 blur-xl animate-pulse pointer-events-none" />
                {/* Outer Rotating Telemetry Ring */}
                <svg width="204" height="204" className="absolute inset-0 animate-[spin_22s_linear_infinite] pointer-events-none">
                  <circle
                    cx="102"
                    cy="102"
                    r="94"
                    fill="none"
                    stroke="rgba(13,148,136,0.22)"
                    strokeWidth="1.5"
                    strokeDasharray="6 8"
                  />
                </svg>

                {/* Main Score Arc */}
                <svg width="184" height="184" className="transform -rotate-90 relative z-10">
                  <defs>
                    <linearGradient id="flyoraGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#0F766E" />
                      <stop offset="55%" stopColor="#0D9488" />
                      <stop offset="100%" stopColor="#2DD4BF" />
                    </linearGradient>
                  </defs>
                  <circle cx="92" cy="92" r={radius} className="stroke-slate-100" strokeWidth="12" fill="none" />
                  <circle
                    cx="92"
                    cy="92"
                    r={radius}
                    stroke="url(#flyoraGaugeGrad)"
                    strokeWidth="12"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    style={{
                      transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)',
                      filter: 'drop-shadow(0 4px 10px rgba(13,148,136,0.28))',
                    }}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-20">
                  <span className="text-[42px] font-black text-flyora-navy tracking-tight leading-none tabular-nums">
                    {displayScore}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 mt-1 tracking-widest">
                    / 1000
                  </span>
                  <span className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-flyora-teal text-[10px] font-black uppercase shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-flyora-teal animate-ping" />
                    AI Live
                  </span>
                </div>
              </div>

              {/* Right Intelligence & Milestone Stage */}
              <div className="flex-1 w-full space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider border inline-flex items-center gap-1.5 shadow-2xs ${tierInfo.badgeBg}`}>
                      <Award size={14} />
                      {tierInfo.name}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-black text-flyora-navy tracking-tight">
                      {tierInfo.headline}
                    </h2>
                  </div>

                  {tierInfo.ptsNeeded > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-flyora-teal-dark bg-teal-50 px-3.5 py-1.5 rounded-full border border-teal-100">
                      <Zap size={13} />
                      {tierInfo.ptsNeeded} pts to {tierInfo.nextTier}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-700 bg-gradient-to-r from-amber-50 to-yellow-50 px-3.5 py-1.5 rounded-full border border-amber-200/80 shadow-2xs">
                      <Star size={13} className="fill-amber-500 text-amber-500" />
                      Top Tier Unlocked
                    </span>
                  )}
                </div>

                {/* Milestone Progress Bar with Floating Score Marker & Shimmer */}
                <div className="space-y-2.5 pt-1">
                  <div className="relative h-3 w-full bg-slate-100 rounded-full overflow-hidden p-0.5">
                    <div
                      className="relative h-full bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#2DD4BF] rounded-full transition-all duration-1000 overflow-hidden"
                      style={{ width: `${Math.min(100, Math.max(6, scorePercentage))}%` }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-hero-sheen"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 text-[10px] font-bold uppercase tracking-wider">
                    <span className={score >= 0 ? 'text-flyora-teal-dark' : 'text-slate-400'}>Standard · 0</span>
                    <span className={`text-center ${score >= 500 ? 'text-flyora-teal-dark' : 'text-slate-400'}`}>Silver · 500</span>
                    <span className={`text-center ${score >= 750 ? 'text-flyora-teal-dark' : 'text-slate-400'}`}>Gold · 750</span>
                    <span className={`text-right ${score >= 900 ? 'text-flyora-teal-dark font-black' : 'text-slate-400'}`}>Elite · 900+</span>
                  </div>
                </div>

                {/* 4 Live Signal Cards (Clean Google/Meta Telemetry Grid) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="group bg-slate-50/90 hover:bg-white border border-slate-200/75 hover:border-teal-200 rounded-2xl px-3.5 py-3 flex items-center gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <TrendingUp size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate">Events</p>
                      <p className="text-sm font-black text-flyora-navy truncate">+{positiveEventsCount}</p>
                    </div>
                  </div>

                  <div className="group bg-slate-50/90 hover:bg-white border border-slate-200/75 hover:border-teal-200 rounded-2xl px-3.5 py-3 flex items-center gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-flyora-teal flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Activity size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate">AI Confidence</p>
                      <p className="text-sm font-black text-flyora-navy truncate">{currentProfile.ai_confidence_score}%</p>
                    </div>
                  </div>

                  <div className="group bg-slate-50/90 hover:bg-white border border-slate-200/75 hover:border-teal-200 rounded-2xl px-3.5 py-3 flex items-center gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <ShieldCheck size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate">Security</p>
                      <p className="text-sm font-black text-emerald-600 truncate">
                        {currentProfile.status === 'ACTIVE' ? 'Optimal' : currentProfile.status}
                      </p>
                    </div>
                  </div>

                  <div className="group bg-slate-50/90 hover:bg-white border border-slate-200/75 hover:border-teal-200 rounded-2xl px-3.5 py-3 flex items-center gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Zap size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate">Payouts</p>
                      <p className="text-sm font-black text-flyora-navy truncate">
                        {score >= 900 ? 'Instant' : 'Standard'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ─── 3 Core Health Metrics ─── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.05)]">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-flyora-teal flex items-center justify-center">
                  <UserCheck size={18} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Reliability</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-flyora-navy">{deliveryRate}%</div>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 mb-3">Delivery Success Rate</p>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-flyora-teal h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, deliveryRate))}%` }} />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.05)]">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle size={18} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Risk</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-flyora-navy">{cancelRate}%</div>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 mb-3">Cancellation Rate</p>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${cancelRate <= 5 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  style={{ width: `${Math.min(100, Math.max(6, cancelRate))}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.05)]">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <ShieldAlert size={18} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Security</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-flyora-navy">{fraudRisk}%</div>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 mb-3">Fraud Risk Score</p>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${fraudRisk === 0 ? 'bg-sky-500' : 'bg-rose-500'}`}
                  style={{ width: `${fraudRisk === 0 ? 100 : Math.min(100, fraudRisk)}%` }}
                />
              </div>
            </div>
          </div>

          {/* ─── Balanced 2-Column Split: Boost Actions + Bounded Scrollable Ledger ─── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

            {/* Left: Compact Boost Actions (Never stretches into empty void) */}
            <div className="lg:col-span-5 bg-[#0A1628] rounded-[24px] p-5 sm:p-6 shadow-[0_16px_40px_-12px_rgba(10,22,40,0.22)] border border-slate-800 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-flyora-teal/20 rounded-full blur-[50px] pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[10px] font-black tracking-[0.18em] text-teal-300 uppercase">
                      Quick Boost
                    </span>
                    <h3 className="text-lg font-black text-white tracking-tight">
                      Increase Your Score
                    </h3>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-300">
                    <Zap size={15} />
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    { title: 'Passport & ID Verification', pts: '+50 pts', route: '/kyc', color: 'text-teal-400' },
                    { title: 'Complete Delivery Trip', pts: '+20 pts', route: '/traveler/new', color: 'text-emerald-400' },
                    { title: 'Enable Security & 2FA', pts: '+15 pts', route: '/settings', color: 'text-sky-400' },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => navigate(item.route)}
                      className="w-full text-left bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 py-3 transition-all flex items-center justify-between group"
                    >
                      <div>
                        <p className="text-xs font-bold text-white group-hover:text-teal-300 transition-colors">
                          {item.title}
                        </p>
                        <p className={`text-[11px] font-bold mt-0.5 ${item.color}`}>{item.pts}</p>
                      </div>
                      <ChevronRight size={16} className="text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    </button>
                  ))}
                </div>

                <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center gap-2 text-[11px] text-slate-400 font-medium">
                  <ShieldCheck size={14} className="text-teal-400 shrink-0" />
                  <span>Higher scores unlock faster escrow payouts & lower fees.</span>
                </div>
              </div>
            </div>

            {/* Right: Bounded Scrollable Trust Ledger */}
            <div className="lg:col-span-7 bg-white rounded-[24px] p-5 sm:p-6 border border-slate-200/80 shadow-[0_4px_20px_rgba(10,22,40,0.03)] flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base sm:text-lg font-black text-flyora-navy tracking-tight">
                    Trust Ledger
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                    {filteredLogs.length}
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'positive', label: '+Credits' },
                    { id: 'negative', label: 'Deductions' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActivityFilter(tab.id as any)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        activityFilter === tab.id
                          ? 'bg-white text-flyora-navy shadow-xs'
                          : 'text-slate-500 hover:text-flyora-navy'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Fixed-Height Scrollable List */}
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {filteredLogs.length === 0 ? (
                  <div className="text-center py-10 border border-dashed border-slate-200 rounded-2xl">
                    <Info size={24} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600">No matching trust events</p>
                  </div>
                ) : (
                  filteredLogs.map((log: any, idx: number) => {
                    const isPositive = Number(log.score_change) > 0;
                    return (
                      <div
                        key={log.id || idx}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50/70 hover:bg-slate-100/80 border border-slate-100 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isPositive
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                : 'bg-rose-50 text-rose-600 border border-rose-100'
                            }`}
                          >
                            {isPositive ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-[13px] font-bold text-slate-800 truncate" title={log.reason}>
                              {log.reason || 'Trust Event'}
                            </h4>
                            <p className="text-[11px] font-medium text-slate-400">
                              {log.created_at ? new Date(log.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              }) : 'Recent'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 ml-3 px-2.5 py-1 rounded-lg text-xs font-black ${
                            isPositive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-rose-50 text-rose-600 border border-rose-200/70'
                          }`}
                        >
                          {isPositive ? '+' : ''}{log.score_change} pts
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>

          {/* ─── Dynamic Tier Roadmap (Accurately Highlights Active Tier) ─── */}
          <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-slate-200/80 shadow-[0_4px_20px_rgba(10,22,40,0.03)]">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-5 bg-flyora-teal rounded-full" />
              <h3 className="text-base sm:text-lg font-black text-flyora-navy tracking-tight">
                Tier Benefits
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {TIERS.map((tier) => {
                const isCurrent = tierInfo.key === tier.key;
                return (
                  <div
                    key={tier.key}
                    className={`p-4 rounded-2xl relative transition-all ${
                      isCurrent
                        ? 'bg-teal-50/75 border-2 border-flyora-teal shadow-xs'
                        : 'bg-slate-50/80 border border-slate-200/70'
                    }`}
                  >
                    {isCurrent && (
                      <span className="absolute top-3 right-3 bg-flyora-teal text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                        Current
                      </span>
                    )}
                    <span className={`text-[10px] font-black uppercase tracking-wider block mb-1 ${tier.accent}`}>
                      {tier.range}
                    </span>
                    <p className="text-sm font-black text-flyora-navy mb-2">{tier.title}</p>
                    <ul className="text-xs text-slate-600 space-y-1 font-medium">
                      {tier.perks.map((perk) => (
                        <li key={perk} className="flex items-center gap-1.5">
                          <CheckCircle2 size={12} className={isCurrent ? 'text-flyora-teal shrink-0' : 'text-slate-400 shrink-0'} />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};

export default TrustDashboardPage;
