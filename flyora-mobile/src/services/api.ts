import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { Storage, STORAGE_KEYS } from './storage';
import { reportNetworkFailure, reportNetworkSuccess } from './networkMonitor';

// Automatically detect host IP from Expo Constants (works with Expo Go, real devices & emulators)
function resolveDefaultBackendUrl(): string {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        return `http://${host}:8000`;
      }
    }
    return 'http://127.0.0.1:8000';
  }

  // 1. Try Expo Constants hostUri (e.g. "192.168.0.124:8081")
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any)?.manifest2?.extra?.expoClient?.hostUri || (Constants as any)?.manifest?.debuggerHost;
  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostIp);
    if (isIpv4 && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:8000`;
    }
  }

  // 2. Active Wi-Fi LAN IP of machine running Django backend
  return 'http://192.168.0.122:8000';
}

export const LOCAL_BACKEND_URL = resolveDefaultBackendUrl();

export const PRODUCTION_API_URL = 'https://api.flyorago.me';

// Connect to live production backend
export const DEFAULT_API_BASE_URL = PRODUCTION_API_URL;

let cachedBaseUrl: string = DEFAULT_API_BASE_URL;

export async function getApiBaseUrl(): Promise<string> {
  const custom = await Storage.getItem(STORAGE_KEYS.API_BASE_URL);
  if (custom && custom.trim().length > 0) {
    cachedBaseUrl = custom.trim().replace(/\/+$/, '');
    return cachedBaseUrl;
  }
  cachedBaseUrl = DEFAULT_API_BASE_URL;
  return DEFAULT_API_BASE_URL;
}

export async function setApiBaseUrl(url: string): Promise<void> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  cachedBaseUrl = cleanUrl;
  getApiCache.clear();
  await Storage.setItem(STORAGE_KEYS.API_BASE_URL, cleanUrl);
}

export async function resetApiBaseUrl(): Promise<string> {
  cachedBaseUrl = DEFAULT_API_BASE_URL;
  getApiCache.clear();
  await Storage.removeItem(STORAGE_KEYS.API_BASE_URL);
  return DEFAULT_API_BASE_URL;
}

export function resolveMediaUrl(raw?: any): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 5) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image')) {
    return trimmed;
  }
  const base = (cachedBaseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  if (trimmed.startsWith('/media/')) {
    return `${base}${trimmed}`;
  }
  if (trimmed.startsWith('media/')) {
    return `${base}/${trimmed}`;
  }
  return null;
}

export function extractParcelImages(...sources: any[]): string[] {
  const result: string[] = [];
  const seenKeys = new Set<string>();
  const canonicalKey = (uri: string) => {
    const idx = uri.indexOf('/media/');
    return idx >= 0 ? uri.slice(idx) : uri;
  };
  const pushIfValid = (val: any) => {
    const resolved = resolveMediaUrl(val);
    if (resolved) {
      const key = canonicalKey(resolved);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        result.push(resolved);
      }
    }
  };
  for (const src of sources) {
    if (!src) continue;
    if (Array.isArray(src)) {
      src.forEach(pushIfValid);
    } else if (typeof src === 'string') {
      const s = src.trim();
      if (s.startsWith('[')) {
        try {
          const parsed = JSON.parse(s);
          if (Array.isArray(parsed)) parsed.forEach(pushIfValid);
        } catch {}
      } else {
        pushIfValid(s);
      }
    }
  }
  return result;
}

function isLocalUrl(url: string): boolean {
  return /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|127\.0\.0\.1|localhost)/i.test(url);
}

function xhrRequest(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: any,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; contentType: string; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = timeoutMs;

    Object.entries(headers).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        xhr.setRequestHeader(k, String(v));
      }
    });

    xhr.onload = () => {
      const contentType = xhr.getResponseHeader('content-type') || '';
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        contentType,
        text: typeof xhr.responseText === 'string' ? xhr.responseText : '',
      });
    };

    xhr.onerror = () => {
      reject(new Error('Network request failed'));
    };

    xhr.ontimeout = () => {
      const err: any = new Error('Connection timed out');
      err.name = 'TimeoutError';
      reject(err);
    };

    xhr.onabort = () => {
      const err: any = new Error('Connection timed out');
      err.name = 'AbortError';
      reject(err);
    };

    try {
      xhr.send(body !== undefined && body !== null ? (typeof body === 'string' ? body : String(body)) : null);
    } catch (e) {
      reject(e);
    }
  });
}

async function performHttpRequest(
  url: string,
  options: RequestInit,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; contentType: string; text: string }> {
  const method = (options.method || 'GET').toUpperCase();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err: any = new Error('Connection timed out');
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
  });

  try {
    const fetchInit: RequestInit = {
      ...options,
      method,
      headers,
    };
    if (!options.signal) {
      delete fetchInit.signal;
    }

    const response = await Promise.race([fetch(url, fetchInit), timeoutPromise]);
    const contentType = response.headers.get('content-type') || '';
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      contentType,
      text,
    };
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    if (err?.name !== 'TimeoutError' && (msg.includes('canceled') || msg.includes('cancelled'))) {
      return xhrRequest(url, method, headers, options.body, timeoutMs);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testServerConnection(targetUrl?: string): Promise<{
  ok: boolean;
  url: string;
  latencyMs: number;
  message: string;
}> {
  const url = (targetUrl || (await getApiBaseUrl())).trim().replace(/\/+$/, '');
  const startedAt = Date.now();
  try {
    const resp = await performHttpRequest(
      `${url}/api/auth/login/`,
      { method: 'OPTIONS' },
      { Accept: 'application/json' },
      6000
    );
    const latencyMs = Date.now() - startedAt;
    if (resp.status < 500) {
      return { ok: true, url, latencyMs, message: `Connected (${latencyMs} ms)` };
    }
    return { ok: false, url, latencyMs, message: `Server returned HTTP ${resp.status}` };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout =
      err?.name === 'TimeoutError' ||
      err?.name === 'AbortError' ||
      String(err?.message || '').toLowerCase().includes('timed out');
    const msg = isTimeout
      ? `Timed out reaching ${url}`
      : `Cannot reach ${url}. Check Wi-Fi & server.`;
    return { ok: false, url, latencyMs, message: msg };
  }
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, any>;
  results?: T;
}

// In-flight request deduplication map to prevent repeated concurrent API calls
const inflightRequests = new Map<string, Promise<ApiResponse<any>>>();
// Short-lived memory cache (8 seconds) for GET calls (cleared automatically on mutations)
const getApiCache = new Map<string, { data: ApiResponse<any>; timestamp: number }>();
const CACHE_TTL_MS = 8000;

export function clearApiCache(): void {
  getApiCache.clear();
  inflightRequests.clear();
}

let isAuthExpiredHandled = false;
let refreshInFlight: Promise<string | null> | null = null;
const authExpiredListeners = new Set<() => void>();

export function onAuthExpired(cb: () => void): () => void {
  authExpiredListeners.add(cb);
  return () => authExpiredListeners.delete(cb);
}

function notifyAuthExpired() {
  authExpiredListeners.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

async function tryRefreshAccessToken(baseUrl: string): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const refreshToken = await Storage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (!refreshToken) return null;

      const resp = await performHttpRequest(
        `${baseUrl}/api/auth/refresh/`,
        {
          method: 'POST',
          body: JSON.stringify({ refresh: refreshToken }),
        },
        {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        8000
      );

      if (!resp.ok) return null;
      const json = JSON.parse(resp.text || '{}');
      const newAccess =
        json?.data?.access ||
        json?.data?.tokens?.access ||
        json?.access ||
        json?.tokens?.access;
      const newRefresh =
        json?.data?.refresh ||
        json?.data?.tokens?.refresh ||
        json?.refresh ||
        json?.tokens?.refresh;

      if (!newAccess) return null;
      await Storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, newAccess);
      if (newRefresh) {
        await Storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefresh);
      }
      return newAccess;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {},
  _isRetry: boolean = false
): Promise<ApiResponse<T>> {
  const method = (options.method || 'GET').toUpperCase();
  const token = await Storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

  const isPublicAuthEndpoint =
    endpoint.includes('/api/auth/login') ||
    endpoint.includes('/api/auth/signup') ||
    endpoint.includes('/api/auth/google') ||
    endpoint.includes('/api/auth/request-otp') ||
    endpoint.includes('/api/auth/verify-otp') ||
    endpoint.includes('/api/auth/forgot-password') ||
    endpoint.includes('/api/auth/reset-password') ||
    endpoint.includes('/api/auth/refresh');

  if (!token && !isPublicAuthEndpoint) {
    return {
      success: false,
      message: 'Not logged in. Please sign in.',
    };
  }

  const cacheKey = `${method}:${endpoint}`;

  if (method === 'GET' && !options.body && !_isRetry) {
    const cached = getApiCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
    if (inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey)!;
    }
  } else if (method !== 'GET') {
    getApiCache.clear();
  }

  const fetchPromise = (async () => {
    const baseUrl = await getApiBaseUrl();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const fullUrl = `${baseUrl}${cleanEndpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers as Record<string, string> || {}),
    };

    if (token && !isPublicAuthEndpoint) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const timeoutMs = isLocalUrl(baseUrl) ? 10000 : 15000;
      const response = await performHttpRequest(fullUrl, options, headers, timeoutMs);
      reportNetworkSuccess();

      if (response.status === 401 && !isPublicAuthEndpoint) {
        if (!_isRetry && token !== 'flyora_demo_authenticated_session') {
          const refreshedToken = await tryRefreshAccessToken(baseUrl);
          if (refreshedToken) {
            return apiFetch<T>(endpoint, options, true);
          }
        }

        if (token !== 'flyora_demo_authenticated_session' && !isAuthExpiredHandled) {
          isAuthExpiredHandled = true;
          await Storage.clearAuthSession();
          notifyAuthExpired();
          setTimeout(() => {
            isAuthExpiredHandled = false;
          }, 3000);
        }
        return {
          success: false,
          message: 'Session expired. Please log in again.',
        };
      }

      const contentType = response.contentType || '';
      const rawText = response.text || '';
      const looksLikeHtml =
        contentType.includes('text/html') ||
        /^\s*<!doctype\s+html/i.test(rawText) ||
        /^\s*<html[\s>]/i.test(rawText);

      let parsedData: any = null;
      let isJsonParsed = false;

      if (contentType.includes('application/json')) {
        try {
          parsedData = JSON.parse(rawText || '{}');
          isJsonParsed = true;
        } catch {
          parsedData = {};
        }
      } else if (!looksLikeHtml) {
        try {
          parsedData = JSON.parse(rawText);
          isJsonParsed = true;
        } catch {
          parsedData = { message: rawText.slice(0, 180) };
        }
      }

      if (!response.ok) {
        let errorMsg =
          parsedData?.message ||
          parsedData?.detail ||
          parsedData?.error;

        if (!errorMsg || looksLikeHtml) {
          if (response.status === 400) {
            errorMsg = 'Invalid request (400). Please check your details or server URL.';
          } else if (response.status === 403) {
            errorMsg = 'Access denied (403). Please try again.';
          } else if (response.status === 404) {
            errorMsg = 'Service endpoint not found (404).';
          } else if (response.status >= 500) {
            errorMsg = 'Server is temporarily unavailable. Please try again in a moment.';
          } else {
            errorMsg = `Request failed (status ${response.status}). Please try again.`;
          }
        }

        return {
          success: false,
          message: errorMsg,
          errors: isJsonParsed ? (parsedData?.errors || parsedData) : undefined,
        };
      }

      const result: ApiResponse<T> = {
        success: true,
        message: parsedData?.message || 'Success',
        data: parsedData?.data !== undefined ? parsedData.data : parsedData,
        results: parsedData?.results,
      };

      if (method === 'GET' && !options.body) {
        getApiCache.set(cacheKey, { data: result, timestamp: Date.now() });
      }

      return result;
    } catch (err: any) {
      const rawMsg = String(err?.message || '');
      const lowerMsg = rawMsg.toLowerCase();
      if (
        err?.name === 'AbortError' ||
        err?.name === 'TimeoutError' ||
        lowerMsg.includes('timed out') ||
        lowerMsg.includes('canceled') ||
        lowerMsg.includes('cancelled')
      ) {
        reportNetworkFailure();
        return {
          success: false,
          message: isLocalUrl(baseUrl)
            ? `Connection timed out reaching ${baseUrl}. Ensure phone & PC are on the same Wi-Fi and Django is running on 0.0.0.0:8000 (or switch server above).`
            : 'Connection timed out. Please check your internet connection.',
        };
      }
      const isNetworkFail =
        lowerMsg.includes('network request failed') ||
        lowerMsg.includes('failed to fetch');
      if (isNetworkFail) {
        reportNetworkFailure();
      }
      return {
        success: false,
        message: isNetworkFail
          ? isLocalUrl(baseUrl)
            ? `Cannot connect to server (${baseUrl}). Ensure phone & PC are on the same Wi-Fi and backend is running.`
            : 'No internet connection. Please check your Wi-Fi or mobile data.'
          : rawMsg || `Unable to connect to Flyora servers (${baseUrl}).`,
      };
    } finally {
      inflightRequests.delete(cacheKey);
    }
  })();

  if (method === 'GET' && !options.body && !_isRetry) {
    inflightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}

// ─────────────────────────────────────────────────────────────────────────────
// Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  role: 'sender' | 'traveler' | 'both' | 'admin';
  kycStatus: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  trustScore?: number;
  completedTrips?: number;
  completedDeliveries?: number;
  avatarUrl?: string;
}

export interface Trip {
  id: string | number;
  travelerName: string;
  travelerAvatar?: string;
  travelerKycVerified: boolean;
  trustScore: number;
  originAirport: string;
  originCity: string;
  destinationAirport: string;
  destinationCity: string;
  flightNumber?: string;
  departureDate: string;
  arrivalDate?: string;
  availableWeightKg: number;
  totalCapacityKg: number;
  pricePerKg: number;
  status: 'SCHEDULED' | 'CONFIRMED' | 'IN_TRANSIT' | 'COMPLETED' | 'CANCELLED';
  description?: string;
}

export interface Shipment {
  id: string | number;
  senderName: string;
  title: string;
  category: 'Electronics' | 'Documents' | 'Apparel' | 'Medicines' | 'Gifts' | 'Other';
  weightKg: number;
  originCity: string;
  destinationCity: string;
  targetDeliveryDate: string;
  rewardOffer: number;
  status: 'PENDING_MATCH' | 'MATCHED' | 'PICKED_UP' | 'IN_FLIGHT' | 'DELIVERED';
  insuranceIncluded: boolean;
  dimensions?: string;
}

export interface WalletSummary {
  availableBalance: number;
  escrowLockedBalance: number;
  lifetimeEarnings: number;
  currency: string;
}

export interface WalletTransaction {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'ESCROW_RELEASE' | 'ESCROW_HOLD' | 'REWARD_EARNED';
  amount: number;
  currency: string;
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  date: string;
  description: string;
}

export interface ChatConversation {
  id: string | number;
  partnerName: string;
  partnerRole: 'traveler' | 'sender';
  partnerAvatar?: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  flightRoute?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSelf: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Standard Mock Data for Offline & Fallback Previews
// ─────────────────────────────────────────────────────────────────────────────

export const MOCK_TRIPS: Trip[] = [
  {
    id: 'tr-101',
    travelerName: 'Raj Patel',
    travelerKycVerified: true,
    trustScore: 4.95,
    originAirport: 'BOM',
    originCity: 'Mumbai',
    destinationAirport: 'DXB',
    destinationCity: 'Dubai',
    flightNumber: 'EK 505',
    departureDate: '2026-11-23',
    availableWeightKg: 14,
    totalCapacityKg: 20,
    pricePerKg: 18,
    status: 'SCHEDULED',
    description: 'Flying Emirates direct with 14kg empty luggage space. Fast handover at Terminal 3.',
  },
  {
    id: 'tr-102',
    travelerName: 'Sarah Jenkins',
    travelerKycVerified: true,
    trustScore: 4.88,
    originAirport: 'LHR',
    originCity: 'London',
    destinationAirport: 'DEL',
    destinationCity: 'New Delhi',
    flightNumber: 'BA 143',
    departureDate: '2026-11-25',
    availableWeightKg: 8,
    totalCapacityKg: 15,
    pricePerKg: 24,
    status: 'SCHEDULED',
    description: 'British Airways flight. Accepting sealed documents, clothing, or gadgets.',
  },
  {
    id: 'tr-103',
    travelerName: 'Arjun Mehta',
    travelerKycVerified: true,
    trustScore: 5.0,
    originAirport: 'JFK',
    originCity: 'New York',
    destinationAirport: 'BOM',
    destinationCity: 'Mumbai',
    flightNumber: 'AI 102',
    departureDate: '2026-11-27',
    availableWeightKg: 18,
    totalCapacityKg: 23,
    pricePerKg: 28,
    status: 'SCHEDULED',
    description: 'Direct Air India. Frequent traveler with 40+ completed luggage deliveries.',
  },
  {
    id: 'tr-104',
    travelerName: 'Elena Rostova',
    travelerKycVerified: true,
    trustScore: 4.92,
    originAirport: 'SIN',
    originCity: 'Singapore',
    destinationAirport: 'BLR',
    destinationCity: 'Bengaluru',
    flightNumber: 'SQ 502',
    departureDate: '2026-11-28',
    availableWeightKg: 10,
    totalCapacityKg: 12,
    pricePerKg: 19,
    status: 'SCHEDULED',
    description: 'Singapore Airlines. Fast delivery to Indiranagar or airport pickup.',
  },
];

export const MOCK_SHIPMENTS: Shipment[] = [
  {
    id: 'sh-501',
    senderName: 'Vedant Panchal',
    title: 'Urgent Engineering Blueprints & Sample Swatches',
    category: 'Documents',
    weightKg: 2.5,
    originCity: 'Mumbai',
    destinationCity: 'Dubai',
    targetDeliveryDate: '2026-11-24',
    rewardOffer: 65,
    status: 'PENDING_MATCH',
    insuranceIncluded: true,
    dimensions: '30x20x5 cm',
  },
  {
    id: 'sh-502',
    senderName: 'Priya Sharma',
    title: 'Custom Bridal Lehenga & Jewelry Box',
    category: 'Apparel',
    weightKg: 4.8,
    originCity: 'New Delhi',
    destinationCity: 'London',
    targetDeliveryDate: '2026-11-26',
    rewardOffer: 130,
    status: 'MATCHED',
    insuranceIncluded: true,
    dimensions: '45x35x15 cm',
  },
  {
    id: 'sh-503',
    senderName: 'David Miller',
    title: 'Smartwatch Test Units & Peripheral Sensors',
    category: 'Electronics',
    weightKg: 1.8,
    originCity: 'New York',
    destinationCity: 'Mumbai',
    targetDeliveryDate: '2026-11-28',
    rewardOffer: 85,
    status: 'IN_FLIGHT',
    insuranceIncluded: true,
    dimensions: '25x20x10 cm',
  },
];

export const MOCK_WALLET: WalletSummary = {
  availableBalance: 420.5,
  escrowLockedBalance: 195.0,
  lifetimeEarnings: 2840.0,
  currency: 'USD',
};

export const MOCK_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'TXN-9841',
    type: 'REWARD_EARNED',
    amount: 145.0,
    currency: 'USD',
    status: 'COMPLETED',
    date: '2026-11-18',
    description: 'Trip BOM -> DXB Luggage Delivery (8kg)',
  },
  {
    id: 'TXN-9832',
    type: 'ESCROW_RELEASE',
    amount: 85.0,
    currency: 'USD',
    status: 'COMPLETED',
    date: '2026-11-15',
    description: 'Escrow payment released for Package #sh-490',
  },
  {
    id: 'TXN-9820',
    type: 'WITHDRAWAL',
    amount: 250.0,
    currency: 'USD',
    status: 'COMPLETED',
    date: '2026-11-10',
    description: 'Payout to Bank Account (Ending in 4092)',
  },
];

export const MOCK_CONVERSATIONS: ChatConversation[] = [
  {
    id: 'conv-1',
    partnerName: 'Raj Patel (Traveler)',
    partnerRole: 'traveler',
    lastMessage: 'I am arriving at Terminal 3 at 4:30 PM. See you at gate 4.',
    lastMessageTime: '12:45 PM',
    unreadCount: 1,
    flightRoute: 'BOM -> DXB (EK 505)',
  },
  {
    id: 'conv-2',
    partnerName: 'Sarah Jenkins (Traveler)',
    partnerRole: 'traveler',
    lastMessage: 'Package was inspected and safely packed in my carry-on.',
    lastMessageTime: 'Yesterday',
    unreadCount: 0,
    flightRoute: 'LHR -> DEL (BA 143)',
  },
];

async function fetchAllPaginatedList(baseEndpoint: string, maxPages: number = 10): Promise<any[]> {
  const sep = baseEndpoint.includes('?') ? '&' : '?';
  const firstRes = await apiFetch<any>(`${baseEndpoint}${sep}page=1`).catch(() => null);
  if (!firstRes?.success || !firstRes.data) return [];

  const firstPayload = firstRes.data;
  const firstItems: any[] = Array.isArray(firstPayload.results)
    ? firstPayload.results
    : Array.isArray(firstPayload)
    ? firstPayload
    : [];

  const totalCount = Number(firstPayload.count || 0);
  const pageSize = firstItems.length || 15;
  const hasMore = Boolean(firstPayload.next) || (totalCount > firstItems.length && pageSize > 0);
  if (!hasMore || pageSize === 0) {
    return firstItems;
  }

  const totalPages = totalCount > 0 ? Math.min(Math.ceil(totalCount / pageSize), maxPages) : maxPages;
  if (totalPages <= 1) return firstItems;

  const pageNumbers: number[] = [];
  for (let p = 2; p <= totalPages; p++) {
    pageNumbers.push(p);
  }

  const restResponses = await Promise.all(
    pageNumbers.map((p) => apiFetch<any>(`${baseEndpoint}${sep}page=${p}`).catch(() => null))
  );

  const combined = [...firstItems];
  for (const r of restResponses) {
    if (!r?.success || !r.data) continue;
    const items = Array.isArray(r.data.results) ? r.data.results : Array.isArray(r.data) ? r.data : [];
    combined.push(...items);
  }
  return combined;
}

export async function fetchAllPaginatedBookings(maxPages: number = 10): Promise<any[]> {
  return fetchAllPaginatedList('/api/bookings/?user_only=true', maxPages);
}

export async function fetchAllPaginatedTrips(maxPages: number = 10): Promise<any[]> {
  return fetchAllPaginatedList('/api/trips/?user_only=true', maxPages);
}
