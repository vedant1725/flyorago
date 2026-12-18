import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Package, RefreshCw, Search, Send, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { UserAvatar } from './ui/UserAvatar';

export interface MarketplaceMatch {
  id: number;
  name?: string;
  category: string;
  weight: number;
  deadline: string;
  departure_date: string;
  departure_time: string;
  arrival_date: string;
  mode: string;
  available_weight: number;
  price_per_kg: number;
  total: number;
  trust_score?: number | null;
  match_percent: number;
  match_type?: string;
  segment?: {
    journey: string[];
    pickup: string;
    dropoff: string;
    pickup_at?: string | null;
    delivery_at?: string | null;
  };
  dimensions_confirmed: boolean;
  dimensions?: number[];
  dimension_limit?: number[];
  arrival_time?: string;
  deadline_time?: string;
  verified: boolean;
  offered: boolean;
}

interface Props {
  source: { id: number; from_location: string; to_location: string };
  onClose: () => void;
  onRequest?: (match: MarketplaceMatch) => Promise<void>;
}

const handoverTime = (value?: string | null) => value ? value.slice(0, 16).replace('T', ' ') + ' IST' : 'Confirm time';
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const field = 'min-w-0 w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-teal-500 transition';

export function MarketplaceDialog({ source, onClose, onRequest }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lastMessage } = useSocket();
  const { addToast } = useToast();
  const sender = !!onRequest;
  const endpoint = `/api/bookings/matches/marketplace/${source.id}/`;
  const [items, setItems] = useState<MarketplaceMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [date, setDate] = useState('');
  const [mode, setMode] = useState('');
  const [price, setPrice] = useState('');
  const [trust, setTrust] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (pending !== null) return;
    let active = true;
    let fetching = false;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.hidden || fetching) return;
      fetching = true;
      try {
        const response = await apiFetch(endpoint, { signal: controller.signal });
        if (active) {
          setItems(response.data.matches);
          setError('');
        }
      } catch (err) {
        if (active) {
          setItems([]);
          setError(err instanceof Error ? err.message : 'Unable to load matches. Try again.');
        }
      } finally {
        fetching = false;
        if (active) setLoading(false);
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [endpoint, revision, lastMessage, pending]);

  const act = async (item: MarketplaceMatch) => {
    if (pending !== null) return;
    setActionError('');
    setPending(item.id);
    try {
      if (onRequest) {
        await onRequest(item);
      } else {
        await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({ parcel_id: item.id }) });
        setItems(rows => rows.map(row => row.id === item.id ? { ...row, offered: true } : row));
        addToast('Offer sent to sender', 'success');
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Refresh and try again.');
    } finally {
      setPending(null);
    }
  };

  const filtered = items.filter(item => sender
    ? (!date || (item.segment?.pickup_at?.slice(0, 10) || item.departure_date) === date) && (!mode || item.mode === mode)
      && (!price || item.total <= Number(price)) && (!trust || (item.trust_score ?? 0) >= Number(trust))
    : (!category || item.category === category));
  const busy = pending !== null;

  return (
    <dialog ref={dialog} aria-labelledby="market-title"
      className="m-auto w-[94%] max-w-2xl rounded-2xl shadow-2xl bg-white text-slate-800 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
      onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="flex flex-col max-h-[88dvh] bg-slate-50">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <h3 id="market-title" className="font-bold text-sm sm:text-base">
              {sender ? 'Find Traveler' : 'Find Parcel'} {!loading && !error && `(${filtered.length})`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 break-words">{source.from_location} → {source.to_location}</p>
          </div>
          <button aria-label="Refresh matches" disabled={busy || loading} onClick={() => { setLoading(true); setRevision(n => n + 1); }}
            className="p-2 rounded-lg hover:bg-slate-200 text-slate-500 transition">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button aria-label="Close" disabled={busy} onClick={onClose} className="p-2 rounded-lg hover:bg-slate-200 text-slate-500 transition"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto p-3 sm:p-6 space-y-3">
          {sender ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 font-semibold">
              <label>Travel date<input type="date" className={field} value={date} onChange={e => setDate(e.target.value)} /></label>
              <label>Travel mode<select className={field} value={mode} onChange={e => setMode(e.target.value)}>
                <option value="">All modes</option>
                {Array.from(new Set(items.map(i => i.mode))).map(m => <option key={m}>{m}</option>)}
              </select></label>
              <label>Max total (₹)<input className={field} type="number" min="0" placeholder="Any" value={price} onChange={e => setPrice(e.target.value)} /></label>
              <label>Min trust<input className={field} type="number" min="0" max="1000" placeholder="Any" value={trust} onChange={e => setTrust(e.target.value)} /></label>
            </div>
          ) : (
            <div className="text-xs text-slate-500 space-y-2">
              <select className={field} aria-label="Parcel category" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {Array.from(new Set(items.map(i => i.category))).map(c => <option key={c}>{c}</option>)}
              </select>
              <p>Send an offer to the sender. Your space stays available until they send a booking request.</p>
            </div>
          )}
          <div aria-live="polite" className="text-xs text-slate-500">
            {loading ? 'Checking availability…' : error || (!filtered.length && (
              <div className="text-center py-8 bg-white border border-slate-200 rounded-2xl">
                <Search className="mx-auto mb-2 text-teal-600" size={24} />
                {items.length ? 'No matches with these filters.' : 'No verified matches for this route, weight and delivery date yet.'}
              </div>
            ))}
          </div>
          {actionError && <p role="alert" className="text-xs text-rose-600 font-semibold">{actionError}</p>}
          {filtered.map(item => (
            <article key={item.id} className="bg-white border border-emerald-200 hover:border-teal-400 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all text-xs">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                {sender ? <UserAvatar name={item.name} sizeClass="w-7 h-7" textClass="text-[11px]" /> : <Package size={17} />}
                <strong>{sender ? item.name : item.category}</strong>
                {item.verified && <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 size={13} />{sender ? 'Verified traveler' : 'Verified sender'}</span>}
                <span className="ml-auto bg-teal-50 text-teal-700 font-bold rounded-full px-2 py-1">{item.match_percent}% match</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1 text-slate-500">
                  {item.match_type && <strong className="text-teal-700">{item.match_type}</strong>}
                  {item.segment ? (
                    <div className="space-y-1 break-words">
                      <p>Journey · {item.segment.journey.join(' → ')}</p>
                      <p className="font-bold text-slate-800">Parcel · {item.segment.pickup} → {item.segment.dropoff}</p>
                      <p>Pickup · {item.segment.pickup} · {handoverTime(item.segment.pickup_at)}</p>
                      <p>Drop-off · {item.segment.dropoff} · {handoverTime(item.segment.delivery_at)}</p>
                    </div>
                  ) : <p className="font-bold text-slate-800 break-words">{source.from_location} → {source.to_location}</p>}
                  <p>{item.mode} · {item.departure_date} at {item.departure_time} · Arrives {item.arrival_date} {item.arrival_time && `${item.arrival_time} IST`}</p>
                  <p>{item.weight} kg parcel · Due {item.deadline} {item.deadline_time && `${item.deadline_time} IST`} · <strong className="text-emerald-700">{item.available_weight} kg available{item.segment && ' on this section'}</strong></p>
                  <p>
                    {item.dimensions && `Parcel ${item.dimensions.join(' × ')} cm · `}
                    {item.dimension_limit && `Limit ${item.dimension_limit.join(' × ')} cm · `}
                    <strong className={item.dimensions_confirmed ? 'text-emerald-700' : 'text-amber-700'}>
                      {item.dimensions_confirmed ? 'Dimensions fit' : 'Confirm dimensions'}
                    </strong>
                  </p>
                  <p>{sender || item.segment ? `Trust ${item.trust_score ?? 'unrated'} · ` : 'Route and capacity match · '}{money.format(item.price_per_kg)}/kg</p>
                  <p className="font-bold text-flyora-navy">{sender ? 'Estimated total before fees' : 'Estimated reward'} {money.format(item.total)}</p>
                  {sender && item.offered && <p className="text-teal-700 font-semibold">Offered to carry your parcel · Trip #{item.id}</p>}
                </div>
                <button onClick={() => act(item)} disabled={busy || (!sender && item.offered)}
                  className="bg-flyora-navy hover:bg-flyora-teal text-white text-xs font-bold py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-60">
                  <Send size={13} />{pending === item.id ? 'Sending…' : sender ? 'Send Request' : item.offered ? 'Offer sent' : 'Offer to carry'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </dialog>
  );
}
