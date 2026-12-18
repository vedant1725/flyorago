import React, { useState, useEffect, useMemo } from 'react';
import { TripItinerary } from '../components/TripItinerary';
import { MarketplaceDialog } from '../components/MarketplaceDialog';
import { Sidebar } from '../components/Sidebar';
import { useNavigate } from 'react-router-dom';
import {
  Plane, Search, Plus, CalendarDays, Package, Wallet,
  CheckCircle2, Trash2, Eye, X, ArrowRight
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { deriveEffectiveTripStatus, getLinkedBookingsForTrip } from '../utils/tripStatus';
import { useKycValidation } from '../hooks/useKycValidation';
import { KycValidationModal } from '../components/ui/KycValidationModal';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import '../pages/dashboard.css';

const TravelerPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { validateAction, isModalOpen: isKycModalOpen, closeModal: closeKycModal, kycStatus } = useKycValidation();

  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [trips, setTrips] = useState<any[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const [matchingTrip, setMatchingTrip] = useState<{ id: number; from_location: string; to_location: string } | null>(null);
  const [bookingRequests, setBookingRequests] = useState<any[]>([]);
  const [totalEarnings, setTotalEarnings] = useState<number>(0);
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [deliveredCount, setDeliveredCount] = useState<number>(0);

  const fetchData = async () => {
    try {
      const res = await apiFetch('/api/traveler/dashboard-overview/?workspace_only=1', { cache: 'no-store' });
      const data = res?.data || {};

      if (Array.isArray(data.trips)) {
        const filtered = data.trips.filter((t: any) => t.airline !== 'SENDER_REQUEST');
        setTrips(filtered);
      }
      if (Array.isArray(data.bookings)) {
        setBookingRequests(data.bookings);
      }
      if (typeof data.total_earnings === 'number') {
        setTotalEarnings(data.total_earnings);
      }
      if (typeof data.completed_trips === 'number') {
        setCompletedCount(data.completed_trips);
      }
      if (typeof data.delivered_packages === 'number') {
        setDeliveredCount(data.delivered_packages);
      }
    } catch (err: any) {
      console.error("Error fetching traveler overview, falling back to /api/trips/:", err);
      try {
        const fallbackRes = await apiFetch('/api/trips/?user_only=true', { cache: 'no-store' });
        const list = Array.isArray(fallbackRes?.data)
          ? fallbackRes.data
          : (Array.isArray(fallbackRes?.results) ? fallbackRes.results : (Array.isArray(fallbackRes) ? fallbackRes : []));
        const filtered = list.filter((t: any) => t.airline !== 'SENDER_REQUEST');
        setTrips(filtered);
      } catch (fallbackErr) {
        console.error("Fallback trips fetch failed:", fallbackErr);
      }
    } finally {
      setLoadingTrips(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const { lastMessage } = useSocket();

  useEffect(() => {
    if (lastMessage) {
      fetchData();
    }
  }, [lastMessage]);

  const handleDeleteTrip = async (id: number | string) => {
    if (!window.confirm("Are you sure you want to delete this trip?")) return;
    try {
      const res = await apiFetch(`/api/trips/${id}/`, { method: 'DELETE' });
      if (res?.status === 'success' || res?.data) {
        addToast?.("Trip deleted successfully", "success");
        setTrips(prev => prev.filter(t => t.id !== id));
      }
    } catch (err: any) {
      console.error("Failed to delete trip:", err);
      addToast?.("Failed to delete trip", "error");
    }
  };

  // Enrich trips with real booking-derived lifecycle status
  const enrichedTrips = useMemo(() => {
    return trips.map((t) => {
      const linked = getLinkedBookingsForTrip(t, bookingRequests);
      const tripReqs = linked.filter((r: any) => r.status !== 'CANCELLED' && r.status !== 'REJECTED');
      const statusMeta = deriveEffectiveTripStatus(t, linked);
      return { trip: t, tripReqs, statusMeta };
    });
  }, [trips, bookingRequests]);

  const activeTripsCount = useMemo(() => {
    return enrichedTrips.filter((x) => !x.statusMeta.isCompleted && !x.statusMeta.isCancelled).length;
  }, [enrichedTrips]);

  const inProgressTripsCount = useMemo(() => {
    return enrichedTrips.filter((x) => x.statusMeta.isInProgress).length;
  }, [enrichedTrips]);

  const effectiveCompletedCount = useMemo(() => {
    const derivedCompleted = enrichedTrips.filter((x) => x.statusMeta.isCompleted).length;
    return Math.max(completedCount, derivedCompleted);
  }, [completedCount, enrichedTrips]);

  const selected = enrichedTrips.find(({ trip }) => trip.id === detailsId);
  const detailsButton = (id: number) => (
    <button type="button" aria-haspopup="dialog" aria-label={`View trip #${id} details`}
      onClick={() => setDetailsId(id)}
      className="inline-flex cursor-pointer items-center gap-1.5 self-start text-xs font-bold text-teal-700 hover:text-teal-900 mb-3 after:absolute after:inset-0 after:rounded-[22px] focus-visible:after:ring-2 focus-visible:after:ring-teal-600">
      View trip details <ArrowRight size={14} />
    </button>
  );

  // Filtered trips list
  const filteredTrips = useMemo(() => {
    const q = (filterText || headerSearchQuery).toLowerCase().trim();
    return enrichedTrips.filter(({ trip: t, statusMeta }) => {
      const matchesSearch = !q ||
        (t.from_location && t.from_location.toLowerCase().includes(q)) ||
        (t.to_location && t.to_location.toLowerCase().includes(q)) ||
        (t.available_weight && String(t.available_weight).includes(q)) ||
        statusMeta.label.toLowerCase().includes(q);
      const matchesStatus = !statusFilter ||
        (statusFilter === 'Completed' && statusMeta.isCompleted) ||
        (statusFilter === 'In Progress' && statusMeta.isInProgress) ||
        (statusFilter === 'Active' && !statusMeta.isCompleted && !statusMeta.isCancelled);
      return matchesSearch && matchesStatus;
    });
  }, [enrichedTrips, filterText, headerSearchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-[#FFFDFB] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <Sidebar activeItem="Trip" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col min-h-screen relative pb-28 lg:pb-12">
        {/* Subtle Ambient Flyora Teal Background Wave */}
        <div className="absolute top-0 right-0 w-full h-[460px] overflow-hidden pointer-events-none -z-0">
          <svg className="w-full h-full" viewBox="0 0 1440 460" fill="none" preserveAspectRatio="none">
            <path
              d="M620 0 C860 130, 1120 40, 1440 140 L1440 0 Z"
              fill="#F0FDFA"
              fillOpacity="0.75"
            />
            <path
              d="M450 0 C680 180, 1020 200, 1440 70 L1440 0 Z"
              fill="#CCFBF1"
              fillOpacity="0.4"
            />
          </svg>
        </div>

        {/* ─── Top Header (Global Search + Notification + Profile) ─── */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-8 xl:px-10 shrink-0 gap-3 sm:gap-6 relative z-30">
          {/* Global Search Pill */}
          <div className="relative flex-1 max-w-md">
            <div className="flex items-center gap-3 bg-white border border-slate-200/80 hover:border-slate-300 rounded-full px-4 py-2.5 shadow-[0_2px_8px_rgba(10,22,40,0.02)] transition-all">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={headerSearchQuery}
                onChange={e => setHeaderSearchQuery(e.target.value)}
                placeholder="Search routes, weight..."
                className="flex-1 bg-transparent text-sm text-slate-800 font-medium border-0 outline-none ring-0 placeholder:text-slate-400"
              />
              {headerSearchQuery ? (
                <button onClick={() => setHeaderSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                  <X size={14} />
                </button>
              ) : (
                <span className="hidden sm:inline-block text-[11px] font-medium text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full select-none">
                  Ctrl K
                </span>
              )}
            </div>
          </div>

          {/* Right Header Icons */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <NotificationDropdown />
            <HeaderProfileDropdown />
          </div>
        </header>

        {/* ─── Body Content (Matching User Dashboard Google/Meta Clean Aesthetic) ─── */}
        <div className="px-4 sm:px-8 xl:px-10 space-y-6 relative z-20">

          {/* ─── Clean Atmospheric Hero Card (Properly Framed Faces & Subject) ─── */}
          <div className="relative rounded-[24px] overflow-hidden bg-white border border-slate-200/75 shadow-[0_8px_30px_-12px_rgba(10,22,40,0.06)] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="relative z-10 max-w-lg flex-1">
              <p className="text-[11px] font-bold text-flyora-teal-dark uppercase tracking-wider">
                Traveler Workspace
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-tight mt-0.5">
                Trip <span className="text-flyora-teal">& Earn</span>
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1.5 max-w-md leading-relaxed">
                Share spare luggage capacity on verified routes and track live escrow payouts.
              </p>

              <div className="mt-4">
                <button
                  onClick={() => validateAction(() => navigate('/traveler/new'))}
                  className="bg-flyora-teal hover:bg-[#0F766E] text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-[0_8px_20px_-6px_rgba(13,148,136,0.35)] hover:-translate-y-0.5 transition-all active:scale-95 inline-flex items-center gap-1.5"
                >
                  <Plus size={16} strokeWidth={2.5} />
                  <span>Post New Trip</span>
                </button>
              </div>
            </div>

            <div className="hidden md:block relative w-[300px] lg:w-[360px] h-[180px] lg:h-[200px] rounded-2xl overflow-hidden border border-slate-200/70 bg-slate-50 shrink-0 shadow-xs">
              <img
                src="/images/hero-mob-traveler.jpg"
                alt="Verified Traveler at Airport"
                className="w-full h-full object-cover object-[50%_15%]"
              />
            </div>
          </div>

          {/* ─── 4 Crisp Minimalist KPI Tiles (Identical to Dashboard) ─── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            <div className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.14)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 text-flyora-teal flex items-center justify-center shrink-0 group-hover:bg-flyora-teal group-hover:text-white transition-colors duration-300">
                  <Wallet size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-black text-flyora-navy tracking-tight leading-none">
                    ₹{totalEarnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <p className="text-xs font-semibold text-slate-500 mt-1 truncate">Total Earnings</p>
                </div>
              </div>
            </div>

            <div
              onClick={() => setStatusFilter('Active')}
              className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.14)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:bg-sky-600 group-hover:text-white transition-colors duration-300">
                  <Plane size={19} className="-rotate-45" />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                    {activeTripsCount}
                  </div>
                  <p className="text-xs font-semibold text-slate-500 mt-1 truncate">Active Routes</p>
                </div>
              </div>
            </div>

            <div
              onClick={() => setStatusFilter('Completed')}
              className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.14)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-300">
                  <CheckCircle2 size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                    {effectiveCompletedCount}
                  </div>
                  <p className="text-xs font-semibold text-slate-500 mt-1 truncate">Completed Trips</p>
                </div>
              </div>
            </div>

            <div className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/75 shadow-[0_4px_18px_-8px_rgba(10,22,40,0.06)] hover:shadow-[0_14px_32px_-10px_rgba(13,148,136,0.14)] hover:border-teal-200/80 hover:-translate-y-0.5 transition-all duration-300">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 text-flyora-navy flex items-center justify-center shrink-0 group-hover:bg-flyora-navy group-hover:text-white transition-colors duration-300">
                  <Package size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-2xl sm:text-3xl font-black text-flyora-navy tracking-tight leading-none">
                    {deliveredCount}
                  </div>
                  <p className="text-xs font-semibold text-slate-500 mt-1 truncate">Parcels Delivered</p>
                </div>
              </div>
            </div>
          </div>

          {/* ─── My Trips Section Header + Clean Segmented Filter Pills ─── */}
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-flyora-navy tracking-tight">My Trips</h2>
                <p className="text-xs text-slate-500 font-medium">Real-time route availability and delivery status</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Clean Google/Meta Segmented Filter Bar */}
                <div className="inline-flex items-center p-1 bg-slate-100/90 border border-slate-200/75 rounded-xl gap-0.5">
                  {[
                    { key: '', label: 'All', count: enrichedTrips.length },
                    { key: 'Active', label: 'Active', count: activeTripsCount },
                    { key: 'In Progress', label: 'In Progress', count: inProgressTripsCount },
                    { key: 'Completed', label: 'Completed', count: effectiveCompletedCount },
                  ].map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key || 'all'}
                        type="button"
                        onClick={() => setStatusFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                          active
                            ? 'bg-white text-flyora-navy shadow-xs'
                            : 'text-slate-500 hover:text-flyora-navy'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? 'bg-teal-50 text-flyora-teal font-extrabold' : 'text-slate-400'}`}>
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Secondary compact route filter */}
                <div className="relative w-full sm:w-52">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={e => setFilterText(e.target.value)}
                    placeholder="Filter city or weight..."
                    className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200/80 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-flyora-teal transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>

            {/* Content: Empty State OR Clean Minimalist Trip Cards */}
            {loadingTrips ? (
              <p role="status" className="text-sm text-slate-500 py-8 text-center">Loading trips…</p>
            ) : filteredTrips.length === 0 ? (
              <div className="bg-white rounded-[24px] border border-slate-200/75 shadow-[0_4px_20px_-10px_rgba(10,22,40,0.05)] p-12 sm:p-14 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/75 flex items-center justify-center text-slate-400 mb-3.5">
                  <Plane size={22} className="transform -rotate-45" />
                </div>
                <h3 className="text-flyora-navy text-base font-black mb-1">No trips found</h3>
                <p className="text-slate-500 text-xs max-w-sm mx-auto leading-relaxed mb-5 font-medium">
                  Post a new trip route or adjust your status filter to view other journeys.
                </p>
                <button
                  onClick={() => validateAction(() => navigate('/traveler/new'))}
                  className="bg-flyora-teal hover:bg-[#0F766E] text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                >
                  <Plus size={15} strokeWidth={2.5} />
                  <span>Post New Trip</span>
                </button>
              </div>
            ) : (
              /* Clean Google/Meta Cards Grid */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredTrips.map(({ trip: t, tripReqs, statusMeta }) => {
                  if (statusMeta.isCompleted) {
                    return (
                      <div
                        key={t.id}
                        className="group relative bg-slate-50/85 hover:bg-white rounded-[22px] border border-slate-200/90 hover:border-emerald-300/80 shadow-[0_2px_12px_-6px_rgba(10,22,40,0.04)] hover:shadow-[0_12px_28px_-12px_rgba(10,22,40,0.1)] transition-all duration-200 p-5 flex flex-col justify-between"
                      >
                        <div>
                          {/* Clean Minimalist Completed Header */}
                          <div className="flex items-center justify-between gap-2 mb-3.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-500 tracking-tight">TRIP #{t.id}</span>
                              <span className="text-[11px] font-medium text-slate-400">• {t.departure_date}</span>
                            </div>
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                              <CheckCircle2 size={11} className="text-emerald-600" />
                              <span>Completed</span>
                            </span>
                          </div>

                          {/* Calm Route Row with Check Node */}
                          <div className="grid grid-cols-[minmax(0,1fr)_52px_minmax(0,1fr)] items-center gap-2 mb-4">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Origin</p>
                              <p className="text-sm font-black text-flyora-navy truncate mt-0.5" title={t.from_location}>{t.from_location}</p>
                            </div>
                            <div className="flex items-center justify-center relative">
                              <div className="w-full border-t border-dashed border-emerald-300" />
                              <div className="absolute w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                                <CheckCircle2 size={14} />
                              </div>
                            </div>
                            <div className="min-w-0 text-right">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Destination</p>
                              <p className="text-sm font-black text-flyora-navy truncate mt-0.5" title={t.to_location}>{t.to_location}</p>
                            </div>
                          </div>

                          {/* Clean Completion & Payout Summary Bar */}
                          <div className="bg-white rounded-xl p-3 border border-slate-200/75 mb-4 space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-500">Delivery Milestone</span>
                              <span className="font-bold text-emerald-700">100% Delivered</span>
                            </div>
                            <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full w-full bg-emerald-500 rounded-full" />
                            </div>
                            <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-xs">
                              <span className="text-slate-500 font-medium">
                                Rate <strong className="text-flyora-navy">₹{t.price_per_kg}/kg</strong>
                              </span>
                              {statusMeta.totalEarned > 0 ? (
                                <span className="font-black text-emerald-700">
                                  +₹{statusMeta.totalEarned.toFixed(2)} Settled
                                </span>
                              ) : (
                                <span className="font-semibold text-slate-600">
                                  {statusMeta.completedBookingsCount || 1} Parcel
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {detailsButton(t.id)}
                        <div className="relative flex items-center justify-between gap-2 pt-1">
                          <button
                            onClick={() => navigate(`/trip/${t.id}`)}
                            className="flex-1 bg-white border border-slate-200/90 hover:border-flyora-teal text-flyora-navy hover:text-flyora-teal text-xs font-bold py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5"
                          >
                            <Eye size={14} />
                            <span>View Summary</span>
                            {tripReqs.length > 0 && (
                              <span className="bg-slate-100 text-slate-600 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full">
                                {tripReqs.length}
                              </span>
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteTrip(t.id)}
                            className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 flex items-center justify-center transition-colors"
                            title="Delete Trip"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={t.id}
                      className="group relative bg-white rounded-[22px] border border-slate-200/80 shadow-[0_4px_20px_-10px_rgba(10,22,40,0.05)] hover:border-teal-200/90 hover:shadow-[0_14px_30px_-12px_rgba(13,148,136,0.14)] hover:-translate-y-0.5 transition-all duration-200 p-5 flex flex-col justify-between"
                    >
                      <div>
                        {/* Card Top Row */}
                        <div className="flex items-center justify-between gap-2 mb-3.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-flyora-navy tracking-tight">TRIP #{t.id}</span>
                            <span className="text-[11px] font-medium text-slate-400">• {t.departure_date}</span>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}>
                            {statusMeta.isInProgress && (
                              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                            )}
                            <span>{statusMeta.label}</span>
                          </span>
                        </div>

                        {/* Clean Dashed Plane Route Connector */}
                        <div className="grid grid-cols-[minmax(0,1fr)_52px_minmax(0,1fr)] items-center gap-2 mb-4">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Origin</p>
                            <p className="text-sm font-black text-flyora-navy truncate mt-0.5" title={t.from_location}>{t.from_location}</p>
                          </div>
                          <div className="flex items-center justify-center relative">
                            <div className="w-full border-t border-dashed border-teal-200" />
                            <div className="absolute w-7 h-7 rounded-full bg-teal-50 border border-teal-100 text-flyora-teal flex items-center justify-center group-hover:scale-105 transition-transform">
                              <Plane size={13} className="rotate-45" />
                            </div>
                          </div>
                          <div className="min-w-0 text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Destination</p>
                            <p className="text-sm font-black text-flyora-navy truncate mt-0.5" title={t.to_location}>{t.to_location}</p>
                          </div>
                        </div>

                        {/* Subtle Live Milestone Bar (Only when a booking is active) */}
                        {statusMeta.isInProgress && (
                          <div className="mb-3.5 bg-slate-50/80 border border-slate-200/60 rounded-xl px-3 py-2">
                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                              <span>Live Milestone</span>
                              <span className="text-flyora-teal font-extrabold">{statusMeta.progressPercent}%</span>
                            </div>
                            <div className="h-1 w-full bg-slate-200/70 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-flyora-teal rounded-full transition-all duration-500"
                                style={{ width: `${statusMeta.progressPercent}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {t.stops?.length > 0 && (
                          <p className="mb-2 text-xs text-slate-500 break-words">Via {t.stops.map((s: { city: string }) => s.city).join(' → ')} · Check space per section in Find Parcel</p>
                        )}
                        {/* Clean Spec Metrics Strip */}
                        <div className="grid grid-cols-2 gap-2 mb-4 bg-slate-50/75 p-2.5 rounded-xl border border-slate-100">
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{t.stops?.length ? 'Full route space' : 'Available Space'}</p>
                            <p className="text-xs font-black text-flyora-navy mt-0.5">{t.available_weight} KG</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] text-slate-400 font-bold uppercase">Rate</p>
                            <p className="text-xs font-black text-flyora-teal mt-0.5">₹{t.price_per_kg}/kg</p>
                          </div>
                        </div>
                      </div>

                      {detailsButton(t.id)}
                      <div className="relative pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        {t.status === 'Active' && (Number(t.available_weight) > 0 || t.stops?.length > 0) && !statusMeta.isCancelled && (
                          <button onClick={() => validateAction(() => setMatchingTrip(t))}
                            className="flex-1 bg-white border border-slate-200/90 hover:border-flyora-teal text-flyora-navy hover:text-flyora-teal text-xs font-bold py-2.5 px-2 rounded-xl transition flex items-center justify-center gap-1.5">
                            <Search size={13} /> Find Parcel
                          </button>
                        )}
                        <button
                          onClick={() => navigate(`/trip/${t.id}`)}
                          className="flex-1 bg-flyora-navy hover:bg-flyora-teal text-white text-xs font-bold py-2.5 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Eye size={14} />
                          <span>{statusMeta.isInProgress ? 'Manage Request' : 'View Requests'}</span>
                          {tripReqs.length > 0 && (
                            <span className="bg-white/20 text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full">
                              {tripReqs.length}
                            </span>
                          )}
                          <ArrowRight size={12} className="opacity-70" />
                        </button>
                        <button
                          onClick={() => handleDeleteTrip(t.id)}
                          className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 flex items-center justify-center transition-colors"
                          title="Delete Trip"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </main>

      {selected && <TripItinerary trip={selected.trip} status={selected.statusMeta.label} onClose={() => setDetailsId(null)} />}
      {matchingTrip && <MarketplaceDialog source={matchingTrip} onClose={() => setMatchingTrip(null)} />}
      <KycValidationModal isOpen={isKycModalOpen} onClose={closeKycModal} kycStatus={kycStatus} />
    </div>
  );
};

export default TravelerPage;
