import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { useToast } from './ToastContext';
import { 
  triggerNativeNotification, 
  playNotificationChime, 
  autoRequestNotificationOnInteraction 
} from '../utils/webNotification';

interface SocketContextType {
  isConnected: boolean;
  lastMessage: any;
}

const SocketContext = createContext<SocketContextType>({ isConnected: false, lastMessage: null });

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { addToast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<any>(null);
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem('flyora_user_id') : null
  );
  const wsRef = useRef<WebSocket | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const recentMsgKeysRef = useRef<Map<string, number>>(new Map());

  // Auto-request notification permission on first user gesture if permission is 'default'
  useEffect(() => {
    autoRequestNotificationOnInteraction();
  }, []);

  // Sync active user ID dynamically whenever login/logout happens
  useEffect(() => {
    const checkUser = () => {
      const current = localStorage.getItem('flyora_user_id');
      if (current !== activeUserId) {
        setActiveUserId(current);
      }
    };

    window.addEventListener('storage', checkUser);
    const interval = setInterval(checkUser, 1500);

    return () => {
      window.removeEventListener('storage', checkUser);
      clearInterval(interval);
    };
  }, [activeUserId]);

  // Connect & maintain WebSocket channel for the authenticated user
  useEffect(() => {
    if (!activeUserId) {
      setIsConnected(false);
      if (wsRef.current) {
        try { wsRef.current.close(); } catch {}
        wsRef.current = null;
      }
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const isLocalNetwork = window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.') ||
      window.location.hostname.startsWith('10.') ||
      window.location.hostname.startsWith('172.');
    const wsHost = isLocalNetwork
      ? (import.meta.env.DEV
          ? window.location.host
          : `${window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname}:8000`)
      : 'api.flyorago.me';
    const wsUrl = `${protocol}//${wsHost}/ws/notifications/${activeUserId}/`;

    let reconnectTimer: any = null;
    let isDisposed = false;

    const connect = () => {
      if (isDisposed) return;
      if (wsRef.current) {
        try { wsRef.current.onclose = null; wsRef.current.close(); } catch {}
        wsRef.current = null;
      }
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isDisposed) { ws.close(); return; }
          setIsConnected(true);
          console.log(`[Flyora WebSocket] Connected successfully for User #${activeUserId}`);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setLastMessage(data);

            // Always broadcast to open components (BookingDetails, Dashboard, NotificationsPage) for live state refresh
            window.dispatchEvent(new CustomEvent('flyora:notification', { detail: data }));

            // Skip popup/toast/chime for silent live-sync events (user_notification carries the 1 user-facing alert)
            if (data.silent_refresh === true || data.type === 'booking_status_update') {
              return;
            }

            const title = data.title || (data.status ? `Trip Update: ${data.status}` : 'Notification');
            const message = data.message || 'You have a new update regarding your journey.';

            // Strict deduplication: first by persistent backend notification_id, second by 5s content window
            const notifId = data.notification_id !== undefined && data.notification_id !== null
              ? String(data.notification_id)
              : null;
            if (notifId) {
              if (seenNotifIdsRef.current.has(notifId)) {
                return;
              }
              seenNotifIdsRef.current.add(notifId);
              if (seenNotifIdsRef.current.size > 200) {
                const first = seenNotifIdsRef.current.values().next().value;
                if (first) seenNotifIdsRef.current.delete(first);
              }
            }

            const msgKey = `${data.type || 'notif'}:::${title}:::${message}`;
            const now = Date.now();
            const lastSeen = recentMsgKeysRef.current.get(msgKey) || 0;
            if (now - lastSeen < 5000) {
              return;
            }
            recentMsgKeysRef.current.set(msgKey, now);

            // 1. Play subtle audio ping
            playNotificationChime();

            // 2. In-app toast banner (strictly once per notification)
            const toastType: 'success' | 'info' | 'warning' =
              data.type === 'payment_secured' || data.status === 'ACCEPTED' || data.status === 'DELIVERED'
                ? 'success'
                : data.status === 'CANCELLED' || data.status === 'REJECTED'
                ? 'warning'
                : 'info';
            addToast(title, message, toastType);

            // 3. Native mobile notification shade / desktop system tray
            triggerNativeNotification(title, message, '/notifications');
          } catch (e) {
            console.error('[Flyora WebSocket] Error parsing message:', e);
          }
        };

        ws.onclose = () => {
          setIsConnected(false);
          wsRef.current = null;
          if (!isDisposed) {
            reconnectTimer = setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          try { ws.close(); } catch {}
        };
      } catch (err) {
        if (!isDisposed) {
          reconnectTimer = setTimeout(connect, 4000);
        }
      }
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        try { wsRef.current.close(); } catch {}
        wsRef.current = null;
      }
    };
  }, [activeUserId]);

  return (
    <SocketContext.Provider value={{ isConnected, lastMessage }}>
      {children}
    </SocketContext.Provider>
  );
};
