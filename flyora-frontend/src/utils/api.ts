import { API_BASE_URL } from '../config';

export function resolveMediaUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image') || trimmed.startsWith('blob:')) return trimmed;

  // Normalize /media/... paths so localhost Vite dev and LAN IP both load cleanly via Vite proxy or API_BASE_URL
  const mediaIdx = trimmed.indexOf('/media/');
  if (trimmed.startsWith('/media/') || (mediaIdx > 0 && (trimmed.startsWith('http://') || trimmed.startsWith('https://')))) {
    const mediaPath = mediaIdx >= 0 ? trimmed.slice(mediaIdx) : trimmed;
    if (!API_BASE_URL) return mediaPath;
    // If production/explicit API URL is configured, prefix it for /media/ paths
    return `${API_BASE_URL.replace(/\/+$/, '')}${mediaPath}`;
  }
  if (trimmed.startsWith('media/')) {
    return API_BASE_URL ? `${API_BASE_URL.replace(/\/+$/, '')}/${trimmed}` : `/${trimmed}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return '';
}

const inflightRequests = new Map<string, Promise<any>>();
const apiCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 3000; // 3 seconds cache for GET requests

let activeRequestCount = 0;
const loadingListeners = new Set<(loading: boolean) => void>();

function notifyLoadingListeners() {
  const isLoading = activeRequestCount > 0;
  loadingListeners.forEach((cb) => cb(isLoading));
}

export function subscribeApiLoading(cb: (loading: boolean) => void): () => void {
  loadingListeners.add(cb);
  cb(activeRequestCount > 0);
  return () => {
    loadingListeners.delete(cb);
  };
}

function shouldTrackGlobalLoader(endpoint: string, method: string): boolean {
  if (method !== 'GET') return false;
  if (endpoint.includes('/notifications')) return false;
  if (endpoint.startsWith('/api/bookings/matches/marketplace/')) return false;
  if (endpoint.includes('/locations/')) return false;
  if (endpoint.includes('/chat/')) return false;
  return true;
}

export async function apiFetch(endpoint: string, options: RequestInit = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const token = localStorage.getItem('flyora_access_token');
  const skipCache = options.cache === 'no-store' || endpoint.startsWith('/api/bookings/matches/marketplace/');
  const cacheKey = `${method}:${endpoint}`;

  // Invalidate cache on mutations
  if (method !== 'GET') {
    apiCache.clear();
  } else if (!options.body && !skipCache) {
    // Check short-term memory cache
    const cached = apiCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return cached.data;
    }

    // Return active in-flight request to prevent duplicate network calls
    if (inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey);
    }
  }

  const trackLoader = shouldTrackGlobalLoader(endpoint, method);
  if (trackLoader) {
    activeRequestCount += 1;
    notifyLoadingListeners();
  }

  const fetchPromise = (async () => {
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      };

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        cache: 'no-store',
      });

      if (response.status === 401) {
        const isAdminPage = window.location.pathname.startsWith('/admin');
        if (isAdminPage) {
          throw new Error('Admin API session unauthorized.');
        }
        localStorage.removeItem('flyora_user_id');
        localStorage.removeItem('flyora_user_name');
        localStorage.removeItem('flyora_access_token');
        localStorage.removeItem('flyora_refresh_token');
        window.location.href = '/login';
        throw new Error('Session expired. Please login again.');
      }

      const contentType = response.headers.get('content-type') || '';
      let resData: any = {};

      if (contentType.includes('application/json')) {
        resData = await response.json();
      } else {
        const text = await response.text();
        if (!response.ok) {
          throw new Error(`Server returned status ${response.status}. Please check backend logs.`);
        }
        return { status: 'success', data: text };
      }

      if (!response.ok) {
        const listMsg = Array.isArray(resData) && resData.length > 0 ? String(resData[0]) : '';
        const hasErrors = resData.errors && Object.keys(resData.errors).length > 0;
        if (hasErrors && endpoint === '/api/trips/' && typeof options.body === 'string' && options.body.startsWith('{"creation":')) {
          const fieldLabels: Record<string, string> = {
            flight_number: 'Flight / Vehicle Number',
            airline: 'Airline / Travel Mode',
            from_location: 'Departure Location',
            to_location: 'Arrival Location',
            departure_date: 'Travel Date',
            departure_time: 'Departure Time',
            arrival_date: 'Expected Arrival Date',
            arrival_time: 'Expected Arrival Time',
            capacity_weight: 'Available Weight',
            price_per_kg: 'Price per KG',
            stops: 'Intermediate Stops',
            non_field_errors: 'Validation',
          };
          const formatted = Object.entries(resData.errors).map(([k, v]) => {
            const label = fieldLabels[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            const msg = Array.isArray(v) ? v.join(' ') : String(v);
            return `${label}: ${msg}`;
          });
          throw new Error(formatted.join(' • '));
        }
        const errorDetails = hasErrors ? JSON.stringify(resData.errors) : '';
        throw new Error(`${resData.error || resData.message || resData.detail || listMsg || 'Request failed'}${errorDetails ? ' ' + errorDetails : ''}`);
      }

      if (method === 'GET' && !skipCache) {
        apiCache.set(cacheKey, { data: resData, timestamp: Date.now() });
      }

      return resData;
    } finally {
      inflightRequests.delete(cacheKey);
      if (trackLoader) {
        activeRequestCount = Math.max(0, activeRequestCount - 1);
        notifyLoadingListeners();
      }
    }
  })();

  if (method === 'GET' && !options.body && !skipCache) {
    inflightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}

// Keep the existing JSON route for trips. Multipart requests need byte-level upload progress.
export async function publishCreation(creation: object, files: File[] = [], progress?: (n: number) => void, editId?: string) {
  if (!files.length && !editId) {
    return apiFetch('/api/trips/', { method: 'POST', body: JSON.stringify({ creation }) });
  }
  const payload = new FormData();
  payload.append('creation', JSON.stringify(creation));
  files.forEach(file => payload.append('photos', file));
  return new Promise<{ data: { id: number }; status: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(editId ? 'PATCH' : 'POST', API_BASE_URL + (editId ? '/api/trips/' + editId + '/?edit=1' : '/api/trips/'));
    xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('flyora_access_token'));
    xhr.responseType = 'json';
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Photo upload interrupted. Check your connection and retry.'));
    xhr.onload = () => {
      if (xhr.status === (editId ? 200 : 201) && xhr.response?.data) {
        apiCache.clear();
        resolve(xhr.response);
      } else {
        const fields = xhr.response?.errors;
        if (editId && xhr.status === 409 && fields?.withdraw_pending === true) {
          reject(Object.assign(new Error(xhr.response.message), { requiresWithdrawal: true }));
          return;
        }
        const message = fields && Object.values(fields).flat().join(' ');
        reject(new Error(message || xhr.response?.message || xhr.response?.detail || 'Could not upload parcel photos.'));
      }
    };
    xhr.send(payload);
  });
}
