import { AppState, AppStateStatus } from 'react-native';

export type NetworkStatusListener = (isOnline: boolean, source: 'probe' | 'api') => void;

const listeners = new Set<NetworkStatusListener>();
let currentOnline = true;
let probeInFlight: Promise<boolean> | null = null;
let appStateSub: { remove: () => void } | null = null;

function notify(isOnline: boolean, source: 'probe' | 'api') {
  currentOnline = isOnline;
  listeners.forEach((cb) => {
    try {
      cb(isOnline, source);
    } catch {}
  });
}

export function getIsOnline(): boolean {
  return currentOnline;
}

export function reportNetworkSuccess() {
  if (!currentOnline) {
    notify(true, 'api');
  }
}

export function reportNetworkFailure() {
  if (currentOnline) {
    notify(false, 'api');
  }
}

async function probeUrl(url: string, method: 'HEAD' | 'GET' | 'OPTIONS', timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      }
    };

    const timer = setTimeout(() => done(false), timeoutMs);

    fetch(url, {
      method,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    })
      .then(() => done(true))
      .catch(() => done(false));
  });
}

/**
 * Actively checks internet reachability without requiring native NetInfo rebuilds.
 */
export async function checkInternetReachability(fallbackBaseUrl?: string): Promise<boolean> {
  if (probeInFlight) return probeInFlight;

  probeInFlight = (async () => {
    try {
      // Fast Google 204 connectivity probe
      const googleOk = await probeUrl('https://clients3.google.com/generate_204', 'GET', 3500);
      if (googleOk) {
        notify(true, 'probe');
        return true;
      }

      // Fallback probe against Flyorago API
      const apiUrl = (fallbackBaseUrl || 'https://api.flyorago.me').replace(/\/+$/, '');
      const apiOk = await probeUrl(`${apiUrl}/api/auth/login/`, 'OPTIONS', 3500);
      notify(apiOk, 'probe');
      return apiOk;
    } catch {
      notify(false, 'probe');
      return false;
    } finally {
      probeInFlight = null;
    }
  })();

  return probeInFlight;
}

export function subscribeNetworkStatus(listener: NetworkStatusListener): () => void {
  listeners.add(listener);

  if (!appStateSub) {
    appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkInternetReachability();
      }
    });
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && appStateSub) {
      appStateSub.remove();
      appStateSub = null;
    }
  };
}
