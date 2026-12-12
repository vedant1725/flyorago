import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import {
  Plane, Package, Star, ArrowRight, Search, X, Calendar,
  CheckCircle2, Plus, Send, ShieldCheck, Clock
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { useKycValidation } from '../hooks/useKycValidation';
import { KycValidationModal } from '../components/ui/KycValidationModal';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import { FoldedMapIllustration } from '../components/ui/FoldedMapIllustration';
import { WelcomeToFlyoraModal } from '../components/common/WelcomeToFlyoraModal';
import { useSocket } from '../context/SocketContext';
import { deriveEffectiveTripStatus, getLinkedBookingsForTrip } from '../utils/tripStatus';
import { useFlyoraAI } from '../context/FlyoraAIContext';

// ⚡ Ultra-fast Module-level In-Memory Cache (0ms Instant Load)
let fastCache = {
  trips: null as any[] | null,
  bookings: null as any[] | null,
  trust: null as any | null,
};

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { validateAction, isModalOpen, closeModal, kycStatus } = useKycValidation();
  const rawUserId = localStorage.getItem('flyora_user_id');
  const userId = (rawUserId && rawUserId !== 'undefined' && rawUserId !== 'null') ? rawUserId : (localStorage.getItem('flyora_access_token') ? 'authenticated_user' : null);
  const rawUserName = localStorage.getItem('flyora_user_name') || 'Vedant';
  const firstName = rawUserName.split(' ')[0] || 'Vedant';
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('flyora_access_token'));

  // Initialize from In-Memory Cache (0ms load) or localStorage fallback
  const [trips, setTrips] = useState<any[]>(() => {
    if (fastCache.trips) return fastCache.trips;
    try { return JSON.parse(localStorage.getItem('flyora_cache_trips') || '[]'); } catch { return []; }
  });
  const [bookings, setBookings] = useState<any[]>(() => {
    if (fastCache.bookings) return fastCache.bookings;
    try { return JSON.parse(localStorage.getItem('flyora_cache_bookings') || '[]'); } catch { return []; }
  });
  const [trustProfile, setTrustProfile] = useState<any>(() => {
    if (fastCache.trust) return fastCache.trust;
    try { return JSON.parse(localStorage.getItem('flyora_cache_trust') || 'null'); } catch { return null; }
  });

  const [loading, setLoading] = useState<boolean>(() => !fastCache.trips && !localStorage.getItem('flyora_cache_trips'));

  // Global search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Welcome modal on login (showing team photo & FlyoraGo details)
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(() => {
    return sessionStorage.getItem('flyora_show_welcome') === 'true';
  });

  const handleCloseWelcomeModal = () => {
    setShowWelcomeModal(false);
    sessionStorage.removeItem('flyora_show_welcome');
    sessionStorage.setItem('flyora_welcome_seen', 'true');
  };

  // Helper to extract array from any API response format
  const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.results)) return res.results;
    if (res.data && Array.isArray(res.data.results)) return res.data.results;
    return [];
  };

  const { lastMessage } = useSocket();

  const loadData = useCallback((isMounted = true) => {
    apiFetch('/api/user/dashboard-overview/')
      .then(res => {
        if (!isMounted) return;
        let data = res?.data || res;
        if (data?.data && (Array.isArray(data.data.trips) || data.data.trustProfile)) {
          data = data.data;
        }
        if (data) {
          if (Array.isArray(data.trips)) {
            setTrips(data.trips);
            fastCache.trips = data.trips;
            try { localStorage.setItem('flyora_cache_trips', JSON.stringify(data.trips)); } catch { }
          }
          if (Array.isArray(data.bookings)) {
            setBookings(data.bookings);
            fastCache.bookings = data.bookings;
            try { localStorage.setItem('flyora_cache_bookings', JSON.stringify(data.bookings)); } catch { }
          }
          if (data.trustProfile && typeof data.trustProfile.score === 'number') {
            setTrustProfile(data.trustProfile);
            fastCache.trust = data.trustProfile;
            try { localStorage.setItem('flyora_cache_trust', JSON.stringify(data.trustProfile)); } catch { }
          }
          if (data.kycStatus) {
            try { localStorage.setItem('flyora_kyc_status', data.kycStatus); } catch { }
          }
        }
      })
      .catch(() => { })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
  }, []);

  const { openAI } = useFlyoraAI();

  useEffect(() => {
    if (!userId && !hasToken) { navigate('/login'); return; }

    let isMounted = true;
    loadData(isMounted);

    // Keyboard shortcut: Ctrl+K / Cmd+K to focus search
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Close search dropdown on outside click
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      isMounted = false;
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userId, hasToken, navigate, loadData]);

  // Real-time WebSocket updates
  useEffect(() => {
    if (!lastMessage) return;
    try {
      if (['booking_request', 'booking_accepted', 'booking_confirmed', 'booking_status_update', 'user_notification', 'trip_created', 'trust_score_updated'].includes(lastMessage.type)) {
        loadData(true);
      }
    } catch { }
  }, [lastMessage, loadData]);

  const safeTrips = useMemo(() => extractArray(trips), [trips]);
  const safeBookings = useMemo(() => extractArray(bookings), [bookings]);

  // Separate Traveler Trips vs Sender Requests
  const travelerTrips = useMemo(() => {
    return safeTrips.filter((t: any) => t?.airline !== 'SENDER_REQUEST');
  }, [safeTrips]);

  const senderRequests = useMemo(() => {
    return safeTrips.filter((t: any) => t?.airline === 'SENDER_REQUEST');
  }, [safeTrips]);

  // Sender bookings
  const senderBookings = useMemo(() => {
    return safeBookings.filter((b: any) => {
      const sId = b?.sender?.id || b?.sender_id || (typeof b?.sender === 'string' ? b.sender : null);
      return sId === userId || b?.sender_trip || b?.role === 'sender';
    });
  }, [safeBookings, userId]);

  // Active trip calculation (prefer genuinely active/in-progress traveler trip over already-completed trips)
  const activeTrip = useMemo(() => {
    const withStatus = travelerTrips.map((t: any) => ({
      trip: t,
      meta: deriveEffectiveTripStatus(t, getLinkedBookingsForTrip(t, safeBookings)),
    }));

    const liveInProgress = withStatus.find((x) => x.meta.isInProgress);
    if (liveInProgress) return { ...liveInProgress.trip, effectiveStatusLabel: liveInProgress.meta.label, effectiveBadgeClass: liveInProgress.meta.badgeClass };

    const liveActive = withStatus.find((x) => !x.meta.isCompleted && !x.meta.isCancelled);
    if (liveActive) return { ...liveActive.trip, effectiveStatusLabel: liveActive.meta.label, effectiveBadgeClass: liveActive.meta.badgeClass };

    // Fallback to active sender request if user only has sender trip
    const foundSender = senderRequests.find((t: any) => {
      const s = String(t?.status || '').toUpperCase().trim();
      return s === 'ACTIVE' || s === 'IN_TRANSIT' || s === 'CONFIRMED';
    });
    if (foundSender) return foundSender;

    return withStatus[0]
      ? { ...withStatus[0].trip, effectiveStatusLabel: withStatus[0].meta.label, effectiveBadgeClass: withStatus[0].meta.badgeClass }
      : null;
  }, [travelerTrips, safeBookings, senderRequests]);

  // Upcoming trips list (exclude already-completed trips)
  const upcomingTrips = useMemo(() => {
    return travelerTrips
      .filter((t: any) => {
        if (t?.id === activeTrip?.id) return false;
        const meta = deriveEffectiveTripStatus(t, getLinkedBookingsForTrip(t, safeBookings));
        return !meta.isCompleted && !meta.isCancelled;
      })
      .slice(0, 3);
  }, [travelerTrips, safeBookings, activeTrip]);

  // Counts
  const totalTrips = travelerTrips.length;
  const totalSender = senderRequests.length;

  const pendingBookings = useMemo(() => {
    return senderRequests.filter((r: any) => {
      const st = (r.status || 'Active').toLowerCase();
      return st === 'active' || st === 'pending';
    }).length;
  }, [senderRequests]);

  // Dynamic time-of-day greeting
  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Recent real activity feed (from senderRequests + senderBookings)
  const recentActivities = useMemo(() => {
    const reqItems = senderRequests.map((r: any) => ({
      id: `req-${r.id}`,
      title: `${r.from_location || 'Origin'} → ${r.to_location || 'Destination'}`,
      sub: `Parcel Request • ${r.capacity_weight || 1} KG`,
      date: r.departure_date || '',
      status: r.status || 'Active',
      route: '/sender',
      kind: 'request' as const,
    }));
    const bookItems = senderBookings.map((b: any) => ({
      id: `bk-${b.id}`,
      title: b.package_name || `Booking #${b.id}`,
      sub: String(b.status || 'Pending').replace(/_/g, ' '),
      date: b.created_at ? String(b.created_at).slice(0, 10) : '',
      status: b.status || 'Pending',
      route: `/booking/${b.id}`,
      kind: 'booking' as const,
    }));
    return [...bookItems, ...reqItems].slice(0, 4);
  }, [senderRequests, senderBookings]);

  // Active journey progress stage (0..3)
  const activeJourneyStage = useMemo(() => {
    const s = String(activeTrip?.status || '').toUpperCase();
    if (s.includes('DELIVER') || s.includes('COMPLET')) return 3;
    if (s.includes('TRANSIT')) return 2;
    if (s.includes('CONFIRM') || s.includes('MATCH')) return 1;
    return 0;
  }, [activeTrip]);

  const availableRatio = useMemo(() => {
    const avail = Number(activeTrip?.available_weight ?? 0);
    const cap = Number(activeTrip?.capacity_weight ?? 0);
    if (!cap || cap <= 0) return 0;
    return Math.min(Math.max((avail / cap) * 100, 0), 100);
  }, [activeTrip]);

  // Trust score calculations
  const score = trustProfile?.score ?? 695;
  const scorePercent = Math.min(Math.max(score / 1000, 0), 1);

  // Search items Memoized
  const allItems = useMemo(() => [
    ...travelerTrips.map((t: any) => ({ type: 'Trip', label: `${t?.from_location || ''} → ${t?.to_location || ''}`, sub: t?.departure_date || '', route: '/traveler', icon: '✈️' })),
    ...senderRequests.map((r: any) => ({ type: 'Sender Request', label: `${r?.from_location || ''} → ${r?.to_location || ''}`, sub: `${r?.capacity_weight || 1} KG · ${r?.departure_date || ''}`, route: '/sender', icon: '📦' })),
    ...senderBookings.map((b: any) => ({ type: 'Booking', label: b?.package_name || `Booking #${b?.id}`, sub: b?.status?.replace(/_/g, ' ') || '', route: '/sender', icon: '📦' })),
    { type: 'Page', label: 'Trust Score', sub: 'AI Powered Rating', route: '/trust', icon: '⭐' },
    { type: 'Page', label: 'My Wallet', sub: 'Balance & Transactions', route: '/wallet', icon: '💳' },
    { type: 'Page', label: 'KYC Verification', sub: 'Identity Documents', route: '/kyc', icon: '✅' },
    { type: 'Page', label: 'Settings', sub: 'Profile & Preferences', route: '/settings', icon: '⚙️' },
    { type: 'Page', label: 'Notifications', sub: 'Alerts & Updates', route: '/notifications', icon: '🔔' },
  ], [travelerTrips, senderRequests, senderBookings]);

  const searchResults = useMemo(() => {
    return searchQuery.trim().length >= 1
      ? allItems.filter(item =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.sub?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.type.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 6)
      : [];
  }, [searchQuery, allItems]);

  if (!userId && !hasToken) return null;

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <Sidebar activeItem="Dashboard" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col min-h-screen relative pb-28 lg:pb-12">

        {/* ─── Top Frosted Header with Global Search ─── */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-3 sm:px-8 xl:px-10 shrink-0 gap-2 sm:gap-6 relative z-30">

          {/* Global Search Pill */}
          <div className="relative flex-1 min-w-0 max-w-md" ref={searchRef}>
            <div
              className={`flex items-center gap-2 sm:gap-3 bg-white border rounded-full px-3 sm:px-4 py-2 sm:py-2.5 shadow-[0_2px_10px_rgba(10,22,40,0.03)] transition-all duration-200 ${
                searchFocused ? 'border-flyora-teal ring-2 ring-flyora-teal/15 shadow-sm' : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <Search size={15} className={`shrink-0 transition-colors ${searchFocused ? 'text-flyora-teal' : 'text-slate-400'}`} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search trips, parcels..."
                className="flex-1 min-w-0 w-full bg-transparent text-xs sm:text-sm text-slate-800 font-medium border-0 outline-none ring-0 shadow-none focus:outline-none focus:ring-0 placeholder:text-slate-400"
              />
              {searchQuery ? (
                <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600 transition-colors">
                  <X size={14} />
                </button>
              ) : (
                <span className="hidden sm:inline-block text-[11px] font-semibold text-slate-400 bg-slate-100/80 px-2 py-0.5 rounded-full select-none">
                  Ctrl K
                </span>
              )}
            </div>

            {/* Search Results Dropdown */}
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute top-[calc(100%+8px)] left-0 right-0 bg-white border border-slate-100 rounded-2xl shadow-xl shadow-slate-900/10 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                {searchResults.length > 0 ? (
                  <div className="py-2">
                    {searchResults.map((item, i) => (
                      <button
                        key={i}
                        onClick={() => { navigate(item.route); setSearchFocused(false); setSearchQuery(''); }}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-left transition-colors w-full"
                      >
                        <span className="text-base flex-shrink-0">{item.icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-slate-800 truncate">{item.label}</div>
                          <div className="text-[10px] text-slate-400 truncate">{item.sub}</div>
                        </div>
                        <span className="text-[9px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full uppercase">{item.type}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-xs font-medium text-slate-400">
                    No results for "{searchQuery}"
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Header: Icon-only Quick Actions + Notification + Profile */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Quick Action 1: Post a Trip (Icon-only with advanced orbital glow + tooltip) */}
            <div className="relative group/action">
              <button
                type="button"
                aria-label="Post a Trip"
                onClick={() => validateAction(() => navigate('/traveler/new'))}
                className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(13,148,136,0.45)] hover:shadow-[0_10px_24px_-4px_rgba(13,148,136,0.65)] hover:-translate-y-0.5 hover:scale-105 active:scale-95 transition-all duration-300 overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent -translate-x-full group-hover/action:translate-x-full transition-transform duration-700 ease-out"
                />
                <Plane
                  size={17}
                  strokeWidth={2.2}
                  className="-rotate-45 relative z-10 transition-transform duration-300 group-hover/action:translate-x-0.5 group-hover/action:-translate-y-0.5 group-hover/action:scale-110"
                />
                <span className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-white text-[#0F766E] flex items-center justify-center shadow-xs z-10 transition-transform duration-300 group-hover/action:rotate-90">
                  <Plus size={9} strokeWidth={3} />
                </span>
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] whitespace-nowrap rounded-lg bg-flyora-navy px-2.5 py-1 text-[11px] font-bold text-white shadow-lg opacity-0 -translate-y-1 group-hover/action:opacity-100 group-hover/action:translate-y-0 transition-all duration-200 z-50"
              >
                Post a Trip
              </span>
            </div>

            {/* Quick Action 2: Send Package (Icon-only with spring micro-motion + tooltip) */}
            <div className="relative group/send">
              <button
                type="button"
                aria-label="Send Package"
                onClick={() => validateAction(() => navigate('/sender/new'))}
                className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white border border-slate-200/90 text-flyora-navy hover:border-flyora-teal/60 hover:text-flyora-teal flex items-center justify-center shadow-[0_2px_10px_rgba(10,22,40,0.05)] hover:shadow-[0_10px_22px_-6px_rgba(13,148,136,0.22)] hover:-translate-y-0.5 hover:scale-105 active:scale-95 transition-all duration-300 overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl bg-teal-50/0 group-hover/send:bg-teal-50/70 transition-colors duration-300"
                />
                <Send
                  size={16}
                  strokeWidth={2.2}
                  className="relative z-10 text-flyora-teal transition-transform duration-300 group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5 group-hover/send:scale-110"
                />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] whitespace-nowrap rounded-lg bg-flyora-navy px-2.5 py-1 text-[11px] font-bold text-white shadow-lg opacity-0 -translate-y-1 group-hover/send:opacity-100 group-hover/send:translate-y-0 transition-all duration-200 z-50"
              >
                Send Package
              </span>
            </div>

            <div className="hidden sm:block h-5 w-px bg-slate-200/80 mx-0.5" aria-hidden="true" />
            <NotificationDropdown />
            <HeaderProfileDropdown />
          </div>
        </header>

        {/* ─── Dashboard Body Content ─── */}
        <div className="px-4 sm:px-8 xl:px-10 space-y-6 relative z-20">

          {/* ─── Atmospheric Google/Meta Consumer Greeting Hero Banner ─── */}
          <div className="relative rounded-[24px] overflow-hidden bg-white border border-slate-200/75 shadow-[0_8px_30px_-12px_rgba(10,22,40,0.06)] px-5 py-5 sm:px-8 sm:py-7 md:min-h-[172px] flex flex-col justify-between">
            {/* Soft Sunlit Aviation Horizon on Right (Plane positioned high so buttons sit cleanly below it) */}
            <div className="hidden md:block absolute inset-y-0 right-0 w-[62%] pointer-events-none">
              <img
                src="/images/hero-mob-flight.jpg"
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover object-[78%_14%] opacity-90"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(to right, #FFFFFF 6%, rgba(255,255,255,0.88) 34%, rgba(255,255,255,0.06) 100%)',
                }}
              />
            </div>

            <div className="relative z-10 flex flex-col justify-center w-full my-auto">
              <div className="max-w-lg">
                <p className="text-[11px] sm:text-xs font-bold text-flyora-teal-dark uppercase tracking-wider">
                  {greetingText}
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-flyora-navy tracking-tight leading-tight mt-0.5">
                  {firstName}
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1.5 max-w-md leading-relaxed">
                  Manage your trips, parcel requests, and live delivery milestones in one place.
                </p>
              </div>
            </div>
          </div>

          {/* ─── 4 Crisp Animated KPI Strip (100% Real Data) ─── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
            {/* Total Trips */}
            <div
              onClick={() => validateAction(() => navigate('/traveler'))}
              className="group bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.16)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-teal-50 text-flyora-teal flex items-center justify-center shrink-0 group-hover:bg-flyora-teal group-hover:text-white transition-colors duration-300">
                  <Plane size={17} className="-rotate-45" />
                </div>
                <div className="min-w-0">
                  <div className="text-xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                    {loading && totalTrips === 0 ? '—' : totalTrips}
                  </div>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-1 leading-tight">
                    Total Trips
                  </p>
                </div>
              </div>
            </div>

            {/* Parcel Requests */}
            <div
              onClick={() => validateAction(() => navigate('/sender'))}
              className="group bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.16)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:bg-sky-600 group-hover:text-white transition-colors duration-300">
                  <Package size={17} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className="text-xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                      {loading && totalSender === 0 ? '—' : totalSender}
                    </span>
                    {pendingBookings > 0 && (
                      <span className="text-[10px] sm:text-[11px] font-bold text-amber-600 whitespace-nowrap">
                        {pendingBookings} pending
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-1 leading-tight">
                    Parcel Requests
                  </p>
                </div>
              </div>
            </div>

            {/* Active Bookings */}
            <div
              onClick={() => validateAction(() => navigate('/sender'))}
              className="group bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.16)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-300">
                  <ShieldCheck size={17} />
                </div>
                <div className="min-w-0">
                  <div className="text-xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                    {senderBookings.length}
                  </div>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-1 leading-tight">
                    Matched Bookings
                  </p>
                </div>
              </div>
            </div>

            {/* Trust Score with Animated Progress Bar */}
            <div
              onClick={() => navigate('/trust')}
              className="group bg-white rounded-2xl p-3 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.16)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3.5">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-colors duration-300">
                  <Star size={17} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-1">
                    <span className="text-xl sm:text-2xl font-black text-flyora-navy tracking-tight leading-none">
                      {score}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 whitespace-nowrap">/ 1,000</span>
                  </div>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-0.5 leading-tight">Trust Score</p>
                  <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-1000 ease-out"
                      style={{ width: `${Math.round(scorePercent * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ─── Centerpiece: Bright Interactive Active Journey Card ─── */}
          <div className="bg-white rounded-[24px] p-4 sm:p-7 border border-slate-200/75 shadow-[0_8px_30px_-12px_rgba(10,22,40,0.06)] relative">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 sm:pb-5 border-b border-slate-100 mb-5 sm:mb-6">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <h3 className="text-flyora-navy text-base sm:text-lg font-black tracking-tight whitespace-nowrap">
                  Active Journey
                </h3>
                {activeTrip && (
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${activeTrip.effectiveBadgeClass || 'bg-emerald-50 text-emerald-700 border-emerald-100'}`}>
                    {activeTrip.effectiveStatusLabel || activeTrip.status || 'Active'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  activeTrip
                    ? navigate(activeTrip.airline === 'SENDER_REQUEST' ? `/booking/${activeTrip.id}` : `/trip/${activeTrip.id}`)
                    : navigate('/traveler')
                }
                className="text-flyora-teal hover:text-flyora-navy font-bold text-xs sm:text-sm flex items-center gap-1 transition-colors group whitespace-nowrap shrink-0"
              >
                <span>{activeTrip ? 'View Details' : 'View All'}</span>
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            {activeTrip ? (
              <div
                onClick={() => navigate(activeTrip.airline === 'SENDER_REQUEST' ? `/booking/${activeTrip.id}` : `/trip/${activeTrip.id}`)}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center cursor-pointer group"
              >
                {/* Left 8 cols: Long-Location Resilient Route Grid + 4-Step Visual Milestone Bar */}
                <div className="lg:col-span-8 space-y-6 min-w-0">
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] gap-3 sm:gap-4 items-center">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Origin</p>
                      <p className="text-base sm:text-lg xl:text-xl font-black text-flyora-navy tracking-tight leading-snug break-words mt-0.5">
                        {activeTrip.from_location}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">{activeTrip.departure_date}</p>
                    </div>

                    {/* Dashed Flight Connector */}
                    <div className="flex items-center justify-center relative py-1 sm:py-0">
                      <div className="w-full border-t-2 border-dashed border-teal-200" />
                      <div className="absolute w-9 h-9 rounded-full bg-teal-50 border border-teal-100 text-flyora-teal flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform duration-300">
                        <Plane size={16} className="rotate-45" />
                      </div>
                    </div>

                    <div className="min-w-0 sm:text-right">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Destination</p>
                      <p className="text-base sm:text-lg xl:text-xl font-black text-flyora-navy tracking-tight leading-snug break-words mt-0.5">
                        {activeTrip.to_location}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        {activeTrip.airline && activeTrip.airline !== 'SENDER_REQUEST' ? activeTrip.airline : 'Verified Corridor'}
                      </p>
                    </div>
                  </div>

                  {/* Clean 4-Step Milestone Stepper */}
                  <div className="relative pt-1">
                    <div className="absolute top-4 left-6 right-6 h-[2px] bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-700"
                        style={{ width: `${(activeJourneyStage / 3) * 100}%` }}
                      />
                    </div>
                    <div className="relative grid grid-cols-4 gap-1 sm:gap-2">
                      {['Listed', 'Matched', 'In Transit', 'OTP Handover'].map((label, idx) => {
                        const done = idx <= activeJourneyStage;
                        return (
                          <div key={label} className="flex flex-col items-center text-center">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
                                done
                                  ? 'bg-flyora-teal text-white shadow-xs'
                                  : 'bg-slate-100 text-slate-400 border border-slate-200'
                              }`}
                            >
                              {done ? <CheckCircle2 size={13} /> : idx + 1}
                            </div>
                            <span className={`text-[10px] sm:text-[11px] leading-tight mt-1.5 font-bold ${done ? 'text-flyora-navy' : 'text-slate-400'}`}>
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 4 cols: Available Space Progress Box */}
                <div className="lg:col-span-4 rounded-2xl bg-[#F6FAFA] border border-teal-100/80 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Available Space</span>
                    <Package size={15} className="text-flyora-teal" />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight">
                      {activeTrip.available_weight}
                    </span>
                    <span className="text-sm font-bold text-slate-400">
                      / {activeTrip.capacity_weight} KG
                    </span>
                  </div>
                  <div className="mt-3.5 h-2 w-full bg-teal-100/70 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-700"
                      style={{ width: `${availableRatio}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 sm:py-10 flex flex-col items-center justify-center text-center">
                <FoldedMapIllustration />
                <h4 className="text-flyora-navy text-lg sm:text-xl font-black mt-5 mb-1.5">
                  No Active Trips
                </h4>
                <p className="text-slate-500 text-xs sm:text-sm max-w-sm mx-auto leading-relaxed mb-5 font-medium">
                  Register your upcoming travel schedule to monitor your available baggage space.
                </p>
                <button
                  onClick={() => validateAction(() => navigate('/traveler/new'))}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition-all active:scale-95 flex items-center gap-2"
                >
                  <span>+ Post a New Trip</span>
                </button>
              </div>
            )}
          </div>

          {/* ─── Bottom 2-Column Consumer Grid (Upcoming Trips + Recent Activity, Zero Charts) ─── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* Left (7 cols): Upcoming Trips */}
            <div className="lg:col-span-7 bg-white rounded-[24px] p-5 sm:p-6 border border-slate-200/75 shadow-[0_4px_20px_-10px_rgba(10,22,40,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-flyora-navy text-base font-black tracking-tight">Upcoming Trips</h3>
                  <p className="text-slate-400 text-xs mt-0.5">Your scheduled journeys</p>
                </div>
                <button
                  onClick={() => navigate('/traveler')}
                  className="text-xs font-bold text-flyora-teal hover:text-flyora-navy flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {upcomingTrips.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {upcomingTrips.map((trip: any) => (
                    <div
                      key={trip.id}
                      onClick={() => navigate(`/trip/${trip.id}`)}
                      className="py-3.5 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/80 px-2 -mx-2 rounded-xl transition-colors group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 text-flyora-teal flex items-center justify-center shrink-0">
                          <Calendar size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-bold text-flyora-navy leading-snug">
                            <span className="break-words">{trip.from_location}</span>
                            <ArrowRight size={12} className="text-flyora-teal shrink-0" />
                            <span className="break-words">{trip.to_location}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            {trip.departure_date}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-black text-flyora-teal-dark bg-teal-50 px-2.5 py-1 rounded-full border border-teal-100">
                          {trip.available_weight} KG
                        </span>
                        <ArrowRight size={14} className="text-slate-300 group-hover:text-flyora-teal group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-xs font-medium text-slate-400 mb-3">No additional upcoming trips scheduled.</p>
                  <button
                    type="button"
                    onClick={() => validateAction(() => navigate('/traveler/new'))}
                    className="text-xs font-bold text-flyora-teal hover:underline"
                  >
                    + Add a flight trip
                  </button>
                </div>
              )}
            </div>

            {/* Right (5 cols): Recent Parcel Requests & Bookings Activity */}
            <div className="lg:col-span-5 bg-white rounded-[24px] p-5 sm:p-6 border border-slate-200/75 shadow-[0_4px_20px_-10px_rgba(10,22,40,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-flyora-navy text-base font-black tracking-tight">Recent Activity</h3>
                  <p className="text-slate-400 text-xs mt-0.5">Latest requests &amp; bookings</p>
                </div>
                <button
                  onClick={() => navigate('/sender')}
                  className="text-xs font-bold text-flyora-teal hover:text-flyora-navy flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {recentActivities.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {recentActivities.map((act) => (
                    <div
                      key={act.id}
                      onClick={() => navigate(act.route)}
                      className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 px-2 -mx-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 text-flyora-teal flex items-center justify-center shrink-0">
                          {act.kind === 'booking' ? <Clock size={15} /> : <Package size={15} />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-flyora-navy truncate">{act.title}</p>
                          <p className="text-[11px] text-slate-400 font-medium truncate">{act.sub}</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 shrink-0">
                        {act.date || act.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-xs font-medium text-slate-400 mb-3">No recent parcel activity yet.</p>
                  <button
                    type="button"
                    onClick={() => validateAction(() => navigate('/sender/new'))}
                    className="text-xs font-bold text-flyora-teal hover:underline"
                  >
                    + Post a parcel request
                  </button>
                </div>
              )}
            </div>

          </div>

        </div>
      </main>

      <KycValidationModal isOpen={isModalOpen} onClose={closeModal} kycStatus={kycStatus} />
      <WelcomeToFlyoraModal isOpen={showWelcomeModal} onClose={handleCloseWelcomeModal} />
    </div>
  );
};

export default DashboardPage;
