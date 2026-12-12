const isLocalNetwork = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.hostname.startsWith('10.') ||
  window.location.hostname.startsWith('172.')
);

const localApiHost =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? '127.0.0.1'
    : typeof window !== 'undefined'
    ? window.location.hostname
    : '127.0.0.1';

// In Vite dev mode on local/LAN networks, use same-origin relative URLs so Vite proxies /api & /media to 127.0.0.1:8000 without CORS or port/IPv6 issues.
export const API_BASE_URL = isLocalNetwork
  ? (import.meta.env.DEV ? '' : `${window.location.protocol}//${localApiHost}:8000`)
  : (import.meta.env.VITE_API_URL || 'https://api.flyorago.me');

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '1086456796372-b5dijct15asf51gsb9tf4rhdfnnnj58c.apps.googleusercontent.com';

