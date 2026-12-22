import React, { useEffect, useState, useCallback } from 'react';
import {
  ShoppingBag, Plane, ShieldCheck, Search, Plus, X, ArrowRight,
  CheckCircle2, Lock, PackageCheck, AlertTriangle, Sparkles, Clock,
  Globe, IndianRupee, Receipt, KeyRound, ExternalLink, RefreshCw
} from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import { apiFetch } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { ALL_COUNTRIES } from '../data/countries';
import './dashboard.css';

interface UserSummary {
  id: number;
  email: string;
  full_name: string;
  kyc_verified: boolean;
}

interface BuyCarryRequest {
  id: string;
  buyer: number;
  buyer_info: UserSummary;
  product_title: string;
  product_url: string;
  category: string;
  quantity: number;
  estimated_item_price: string;
  currency: string;
  estimated_item_price_inr: string;
  delivery_reward_inr: string;
  origin_country: string;
  origin_city: string;
  destination_city: string;
  needed_by_date: string;
  notes: string;
  status: string;
  offers_count: number;
}

interface BuyCarryAvailability {
  id: string;
  traveler: number;
  traveler_info: UserSummary;
  origin_country: string;
  origin_city: string;
  destination_city: string;
  departure_date: string;
  arrival_date: string;
  flight_number: string;
  max_item_budget_inr: string;
  min_reward_inr: string;
  available_weight_kg: string;
  accepted_categories: string[];
  notes: string;
  status: string;
}

interface BuyCarryOffer {
  id: string;
  offer_type: 'TRAVELER_OFFER' | 'BUYER_DIRECT_REQUEST';
  buyer: number;
  traveler: number;
  buyer_info: UserSummary;
  traveler_info: UserSummary;
  product_title: string;
  product_url: string;
  quantity: number;
  quoted_item_price_inr: string;
  delivery_reward_inr: string;
  platform_fee_inr: string;
  total_escrow_inr: string;
  estimated_delivery_date: string;
  flight_number: string;
  message: string;
  status: string;
}

interface BuyCarryOrder {
  id: string;
  order_number: string;
  buyer: number;
  traveler: number;
  buyer_info: UserSummary;
  traveler_info: UserSummary;
  product_title: string;
  product_url: string;
  origin_country: string;
  destination_city: string;
  flight_number: string;
  estimated_delivery_date: string;
  item_amount_inr: string;
  delivery_reward_inr: string;
  platform_fee_inr: string;
  total_escrow_inr: string;
  status: string;
  buyer_handover_otp?: string | null;
  dispute_reason: string;
  proofs: Array<{ id: string; proof_type: string; external_url: string; image: string | null; caption: string }>;
}

const CATEGORIES = [
  { value: 'ELECTRONICS', label: 'Electronics & Gadgets' },
  { value: 'COSMETICS', label: 'Cosmetics & Skincare' },
  { value: 'FASHION', label: 'Fashion & Footwear' },
  { value: 'MEDICINE', label: 'OTC / Wellness' },
  { value: 'FOOD_SNACKS', label: 'Packaged Food & Chocolates' },
  { value: 'LUXURY', label: 'Duty-Free & Luxury' },
  { value: 'OTHER', label: 'Other' },
];

const DEFAULT_FX_RATES: Record<string, number> = {
  INR: 1,
  USD: 86.5,
  AED: 23.55,
  GBP: 109.2,
  EUR: 91.4,
  CAD: 60.8,
  AUD: 54.9,
  SGD: 64.2,
  JPY: 0.56,
};

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'bg-teal-50 text-teal-700 border-teal-200',
  ACTIVE: 'bg-teal-50 text-teal-700 border-teal-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  AWAITING_PAYMENT: 'bg-amber-50 text-amber-700 border-amber-200',
  ESCROW_LOCKED: 'bg-blue-50 text-blue-700 border-blue-200',
  PURCHASED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_TRANSIT: 'bg-purple-50 text-purple-700 border-purple-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DISPUTED: 'bg-rose-50 text-rose-700 border-rose-200',
  REFUNDED: 'bg-slate-100 text-slate-700 border-slate-200',
  REJECTED: 'bg-rose-50 text-rose-600 border-rose-200',
};

const MODAL_INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 font-medium outline-none transition-all duration-200 focus:border-flyora-teal focus:ring-4 focus:ring-teal-500/10 placeholder:text-slate-400';

const MODAL_LABEL_CLS = 'block text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1.5';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'teal' | 'emerald';
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}

const BuyCarryModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  icon,
  accent = 'navy',
  maxWidth = 'max-w-2xl',
  onClose,
  children,
}) => {
  const headerGradient =
    accent === 'teal'
      ? 'from-flyora-teal via-teal-600 to-emerald-600'
      : accent === 'emerald'
      ? 'from-emerald-600 to-teal-700'
      : 'from-flyora-navy via-[#0F2442] to-teal-900';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4 animate-[bcFadeIn_180ms_ease-out]"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`bg-white rounded-[28px] ${maxWidth} w-full shadow-[0_24px_60px_rgba(10,22,40,0.22)] border border-slate-200/80 overflow-hidden max-h-[92vh] flex flex-col animate-[bcSlideUp_240ms_cubic-bezier(0.16,1,0.3,1)]`}
      >
        <div className={`bg-gradient-to-r ${headerGradient} px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
              {icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">{title}</h2>
              {subtitle && <p className="text-xs text-white/80 truncate mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all duration-200 hover:rotate-90 shrink-0"
          >
            <X size={17} />
          </button>
        </div>
        <div className="p-6 sm:p-8 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

const BuyCarryPage: React.FC = () => {
  const { success, error: showError } = useToast();
  const [activeTab, setActiveTab] = useState<'requests' | 'travelers' | 'offers' | 'orders'>('requests');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [requests, setRequests] = useState<BuyCarryRequest[]>([]);
  const [availabilities, setAvailabilities] = useState<BuyCarryAvailability[]>([]);
  const [offers, setOffers] = useState<BuyCarryOffer[]>([]);
  const [orders, setOrders] = useState<BuyCarryOrder[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [fxRates, setFxRates] = useState<Record<string, number>>(DEFAULT_FX_RATES);

  // Modals
  const [showPostRequestModal, setShowPostRequestModal] = useState(false);
  const [showPostTripModal, setShowPostTripModal] = useState(false);
  const [offerTargetRequest, setOfferTargetRequest] = useState<BuyCarryRequest | null>(null);
  const [directTargetAvail, setDirectTargetAvail] = useState<BuyCarryAvailability | null>(null);
  const [otpOrder, setOtpOrder] = useState<BuyCarryOrder | null>(null);
  const [proofOrder, setProofOrder] = useState<BuyCarryOrder | null>(null);

  // Forms
  const [reqForm, setReqForm] = useState({
    product_title: '',
    product_url: '',
    category: 'ELECTRONICS',
    quantity: 1,
    estimated_item_price: '',
    currency: 'AED',
    delivery_reward_inr: '',
    origin_country: 'UAE',
    origin_city: '',
    destination_city: '',
    needed_by_date: '',
    notes: '',
  });

  const [tripForm, setTripForm] = useState({
    origin_country: '',
    origin_city: '',
    destination_city: '',
    departure_date: '',
    arrival_date: '',
    flight_number: '',
    max_item_budget_inr: '',
    min_reward_inr: '',
    available_weight_kg: '',
    notes: '',
  });

  const [offerForm, setOfferForm] = useState({
    quoted_item_price_inr: '',
    delivery_reward_inr: '',
    estimated_delivery_date: '',
    flight_number: '',
    message: '',
  });

  const [directForm, setDirectForm] = useState({
    product_title: '',
    product_url: '',
    quantity: 1,
    quoted_item_price_inr: '',
    delivery_reward_inr: '',
    message: '',
  });

  const [otpInput, setOtpInput] = useState('');
  const [proofForm, setProofForm] = useState({
    proof_type: 'PURCHASE_RECEIPT',
    external_url: '',
    caption: '',
  });
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTip, setAiTip] = useState('');
  const [aiPriceSource, setAiPriceSource] = useState<string>('');

  useEffect(() => {
    const uid = localStorage.getItem('flyora_user_id');
    const uemail = localStorage.getItem('flyora_user_email');
    if (uid) setCurrentUserId(String(uid));
    if (uemail) setCurrentUserEmail(uemail.toLowerCase());
  }, []);

  const isCurrentUser = (id?: number | string | null, email?: string | null) => {
    if (currentUserId && id != null && String(id) === currentUserId) return true;
    if (currentUserEmail && email && email.toLowerCase() === currentUserEmail) return true;
    return false;
  };

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const qParam = searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : '';
      const [reqs, avails, offs, ords, fx] = await Promise.all([
        apiFetch(`/api/buy-carry/requests/${qParam}`),
        apiFetch(`/api/buy-carry/availabilities/${qParam}`),
        apiFetch('/api/buy-carry/offers/'),
        apiFetch('/api/buy-carry/orders/'),
        apiFetch('/api/buy-carry/fx-rates/').catch(() => null),
      ]);
      if (fx?.rates_to_inr) setFxRates(fx.rates_to_inr);
      setRequests(Array.isArray(reqs) ? reqs : reqs?.results || []);
      setAvailabilities(Array.isArray(avails) ? avails : avails?.results || []);
      setOffers(Array.isArray(offs) ? offs : offs?.results || []);
      setOrders(Array.isArray(ords) ? ords : ords?.results || []);
    } catch (err: any) {
      showError(err?.message || 'Failed to load Buy & Carry data');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, showError]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/buy-carry/requests/', {
        method: 'POST',
        body: JSON.stringify(reqForm),
      });
      success('Buy & Carry request posted!');
      setShowPostRequestModal(false);
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Could not post request (ensure KYC is approved)');
    }
  };

  const handleCreateAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/buy-carry/availabilities/', {
        method: 'POST',
        body: JSON.stringify({ ...tripForm, accepted_categories: ['ELECTRONICS', 'COSMETICS', 'FASHION', 'LUXURY'] }),
      });
      success('Traveler Buy & Carry availability published!');
      setShowPostTripModal(false);
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Could not publish availability (ensure KYC is approved)');
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTargetRequest) return;
    try {
      await apiFetch(`/api/buy-carry/requests/${offerTargetRequest.id}/offers/`, {
        method: 'POST',
        body: JSON.stringify(offerForm),
      });
      success('Offer sent to buyer!');
      setOfferTargetRequest(null);
      setActiveTab('offers');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Failed to submit offer');
    }
  };

  const handleDirectRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directTargetAvail) return;
    try {
      await apiFetch(`/api/buy-carry/availabilities/${directTargetAvail.id}/request-item/`, {
        method: 'POST',
        body: JSON.stringify(directForm),
      });
      success('Direct Buy & Carry request sent to traveler!');
      setDirectTargetAvail(null);
      setActiveTab('offers');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Failed to send direct request');
    }
  };

  const handleAcceptOffer = async (offerId: string) => {
    try {
      await apiFetch(`/api/buy-carry/offers/${offerId}/accept/`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `accept-${offerId}-${Date.now()}` },
        body: JSON.stringify({}),
      });
      success('Offer accepted! Order created for Escrow payment.');
      setActiveTab('orders');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Failed to accept offer');
    }
  };

  const handlePayEscrowWallet = async (orderId: string) => {
    try {
      await apiFetch(`/api/buy-carry/orders/${orderId}/verify-payment/`, {
        method: 'POST',
        body: JSON.stringify({ payment_reference: `WALLET-${Date.now()}`, use_wallet: true }),
      });
      success('Escrow locked from wallet! Traveler notified to purchase.');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Wallet escrow payment failed');
    }
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofOrder) return;
    try {
      await apiFetch(`/api/buy-carry/orders/${proofOrder.id}/upload-proof/`, {
        method: 'POST',
        body: JSON.stringify(proofForm),
      });
      success('Purchase proof uploaded!');
      setProofOrder(null);
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Failed to upload proof');
    }
  };

  const handleMarkInTransit = async (orderId: string) => {
    try {
      await apiFetch(`/api/buy-carry/orders/${orderId}/mark-in-transit/`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      success('Marked In Transit! Handover OTP sent to buyer.');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Failed to mark in transit');
    }
  };

  const handleVerifyOtpComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpOrder) return;
    try {
      await apiFetch(`/api/buy-carry/orders/${otpOrder.id}/complete/`, {
        method: 'POST',
        body: JSON.stringify({ otp: otpInput }),
      });
      success('OTP verified! Escrow payout released to your wallet.');
      setOtpOrder(null);
      setOtpInput('');
      fetchAllData();
    } catch (err: any) {
      showError(err?.message || 'Invalid OTP');
    }
  };

  const handleAiLookup = async (openModalAfter = false) => {
    const q = aiQuery.trim();
    if (!q) {
      showError('Paste a product link or name first (e.g. iPhone 16 Pro or apple.com/ae/...)');
      return;
    }
    setAiLoading(true);
    try {
      const res = await apiFetch('/api/buy-carry/ai-lookup/', {
        method: 'POST',
        body: JSON.stringify({ query: q }),
      });
      setReqForm((prev) => ({
        ...prev,
        product_title: res.product_title || prev.product_title,
        product_url: res.product_url || prev.product_url,
        category: res.category || prev.category,
        origin_country: res.origin_country || prev.origin_country,
        currency: res.currency || prev.currency,
        estimated_item_price: res.estimated_item_price || prev.estimated_item_price,
        delivery_reward_inr: res.suggested_reward_inr || prev.delivery_reward_inr,
      }));
      setAiTip(res.customs_note || '');
      setAiPriceSource(res.price_source || '');
      const sourceLabel =
        res.price_source === 'serpapi' || res.price_source === 'live_url'
          ? 'Live store price fetched & converted!'
          : 'AI auto-filled product, country, currency & fair reward!';
      success(sourceLabel);
      if (openModalAfter) setShowPostRequestModal(true);
    } catch (err: any) {
      showError(err?.message || 'AI lookup failed');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDFB] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <style>{`
        @keyframes bcFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes bcSlideUp { from { opacity: 0; transform: translateY(16px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
      <Sidebar activeItem="Buy & Carry" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col min-h-screen relative pb-28 lg:pb-12">
        {/* Ambient Flyora Teal Wave */}
        <div className="absolute top-0 right-0 w-full h-[420px] overflow-hidden pointer-events-none -z-0">
          <svg className="w-full h-full" viewBox="0 0 1440 420" fill="none" preserveAspectRatio="none">
            <path d="M620 0 C860 130, 1120 40, 1440 140 L1440 0 Z" fill="#F0FDFA" fillOpacity="0.8" />
            <path d="M450 0 C680 180, 1020 200, 1440 70 L1440 0 Z" fill="#CCFBF1" fillOpacity="0.4" />
          </svg>
        </div>

        {/* Top Header */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-8 xl:px-10 shrink-0 gap-3 sm:gap-6 relative z-30">
          <div className="relative flex-1 max-w-md">
            <div className="flex items-center gap-3 bg-white border border-slate-200/80 rounded-full px-4 py-2.5 shadow-[0_2px_8px_rgba(10,22,40,0.02)]">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, country (UAE, USA, UK) or city..."
                className="flex-1 bg-transparent text-sm text-slate-800 font-medium border-0 outline-none placeholder:text-slate-400"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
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

        {/* Main Content */}
        <div className="px-4 sm:px-8 xl:px-10 space-y-6 relative z-20">
          {/* Hero Banner */}
          <div className="bg-white p-5 sm:p-7 rounded-2xl sm:rounded-[28px] border border-slate-200/80 shadow-[0_4px_20px_rgba(10,22,40,0.03)] space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-flyora-teal to-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20 shrink-0">
                  <ShoppingBag size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-flyora-navy tracking-tight">
                      Buy &amp; Carry Marketplace
                    </h1>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-flyora-teal border border-teal-200">
                      <ShieldCheck size={12} /> Escrow + OTP Protected
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 mt-1">
                    Order products from abroad with a delivery reward, or monetize your incoming flight by buying &amp; carrying items.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  onClick={() => setShowPostRequestModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-flyora-navy hover:bg-slate-800 text-white text-sm font-bold transition-all shadow-sm"
                >
                  <Plus size={16} /> Post Item Request
                </button>
                <button
                  onClick={() => setShowPostTripModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-flyora-teal hover:bg-teal-600 text-white text-sm font-bold transition-all shadow-sm shadow-teal-500/20"
                >
                  <Plane size={16} /> Post Flyer Availability
                </button>
              </div>
            </div>

            {/* Lightweight AI Smart Lookup + KPI Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-4 border-t border-slate-100 items-center">
              <div className="lg:col-span-7 flex items-center gap-2 bg-slate-50/80 border border-slate-200/80 rounded-2xl p-1.5 pl-3.5 focus-within:border-flyora-teal transition-all">
                <Sparkles size={16} className="text-flyora-teal shrink-0" />
                <input
                  type="text"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAiLookup(true)}
                  placeholder="Paste any product link or name (e.g. apple.com/ae/macbook or Dyson Airwrap)..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-slate-800 font-medium outline-none placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => handleAiLookup(true)}
                  disabled={aiLoading}
                  className="px-3.5 py-2 rounded-xl bg-flyora-navy hover:bg-slate-800 text-white text-xs font-bold shrink-0 transition-all disabled:opacity-60"
                >
                  {aiLoading ? 'Detecting...' : 'AI Auto-Fill'}
                </button>
              </div>

              <div className="lg:col-span-5 grid grid-cols-3 gap-2 text-center">
                <div className="bg-slate-50/90 rounded-2xl py-2 px-3 border border-slate-100">
                  <div className="text-sm sm:text-base font-extrabold text-flyora-navy">{requests.length}</div>
                  <div className="text-[11px] font-semibold text-slate-500">Open Requests</div>
                </div>
                <div className="bg-teal-50/60 rounded-2xl py-2 px-3 border border-teal-100">
                  <div className="text-sm sm:text-base font-extrabold text-flyora-teal">{availabilities.length}</div>
                  <div className="text-[11px] font-semibold text-slate-500">Active Flyers</div>
                </div>
                <div className="bg-slate-50/90 rounded-2xl py-2 px-3 border border-slate-100">
                  <div className="text-sm sm:text-base font-extrabold text-flyora-navy">{orders.length}</div>
                  <div className="text-[11px] font-semibold text-slate-500">Escrow Orders</div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="inline-flex bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm flex-wrap gap-1">
              {[
                { id: 'requests', label: `Buyer Requests (${requests.length})` },
                { id: 'travelers', label: `Incoming Flyers (${availabilities.length})` },
                { id: 'offers', label: `Offers & Direct (${offers.length})` },
                { id: 'orders', label: `Escrow Orders (${orders.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    activeTab === t.id
                      ? 'bg-flyora-navy text-white shadow-sm'
                      : 'text-slate-600 hover:text-flyora-navy hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              onClick={fetchAllData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-flyora-navy transition-all"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>

          {/* TAB 1: BUYER REQUESTS */}
          {activeTab === 'requests' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {requests.length === 0 ? (
                <div className="col-span-full bg-white rounded-[24px] border border-slate-200/80 p-10 text-center text-slate-500">
                  No open Buy &amp; Carry requests yet. Be the first to post an item you want from abroad!
                </div>
              ) : (
                requests.map((r) => (
                  <div key={r.id} className="bg-white rounded-[24px] border border-slate-200/80 p-5 shadow-[0_4px_20px_rgba(10,22,40,0.03)] flex flex-col justify-between gap-4 hover:border-teal-300 transition-all">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                          {r.category}
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <IndianRupee size={12} /> {r.delivery_reward_inr} Reward
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-flyora-navy mt-3 line-clamp-2">
                        {r.product_title}
                      </h3>
                      {r.product_url && (
                        <a href={r.product_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-flyora-teal hover:underline mt-1">
                          View Product Link <ExternalLink size={11} />
                        </a>
                      )}

                      <div className="mt-4 space-y-2 text-xs text-slate-600 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100">
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Route</span>
                          <span className="font-bold text-flyora-navy">{r.origin_country} → {r.destination_city}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Est. Item Price</span>
                          <span className="font-bold text-slate-800">{r.currency} {r.estimated_item_price} (≈ ₹{r.estimated_item_price_inr})</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Needed By</span>
                          <span className="font-bold text-slate-800">{r.needed_by_date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="text-xs text-slate-500">
                        By <span className="font-bold text-slate-700">{r.buyer_info?.full_name}</span>
                        {r.buyer_info?.kyc_verified && <span className="ml-1 text-flyora-teal font-bold">✓ KYC</span>}
                      </div>
                      {!isCurrentUser(r.buyer, r.buyer_info?.email) ? (
                        <button
                          onClick={() => {
                            setOfferTargetRequest(r);
                            setOfferForm({
                              quoted_item_price_inr: r.estimated_item_price_inr,
                              delivery_reward_inr: r.delivery_reward_inr,
                              estimated_delivery_date: r.needed_by_date,
                              flight_number: '',
                              message: '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-flyora-teal hover:bg-teal-600 text-white text-xs font-bold transition-all"
                        >
                          Make Offer <ArrowRight size={13} />
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                          Your Request ({r.offers_count} offers)
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: TRAVELER AVAILABILITIES */}
          {activeTab === 'travelers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {availabilities.length === 0 ? (
                <div className="col-span-full bg-white rounded-[24px] border border-slate-200/80 p-10 text-center text-slate-500">
                  No incoming flyers listed yet. Flying to India soon? Post your availability and earn rewards!
                </div>
              ) : (
                availabilities.map((a) => (
                  <div key={a.id} className="bg-white rounded-[24px] border border-slate-200/80 p-5 shadow-[0_4px_20px_rgba(10,22,40,0.03)] flex flex-col justify-between gap-4 hover:border-teal-300 transition-all">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-flyora-teal border border-teal-200">
                          <Plane size={12} /> {a.flight_number || 'Verified Flyer'}
                        </span>
                        <span className="text-xs font-bold text-slate-500">Min Reward: ₹{a.min_reward_inr}</span>
                      </div>

                      <h3 className="text-lg font-extrabold text-flyora-navy mt-3">
                        {a.origin_city}, {a.origin_country} → {a.destination_city}
                      </h3>

                      <div className="mt-4 space-y-2 text-xs text-slate-600 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100">
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Arrival Date</span>
                          <span className="font-bold text-flyora-navy">{a.arrival_date}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Max Item Budget</span>
                          <span className="font-bold text-slate-800">₹{a.max_item_budget_inr}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-medium">Available Space</span>
                          <span className="font-bold text-slate-800">{a.available_weight_kg} kg</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="text-xs text-slate-500">
                        Flyer: <span className="font-bold text-slate-700">{a.traveler_info?.full_name}</span>
                      </div>
                      {!isCurrentUser(a.traveler, a.traveler_info?.email) ? (
                        <button
                          onClick={() => {
                            setDirectTargetAvail(a);
                            setDirectForm({
                              product_title: '',
                              product_url: '',
                              quantity: 1,
                              quoted_item_price_inr: '',
                              delivery_reward_inr: a.min_reward_inr,
                              message: '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-flyora-navy hover:bg-slate-800 text-white text-xs font-bold transition-all"
                        >
                          Request Item <ArrowRight size={13} />
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                          Your Flyer Trip
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: OFFERS & DIRECT REQUESTS */}
          {activeTab === 'offers' && (
            <div className="space-y-4">
              {offers.length === 0 ? (
                <div className="bg-white rounded-[24px] border border-slate-200/80 p-10 text-center text-slate-500">
                  No offers or direct requests yet.
                </div>
              ) : (
                offers.map((o) => {
                  const canAccept =
                    o.status === 'PENDING' &&
                    ((o.offer_type === 'TRAVELER_OFFER' && isCurrentUser(o.buyer, o.buyer_info?.email)) ||
                      (o.offer_type === 'BUYER_DIRECT_REQUEST' && isCurrentUser(o.traveler, o.traveler_info?.email)));
                  return (
                    <div key={o.id} className="bg-white rounded-[24px] border border-slate-200/80 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[o.status] || 'bg-slate-100'}`}>
                            {o.status}
                          </span>
                          <span className="text-xs font-semibold text-slate-400">
                            {o.offer_type === 'TRAVELER_OFFER' ? 'Traveler Offer' : 'Direct Buyer Request'}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-flyora-navy">{o.product_title} (x{o.quantity})</h3>
                        <p className="text-xs text-slate-500">
                          Item: ₹{o.quoted_item_price_inr} + Reward: ₹{o.delivery_reward_inr} + Escrow Fee: ₹{o.platform_fee_inr} ={' '}
                          <span className="font-extrabold text-flyora-navy">Total ₹{o.total_escrow_inr}</span>
                        </p>
                      </div>

                      {canAccept && (
                        <button
                          onClick={() => handleAcceptOffer(o.id)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-flyora-teal hover:bg-teal-600 text-white text-xs font-bold shadow-sm"
                        >
                          <CheckCircle2 size={15} /> Accept &amp; Create Escrow Order
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: ESCROW ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-white rounded-[24px] border border-slate-200/80 p-10 text-center text-slate-500">
                  No active Buy &amp; Carry orders yet.
                </div>
              ) : (
                orders.map((ord) => {
                  const isBuyer = isCurrentUser(ord.buyer, ord.buyer_info?.email);
                  const isTraveler = isCurrentUser(ord.traveler, ord.traveler_info?.email);
                  return (
                    <div key={ord.id} className="bg-white rounded-[24px] border border-slate-200/80 p-6 shadow-sm space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-slate-400">{ord.order_number}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[ord.status] || 'bg-slate-100'}`}>
                              {ord.status}
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold text-flyora-navy mt-1">{ord.product_title}</h3>
                          <p className="text-xs text-slate-500">
                            {ord.origin_country} → {ord.destination_city} • Total Escrow: <strong className="text-flyora-navy">₹{ord.total_escrow_inr}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isBuyer && ord.status === 'AWAITING_PAYMENT' && (
                            <button
                              onClick={() => handlePayEscrowWallet(ord.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-flyora-navy hover:bg-slate-800 text-white text-xs font-bold"
                            >
                              <Lock size={14} /> Lock ₹{ord.total_escrow_inr} in Escrow (Wallet)
                            </button>
                          )}
                          {isTraveler && ord.status === 'ESCROW_LOCKED' && (
                            <button
                              onClick={() => setProofOrder(ord)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-flyora-teal hover:bg-teal-600 text-white text-xs font-bold"
                            >
                              <Receipt size={14} /> Upload Purchase Receipt
                            </button>
                          )}
                          {isTraveler && ord.status === 'PURCHASED' && (
                            <button
                              onClick={() => handleMarkInTransit(ord.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                            >
                              <Plane size={14} /> Mark In Transit (Send OTP)
                            </button>
                          )}
                          {isTraveler && ord.status === 'IN_TRANSIT' && (
                            <button
                              onClick={() => setOtpOrder(ord)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                            >
                              <KeyRound size={14} /> Verify Buyer OTP &amp; Get Paid
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Buyer Handover OTP Banner (Visible ONLY to Buyer when IN_TRANSIT) */}
                      {isBuyer && ord.status === 'IN_TRANSIT' && ord.buyer_handover_otp && (
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <KeyRound size={18} />
                            </div>
                            <div>
                              <div className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                                Your Handover OTP
                              </div>
                              <p className="text-xs text-emerald-700 mt-0.5">
                                Share this code with the traveler <strong>ONLY</strong> after inspecting your item.
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-lg font-extrabold tracking-[0.3em] text-flyora-navy shadow-sm">
                              {ord.buyer_handover_otp}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(ord.buyer_handover_otp || '');
                                success('OTP copied!');
                              }}
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all"
                            >
                              Copy
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Lightweight 4-Step Order Progress Bar */}
                      {(() => {
                        const steps = ['ESCROW_LOCKED', 'PURCHASED', 'IN_TRANSIT', 'COMPLETED'];
                        const labels = ['Escrow Locked', 'Purchased', 'In Transit', 'OTP Paid'];
                        const idx = steps.indexOf(ord.status);
                        return (
                          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100">
                            {labels.map((lbl, i) => {
                              const done = idx >= i;
                              return (
                                <div key={lbl} className="space-y-1.5">
                                  <div className={`h-1.5 rounded-full transition-all ${done ? 'bg-flyora-teal' : 'bg-slate-100'}`} />
                                  <div className={`text-[11px] font-bold ${done ? 'text-flyora-navy' : 'text-slate-400'}`}>
                                    {lbl}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODAL 1: POST BUYER REQUEST */}
      {showPostRequestModal && (() => {
        const rate = fxRates[reqForm.currency] || 1;
        const foreignPrice = parseFloat(reqForm.estimated_item_price) || 0;
        const liveInrPrice = Math.round(foreignPrice * rate);
        return (
          <BuyCarryModalShell
            title="Post Buy & Carry Request"
            subtitle="Choose country — currency & live INR rate update automatically"
            icon={<ShoppingBag size={20} />}
            accent="navy"
            onClose={() => setShowPostRequestModal(false)}
          >
            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/70 space-y-3">
                <div>
                  <label className={MODAL_LABEL_CLS}>Product Name</label>
                  <input required placeholder="e.g. Apple MacBook Pro M4 / Dyson Airwrap" value={reqForm.product_title} onChange={e => setReqForm({ ...reqForm, product_title: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
                <div>
                  <label className={MODAL_LABEL_CLS}>Official Store Link (Optional)</label>
                  <input placeholder="https://www.apple.com/ae/..." value={reqForm.product_url} onChange={e => setReqForm({ ...reqForm, product_url: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={MODAL_LABEL_CLS}>Category</label>
                    <select value={reqForm.category} onChange={e => setReqForm({ ...reqForm, category: e.target.value })} className={MODAL_INPUT_CLS}>
                      {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={MODAL_LABEL_CLS}>Needed By Date</label>
                    <input required type="date" value={reqForm.needed_by_date} onChange={e => setReqForm({ ...reqForm, needed_by_date: e.target.value })} className={MODAL_INPUT_CLS} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={MODAL_LABEL_CLS}>Buy From Country</label>
                  <select
                    required
                    value={reqForm.origin_country}
                    onChange={e => {
                      const selected = ALL_COUNTRIES.find(c => c.country === e.target.value);
                      setReqForm({
                        ...reqForm,
                        origin_country: e.target.value,
                        currency: selected ? selected.currency : reqForm.currency,
                      });
                    }}
                    className={MODAL_INPUT_CLS}
                  >
                    <option value="">Select Country</option>
                    {ALL_COUNTRIES.map(c => (
                      <option key={c.country} value={c.country}>{c.country} ({c.currency})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={MODAL_LABEL_CLS}>Deliver To City</label>
                  <input required placeholder="e.g. Mumbai, Delhi" value={reqForm.destination_city} onChange={e => setReqForm({ ...reqForm, destination_city: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={MODAL_LABEL_CLS}>Item Price ({reqForm.currency})</label>
                  <input required type="number" min="1" step="0.01" placeholder={`Price in ${reqForm.currency}`} value={reqForm.estimated_item_price} onChange={e => setReqForm({ ...reqForm, estimated_item_price: e.target.value })} className={`${MODAL_INPUT_CLS} font-bold`} />
                </div>
                <div>
                  <label className={MODAL_LABEL_CLS}>Your Delivery Reward (INR)</label>
                  <input required type="number" min="200" placeholder="e.g. 2500" value={reqForm.delivery_reward_inr} onChange={e => setReqForm({ ...reqForm, delivery_reward_inr: e.target.value })} className={`${MODAL_INPUT_CLS} border-emerald-300 bg-emerald-50/40 font-bold text-emerald-800`} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-teal-50 to-emerald-50/70 border border-teal-200/80 rounded-2xl p-3.5 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700 font-bold">Live Converted Item Price</span>
                    {aiPriceSource && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        aiPriceSource === 'live_url' || aiPriceSource === 'serpapi'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}>
                        {aiPriceSource === 'live_url' || aiPriceSource === 'serpapi' ? 'Live Store Price' : 'AI Estimate'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    1 {reqForm.currency} ≈ ₹{rate.toFixed(2)} (Live FX){aiTip ? ` • ${aiTip}` : ''}
                  </div>
                </div>
                <span className="text-lg font-extrabold text-flyora-navy">
                  ≈ ₹{liveInrPrice.toLocaleString('en-IN')}
                </span>
              </div>

              <button type="submit" className="w-full py-3.5 rounded-xl bg-flyora-navy hover:bg-slate-800 active:scale-[0.98] text-white font-bold shadow-md shadow-slate-900/10 transition-all duration-200 flex items-center justify-center gap-2">
                <CheckCircle2 size={17} /> Publish Buy &amp; Carry Request
              </button>
            </form>
          </BuyCarryModalShell>
        );
      })()}

      {/* MODAL 2: POST TRAVELER AVAILABILITY */}
      {showPostTripModal && (
        <BuyCarryModalShell
          title="Post Incoming Flyer Availability"
          subtitle="Monetize your incoming flight by carrying verified items"
          icon={<Plane size={20} />}
          accent="teal"
          onClose={() => setShowPostTripModal(false)}
        >
          <form onSubmit={handleCreateAvailability} className="space-y-4">
            {(tripForm.origin_country || tripForm.origin_city || tripForm.destination_city) && (
              <div className="bg-teal-50/70 border border-teal-200/70 rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs animate-[bcFadeIn_200ms_ease-out]">
                <span className="font-bold text-flyora-navy flex items-center gap-2">
                  <Globe size={14} className="text-flyora-teal" />
                  {tripForm.origin_city || tripForm.origin_country || 'Origin'} ✈ {tripForm.destination_city || 'Destination'}
                </span>
                {tripForm.flight_number && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-teal-200 text-flyora-teal font-bold">{tripForm.flight_number}</span>
                )}
              </div>
            )}

            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/70 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={MODAL_LABEL_CLS}>Flying From Country</label>
                  <select
                    required
                    value={tripForm.origin_country}
                    onChange={e => setTripForm({ ...tripForm, origin_country: e.target.value })}
                    className={MODAL_INPUT_CLS}
                  >
                    <option value="">Select Country</option>
                    {ALL_COUNTRIES.map(c => (
                      <option key={c.country} value={c.country}>{c.country}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={MODAL_LABEL_CLS}>Flying From City</label>
                  <input required placeholder="e.g. Dubai, London" value={tripForm.origin_city} onChange={e => setTripForm({ ...tripForm, origin_city: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={MODAL_LABEL_CLS}>Landing In City</label>
                  <input required placeholder="e.g. Mumbai, Delhi" value={tripForm.destination_city} onChange={e => setTripForm({ ...tripForm, destination_city: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
                <div>
                  <label className={MODAL_LABEL_CLS}>Flight Number (Optional)</label>
                  <input placeholder="e.g. EK 502" value={tripForm.flight_number} onChange={e => setTripForm({ ...tripForm, flight_number: e.target.value })} className={MODAL_INPUT_CLS} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={MODAL_LABEL_CLS}>Departure Date</label>
                <input required type="date" value={tripForm.departure_date} onChange={e => setTripForm({ ...tripForm, departure_date: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Arrival Date</label>
                <input required type="date" value={tripForm.arrival_date} onChange={e => setTripForm({ ...tripForm, arrival_date: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={MODAL_LABEL_CLS}>Max Spend (₹)</label>
                <input required type="number" min="500" placeholder="e.g. 50000" value={tripForm.max_item_budget_inr} onChange={e => setTripForm({ ...tripForm, max_item_budget_inr: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Min Reward (₹)</label>
                <input required type="number" min="200" placeholder="e.g. 2000" value={tripForm.min_reward_inr} onChange={e => setTripForm({ ...tripForm, min_reward_inr: e.target.value })} className={`${MODAL_INPUT_CLS} border-emerald-300 bg-emerald-50/40 font-bold text-emerald-800`} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Space (kg)</label>
                <input required type="number" min="0.5" max="40" step="0.5" placeholder="e.g. 5" value={tripForm.available_weight_kg} onChange={e => setTripForm({ ...tripForm, available_weight_kg: e.target.value })} className={`${MODAL_INPUT_CLS} font-bold`} />
              </div>
            </div>

            <p className="text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
              <ShieldCheck size={12} className="inline mr-1 text-flyora-teal" />
              Max Spend = item cost limit you can pay upfront (100% reimbursed via Escrow on OTP delivery).
            </p>

            <button type="submit" className="w-full py-3.5 rounded-xl bg-flyora-teal hover:bg-teal-600 active:scale-[0.98] text-white font-bold shadow-md shadow-teal-500/20 transition-all duration-200 flex items-center justify-center gap-2">
              <Plane size={17} /> Publish Flyer Availability
            </button>
          </form>
        </BuyCarryModalShell>
      )}

      {/* MODAL 3: TRAVELER OFFER ON REQUEST */}
      {offerTargetRequest && (
        <BuyCarryModalShell
          title="Submit Traveler Offer"
          subtitle={offerTargetRequest.product_title}
          icon={<Sparkles size={20} />}
          accent="teal"
          maxWidth="max-w-lg"
          onClose={() => setOfferTargetRequest(null)}
        >
          <form onSubmit={handleSubmitOffer} className="space-y-4">
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70 text-xs flex justify-between items-center">
              <span className="text-slate-500 font-semibold">{offerTargetRequest.origin_country} → {offerTargetRequest.destination_city}</span>
              <span className="font-extrabold text-emerald-700">Buyer Reward: ₹{offerTargetRequest.delivery_reward_inr}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={MODAL_LABEL_CLS}>Quoted Item Price (₹)</label>
                <input required type="number" placeholder="e.g. 45000" value={offerForm.quoted_item_price_inr} onChange={e => setOfferForm({ ...offerForm, quoted_item_price_inr: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Delivery Reward (₹)</label>
                <input required type="number" placeholder="e.g. 2500" value={offerForm.delivery_reward_inr} onChange={e => setOfferForm({ ...offerForm, delivery_reward_inr: e.target.value })} className={`${MODAL_INPUT_CLS} border-emerald-300 bg-emerald-50/40 font-bold`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={MODAL_LABEL_CLS}>Est. Delivery Date</label>
                <input required type="date" value={offerForm.estimated_delivery_date} onChange={e => setOfferForm({ ...offerForm, estimated_delivery_date: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Flight Number</label>
                <input placeholder="e.g. EK 502" value={offerForm.flight_number} onChange={e => setOfferForm({ ...offerForm, flight_number: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
            </div>
            <div>
              <label className={MODAL_LABEL_CLS}>Message to Buyer (Optional)</label>
              <input placeholder="e.g. Flying direct, can buy from official store" value={offerForm.message} onChange={e => setOfferForm({ ...offerForm, message: e.target.value })} className={MODAL_INPUT_CLS} />
            </div>
            <button type="submit" className="w-full py-3.5 rounded-xl bg-flyora-teal hover:bg-teal-600 active:scale-[0.98] text-white font-bold shadow-md shadow-teal-500/20 transition-all duration-200">
              Send Offer to Buyer
            </button>
          </form>
        </BuyCarryModalShell>
      )}

      {/* MODAL 4: DIRECT REQUEST TO TRAVELER */}
      {directTargetAvail && (
        <BuyCarryModalShell
          title="Request Item from Flyer"
          subtitle={`${directTargetAvail.origin_city} → ${directTargetAvail.destination_city} (${directTargetAvail.arrival_date})`}
          icon={<PackageCheck size={20} />}
          accent="navy"
          maxWidth="max-w-lg"
          onClose={() => setDirectTargetAvail(null)}
        >
          <form onSubmit={handleDirectRequest} className="space-y-4">
            <div className="bg-teal-50/70 rounded-2xl p-3.5 border border-teal-200/70 text-xs flex justify-between items-center">
              <span className="text-slate-600 font-semibold">Max Budget: ₹{directTargetAvail.max_item_budget_inr}</span>
              <span className="font-extrabold text-flyora-teal">Min Reward: ₹{directTargetAvail.min_reward_inr}</span>
            </div>
            <div>
              <label className={MODAL_LABEL_CLS}>Product Title</label>
              <input required placeholder="e.g. Sephora Gift Set" value={directForm.product_title} onChange={e => setDirectForm({ ...directForm, product_title: e.target.value })} className={MODAL_INPUT_CLS} />
            </div>
            <div>
              <label className={MODAL_LABEL_CLS}>Product Link (Optional)</label>
              <input placeholder="https://..." value={directForm.product_url} onChange={e => setDirectForm({ ...directForm, product_url: e.target.value })} className={MODAL_INPUT_CLS} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={MODAL_LABEL_CLS}>Item Price (INR)</label>
                <input required type="number" placeholder={`Max ₹${directTargetAvail.max_item_budget_inr}`} value={directForm.quoted_item_price_inr} onChange={e => setDirectForm({ ...directForm, quoted_item_price_inr: e.target.value })} className={MODAL_INPUT_CLS} />
              </div>
              <div>
                <label className={MODAL_LABEL_CLS}>Your Reward (INR)</label>
                <input required type="number" placeholder={`Min ₹${directTargetAvail.min_reward_inr}`} value={directForm.delivery_reward_inr} onChange={e => setDirectForm({ ...directForm, delivery_reward_inr: e.target.value })} className={`${MODAL_INPUT_CLS} border-emerald-300 bg-emerald-50/40 font-bold`} />
              </div>
            </div>
            <button type="submit" className="w-full py-3.5 rounded-xl bg-flyora-navy hover:bg-slate-800 active:scale-[0.98] text-white font-bold shadow-md transition-all duration-200">
              Send Direct Request
            </button>
          </form>
        </BuyCarryModalShell>
      )}

      {/* MODAL 5: UPLOAD RECEIPT PROOF */}
      {proofOrder && (
        <BuyCarryModalShell
          title="Upload Purchase Receipt"
          subtitle={`${proofOrder.order_number} • ${proofOrder.product_title}`}
          icon={<Receipt size={20} />}
          accent="teal"
          maxWidth="max-w-lg"
          onClose={() => setProofOrder(null)}
        >
          <form onSubmit={handleUploadProof} className="space-y-4">
            <div>
              <label className={MODAL_LABEL_CLS}>Receipt Image URL</label>
              <input required placeholder="https://... (store bill / invoice photo)" value={proofForm.external_url} onChange={e => setProofForm({ ...proofForm, external_url: e.target.value })} className={MODAL_INPUT_CLS} />
            </div>
            <div>
              <label className={MODAL_LABEL_CLS}>Store / Receipt Note</label>
              <input placeholder="e.g. Apple Store Dubai Mall Receipt" value={proofForm.caption} onChange={e => setProofForm({ ...proofForm, caption: e.target.value })} className={MODAL_INPUT_CLS} />
            </div>
            <button type="submit" className="w-full py-3.5 rounded-xl bg-flyora-teal hover:bg-teal-600 active:scale-[0.98] text-white font-bold shadow-md shadow-teal-500/20 transition-all duration-200">
              Confirm Item Purchased
            </button>
          </form>
        </BuyCarryModalShell>
      )}

      {/* MODAL 6: VERIFY OTP */}
      {otpOrder && (
        <BuyCarryModalShell
          title="Verify Handover OTP"
          subtitle={`${otpOrder.order_number} • Release ₹${(parseFloat(otpOrder.item_amount_inr) + parseFloat(otpOrder.delivery_reward_inr)).toLocaleString('en-IN')}`}
          icon={<KeyRound size={20} />}
          accent="emerald"
          maxWidth="max-w-sm"
          onClose={() => setOtpOrder(null)}
        >
          <form onSubmit={handleVerifyOtpComplete} className="space-y-4">
            <div>
              <label className={MODAL_LABEL_CLS}>6-Digit Buyer OTP</label>
              <input required maxLength={6} placeholder="• • • • • •" value={otpInput} onChange={e => setOtpInput(e.target.value)} className={`${MODAL_INPUT_CLS} py-3.5 text-center text-2xl font-extrabold tracking-[0.4em]`} />
            </div>
            <button type="submit" className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold shadow-md shadow-emerald-500/20 transition-all duration-200">
              Release Escrow Payout
            </button>
          </form>
        </BuyCarryModalShell>
      )}
    </div>
  );
};

export default BuyCarryPage;
