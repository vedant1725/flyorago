import { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { API_BASE_URL } from '../config';

export const categories = ['Electronics', 'Documents', 'Clothing', 'Food & Sweets', 'Medicines', 'Books', 'Others'];
export const inputClass = 'w-full min-w-0 px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all';
export const labelClass = 'block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2';
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const rupees = (n: number) => inr.format(n);

export function todayIST() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

export function validateRoute(origin: string, destination: string) {
  const city = (v: string) => v.split(',')[0].trim().toLowerCase();
  if (!city(origin) || !city(destination)) throw new Error('Choose a pickup and destination.');
  if (city(origin) === city(destination)) throw new Error('Pickup and destination must be different.');
}

export function getDimensions(values: string[]) {
  if (!values.some(Boolean)) return undefined;
  if (values.some(v => !(Number(v) > 0 && Number(v) <= 300))) {
    throw new Error('Enter all three measurements between 0.01 and 300 cm, or leave all three blank.');
  }
  return values.map(Number);
}

export function Dimensions({ values, change, limit = false }: {
  values: string[]; change: (values: string[]) => void; limit?: boolean;
}) {
  const valid = values.every(v => Number(v) > 0 && Number(v) <= 300);
  const volume = values.reduce((v, x) => v * Number(x), 1);
  return (
    <fieldset className="md:col-span-full min-w-0 space-y-3">
      <legend className="text-sm font-bold text-slate-800">{limit ? 'Maximum parcel size' : 'Parcel size'} (optional)</legend>
      <div className="grid grid-cols-3 gap-2 sm:gap-5">
        {['Length', 'Width', 'Height'].map((name, i) => (
          <label key={name} className="min-w-0">
            <span className={labelClass}>{name} (cm)</span>
            <input className={inputClass} type="number" min="0.01" max="300" step="0.01" required={values.some(Boolean)}
              value={values[i]} onChange={e => change(values.map((v, j) => i === j ? e.target.value : v))} />
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">{valid
        ? `Volume ${volume.toLocaleString('en-IN', { maximumFractionDigits: 6 })} cm³ · Pricing uses actual weight.`
        : 'Enter all three measurements up to 300 cm each. Missing sizes need confirmation.'}</p>
    </fieldset>
  );
}

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url ? <img className="w-20 h-20 object-cover rounded-xl border border-slate-200" src={url} alt={file.name} /> : null;
}

const formats = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function ParcelFiles({ files, change, disabled, existing = 0 }: {
  files: File[]; change: (files: File[]) => void; disabled: boolean; existing?: number;
}) {
  const [error, setError] = useState('');
  const select = (incoming: File[]) => {
    if (existing + files.length + incoming.length > 5) return setError('Choose at most five photos.');
    if (incoming.some(f => !formats.includes(f.type) || !f.size || f.size > 5 * 1024 * 1024)) {
      return setError('Select a JPEG, PNG, WebP or still GIF up to 5 MB per photo.');
    }
    setError('');
    change([...files, ...incoming]);
  };
  return (
    <div className="md:col-span-full space-y-3">
      <label className="block rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center cursor-pointer focus-within:ring-2 focus-within:ring-flyora-teal">
        <Camera size={20} className="mx-auto text-flyora-teal" />
        <span className="block text-sm font-bold text-slate-700 mt-1">Add parcel photos ({existing + files.length}/5)</span>
        <span className="text-xs text-slate-500">Optional · JPEG, PNG, WebP or still GIF · 5 MB and 16 MP each</span>
        <input type="file" className="sr-only" multiple accept={formats.join(',')} disabled={disabled || existing + files.length >= 5}
          onChange={e => { select(Array.from(e.target.files || [])); e.target.value = ''; }} />
      </label>
      {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {files.map((file, i) => <div className="relative" key={i}>
          <Preview file={file} />
          <button type="button" disabled={disabled} aria-label={`Remove photo ${i + 1}`}
            onClick={() => { change(files.filter((_, j) => i !== j)); setError(''); }}
            className="absolute -top-1 -right-1 bg-flyora-navy text-white rounded-full p-1"><X size={14} /></button>
        </div>)}
      </div>
    </div>
  );
}

interface Quote { reward: number | null; total: number; platform_fee: number | null }

export function PriceEstimate({ route }: { route: {
  origin: string; destination: string; weight: string; category: string; delivery_date: string;
  delivery_time?: string; dimensions?: number[];
} | null }) {
  const query = route && JSON.stringify(route);
  const [result, setResult] = useState<{ query: string; price?: Quote }>();
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiFetch('/api/trips/estimate/', { method: 'POST', signal: controller.signal, body: query });
        if (!controller.signal.aborted) setResult({ query, price: response.data });
      } catch {
        if (!controller.signal.aborted) setResult({ query });
      }
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);
  const quote = result?.query === query ? result?.price : undefined;
  return (
    <div aria-live="polite" className="rounded-2xl border border-teal-100 bg-teal-50 p-5 text-sm text-slate-700 space-y-2">
      <h3 className="font-extrabold text-slate-900">Estimated delivery price {route && `· ${route.weight} kg`}</h3>
      {query && result?.query !== query ? <p>Checking traveler rates…</p> : quote?.reward != null ? <>
        <p>Lowest matching traveler reward <strong>{rupees(quote.reward)}</strong></p>
        {quote.platform_fee != null && <p>Platform fee {rupees(quote.platform_fee)}</p>}
        <p className="font-bold text-teal-800">Estimated total {rupees(quote.total)}{quote.platform_fee == null && ' before any fees'}</p>
        <p className="text-xs">Your final price depends on the traveler you book.</p>
      </> : <p>Price available after matching.</p>}
    </div>
  );
}

export function SecurePhoto({ path, index }: { path: string; index: number }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let url = '';
    setSrc('');
    setFailed(false);
    fetch(API_BASE_URL + path, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('flyora_access_token') },
      signal: controller.signal, cache: 'no-store', redirect: 'error',
    }).then(response => {
      if (!response.ok || response.headers.get('content-type') !== 'image/jpeg') throw new Error();
      return response.blob();
    }).then(blob => {
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob);
        setSrc(url);
      }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [path]);
  if (failed) return <span>Photo unavailable</span>;
  return src ? <a href={src} target="_blank" rel="noreferrer">
    <img src={src} alt={`Sender photo ${index + 1}`} className="w-20 h-20 rounded-lg object-cover" />
  </a> : <span>Loading…</span>;
}

export function SenderPhotos({ id, count }: { id?: number; count?: number }) {
  const [open, setOpen] = useState(false);
  if (!id || !count) return null;
  return <div className="text-xs font-bold text-teal-700 py-2">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Sender photos ({count}) · {open ? 'Hide' : 'View'}</button>
    {open && <div className="flex flex-wrap gap-2 mt-2">{Array.from({ length: count }, (_, index) =>
      <SecurePhoto key={index} path={`/api/trips/${id}/parcel-photos/${index}/`} index={index} />)}</div>}
  </div>;
}
