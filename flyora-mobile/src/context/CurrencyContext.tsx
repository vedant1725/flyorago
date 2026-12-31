import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Storage } from '../services/storage';
import { apiFetch } from '../services/api';
import { getCurrencyByDialCode, getCurrencyFromPhone } from '../constants/countryCodes';

const STORAGE_CURRENCY_KEY = 'flyora_user_currency';
const STORAGE_FX_CACHE_KEY = 'flyora_fx_rates_cache_v1';
const FX_TTL_MS = 24 * 60 * 60 * 1000;

// Fallback USD-based rates if offline on first launch
const FALLBACK_RATES_USD: Record<string, number> = {
  USD: 1,
  INR: 85.0,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  CAD: 1.36,
  AUD: 1.53,
  SGD: 1.34,
  SAR: 3.75,
  QAR: 3.64,
  KWD: 0.31,
  OMR: 0.38,
  BHD: 0.38,
  JPY: 150.0,
  CNY: 7.25,
  MYR: 4.45,
  THB: 34.5,
  PKR: 278.0,
  BDT: 119.5,
  LKR: 295.0,
  NPR: 136.0,
  ZAR: 18.2,
  NGN: 1550.0,
  KES: 129.0,
  EGP: 49.0,
  CHF: 0.88,
  NZD: 1.66,
  BRL: 5.8,
  MXN: 20.1,
  IDR: 15800.0,
  PHP: 58.0,
  VND: 25400.0,
  KRW: 1400.0,
  TRY: 35.0,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  CAD: 'CA$',
  AUD: 'A$',
  SGD: 'S$',
  SAR: 'SAR ',
  QAR: 'QAR ',
  KWD: 'KWD ',
  JPY: '¥',
  CNY: '¥',
  PKR: 'Rs ',
  BDT: '৳',
  NPR: 'Rs ',
  ZAR: 'R ',
  NGN: '₦',
  KES: 'KSh ',
  CHF: 'CHF ',
  BRL: 'R$ ',
  TRY: '₺',
  KRW: '₩',
  PHP: '₱',
  VND: '₫',
};

export function getCurrencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code.toUpperCase()] || `${code.toUpperCase()} `;
}

interface CurrencyContextType {
  currency: string;
  symbol: string;
  rates: Record<string, number>;
  setCurrency: (code: string) => Promise<void>;
  setCurrencyFromDialCode: (dialCode: string) => Promise<void>;
  syncCurrencyFromUserPhone: (phone?: string) => Promise<void>;
  convertAmount: (amount: number, fromCurrency?: string) => number;
  formatPrice: (amount: number, fromCurrency?: string, decimals?: number) => string;
}

const CurrencyContext = createContext<CurrencyContextType>({
  currency: 'INR',
  symbol: '₹',
  rates: FALLBACK_RATES_USD,
  setCurrency: async () => {},
  setCurrencyFromDialCode: async () => {},
  syncCurrencyFromUserPhone: async () => {},
  convertAmount: (a) => a,
  formatPrice: (a) => `₹${Number(a || 0).toFixed(2)}`,
});

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<string>('INR');
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES_USD);

  useEffect(() => {
    const init = async () => {
      try {
        const saved = await Storage.getItem(STORAGE_CURRENCY_KEY);
        if (saved && saved.trim().length >= 3) {
          setCurrencyState(saved.trim().toUpperCase());
        } else {
          // Best-effort locale detection if no saved currency yet
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
          if (tz.startsWith('America/')) setCurrencyState('USD');
          else if (tz === 'Europe/London') setCurrencyState('GBP');
          else if (tz.startsWith('Europe/')) setCurrencyState('EUR');
          else if (tz === 'Asia/Dubai') setCurrencyState('AED');
          else if (tz === 'Asia/Singapore') setCurrencyState('SGD');
          else if (tz.startsWith('Australia/')) setCurrencyState('AUD');
        }
      } catch {}

      try {
        const cachedRaw = await Storage.getItem(STORAGE_FX_CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed?.rates && parsed?.ts && Date.now() - parsed.ts < FX_TTL_MS) {
            setRates({ ...FALLBACK_RATES_USD, ...parsed.rates });
            return;
          }
        }
        const backendFx = await apiFetch('/api/geo/currency/');
        const liveRates = backendFx?.data?.rates;
        if (liveRates && Object.keys(liveRates).length > 0) {
          setRates({ ...FALLBACK_RATES_USD, ...liveRates });
          await Storage.setItem(
            STORAGE_FX_CACHE_KEY,
            JSON.stringify({ ts: Date.now(), rates: liveRates })
          );
        }
      } catch {}
    };
    init();
  }, []);

  const setCurrency = useCallback(async (code: string) => {
    const upper = code.trim().toUpperCase();
    setCurrencyState(upper);
    await Storage.setItem(STORAGE_CURRENCY_KEY, upper);
  }, []);

  const setCurrencyFromDialCode = useCallback(
    async (dialCode: string) => {
      const immediate = getCurrencyByDialCode(dialCode);
      if (immediate) {
        await setCurrency(immediate);
      }
      try {
        const res = await apiFetch(`/api/geo/currency/?dial_code=${encodeURIComponent(dialCode)}`);
        if (res?.success && res?.data?.currency) {
          if (res.data.rates && Object.keys(res.data.rates).length > 0) {
            setRates({ ...FALLBACK_RATES_USD, ...res.data.rates });
          }
          await setCurrency(res.data.currency);
        }
      } catch {}
    },
    [setCurrency]
  );

  const syncCurrencyFromUserPhone = useCallback(
    async (phone?: string) => {
      if (!phone) return;
      const immediate = getCurrencyFromPhone(phone);
      if (immediate) {
        await setCurrency(immediate);
      }
      try {
        const res = await apiFetch(`/api/geo/currency/?phone=${encodeURIComponent(phone)}`);
        if (res?.success && res?.data?.currency) {
          if (res.data.rates && Object.keys(res.data.rates).length > 0) {
            setRates({ ...FALLBACK_RATES_USD, ...res.data.rates });
          }
          await setCurrency(res.data.currency);
        }
      } catch {}
    },
    [setCurrency]
  );

  const convertAmount = useCallback(
    (amount: number, fromCurrency = 'INR'): number => {
      const num = Number(amount || 0);
      if (!Number.isFinite(num)) return 0;
      const from = (fromCurrency || 'INR').toUpperCase();
      const to = currency.toUpperCase();
      if (from === to) return num;
      const fromRate = rates[from] || FALLBACK_RATES_USD[from] || 1;
      const toRate = rates[to] || FALLBACK_RATES_USD[to] || 1;
      return (num / fromRate) * toRate;
    },
    [currency, rates]
  );

  const formatPrice = useCallback(
    (amount: number, fromCurrency = 'INR', decimals = 2): string => {
      const converted = convertAmount(amount, fromCurrency);
      const sym = getCurrencySymbol(currency);
      return `${sym}${converted.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`;
    },
    [convertAmount, currency]
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        symbol: getCurrencySymbol(currency),
        rates,
        setCurrency,
        setCurrencyFromDialCode,
        syncCurrencyFromUserPhone,
        convertAmount,
        formatPrice,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
