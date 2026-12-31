import { NotificationService } from './notificationService';
import { apiFetch, getApiBaseUrl } from './api';
import { Storage, STORAGE_KEYS } from './storage';
import { showAppToast } from '../components/TopToast';

const STORAGE_LAST_SEEN_NOTIF_ID_KEY = 'flyora_mobile_last_seen_notif_id';
const STORAGE_NOTIF_HISTORY_KEY = 'flyora_mobile_notif_history';

class NotificationSyncManager {
  private syncTimer: any = null;
  private reconnectTimer: any = null;
  private socket: WebSocket | null = null;
  private userId: string | number | null = null;
  private isRunning: boolean = false;
  private wsConnecting: boolean = false;
  private startSeq: number = 0;
  private listeners: Set<(count: number) => void> = new Set();
  private chatListeners: Set<(count: number) => void> = new Set();
  private chatBannerListeners: Set<(payload: { senderName: string; senderAvatar?: string | null; messageText: string; conversationId?: number }) => void> = new Set();
  private lastChatMsgKey: string = '';
  private eventListeners: Set<(event: any) => void> = new Set();
  private processedIds: Set<string> = new Set();
  private recentAlertKeys: Map<string, number> = new Map();

  private persistProcessedIds() {
    Storage.setItem(
      STORAGE_NOTIF_HISTORY_KEY,
      JSON.stringify(Array.from(this.processedIds).slice(-150))
    ).catch(() => {});
  }

  private isDuplicateAlert(notifId: string | null, title: string, message: string): boolean {
    if (notifId) {
      if (this.processedIds.has(notifId)) {
        return true;
      }
      this.processedIds.add(notifId);
      this.persistProcessedIds();
    }

    const msgKey = `${title.trim()}:::${message.trim()}`;
    const now = Date.now();
    const lastSeen = this.recentAlertKeys.get(msgKey) || 0;
    if (now - lastSeen < 5000) {
      return true;
    }
    this.recentAlertKeys.set(msgKey, now);
    if (this.recentAlertKeys.size > 50) {
      for (const [k, ts] of this.recentAlertKeys.entries()) {
        if (now - ts > 15000) this.recentAlertKeys.delete(k);
      }
    }
    return false;
  }

  /**
   * Start Global Notification Synchronization (Single-Socket WebSocket + Deduplicated Fallback Polling)
   */
  async start(user: any) {
    if (!user || !user.id) return;

    // Prevent overlapping duplicate starts/sockets for the same active user
    if (
      this.isRunning &&
      String(this.userId) === String(user.id) &&
      (this.socket || this.wsConnecting)
    ) {
      return;
    }

    const seq = ++this.startSeq;
    this.userId = user.id;
    this.isRunning = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      try {
        this.socket.onclose = null;
        this.socket.close();
      } catch {}
      this.socket = null;
    }

    // Load previously processed IDs from storage BEFORE syncing so we never double-notify
    try {
      const stored = await Storage.getItem(STORAGE_NOTIF_HISTORY_KEY);
      if (stored) {
        const arr = JSON.parse(stored);
        if (Array.isArray(arr)) {
          arr.forEach((id: any) => this.processedIds.add(String(id)));
        }
      }
    } catch {}

    if (seq !== this.startSeq || !this.isRunning) return;

    // Request OS notification permissions & register remote Expo Push Token for lock-screen alerts
    NotificationService.registerPushTokenWithBackend().catch(() => {});

    // 1. Initial immediate sync from Backend API
    await this.syncFromBackend(false);
    await this.syncUnreadChatCount();

    if (seq !== this.startSeq || !this.isRunning) return;

    // 2. Connect single live WebSocket
    this.connectWebSocket(seq);

    // 3. Fast 5-second fallback polling so booking/completion alerts arrive near-instantly even if WS drops
    if (this.syncTimer) clearInterval(this.syncTimer);
    this.syncTimer = setInterval(async () => {
      if (!this.isRunning) return;
      const token = await Storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (token && this.isRunning) {
        this.syncFromBackend(true);
      }
    }, 5000);

    // 4. Fast 3-second chat polling for instant WhatsApp/Meta-style shuttle notifications
    if ((this as any).chatTimer) clearInterval((this as any).chatTimer);
    (this as any).chatTimer = setInterval(async () => {
      if (!this.isRunning) return;
      const token = await Storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (token && this.isRunning) {
        this.syncUnreadChatCount();
      }
    }, 3000);
  }

  /**
   * Stop manager upon user sign-out
   */
  stop() {
    this.startSeq++;
    this.isRunning = false;
    if ((this as any).chatTimer) {
      clearInterval((this as any).chatTimer);
      (this as any).chatTimer = null;
    }
    this.wsConnecting = false;
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      try {
        this.socket.onclose = null;
        this.socket.close();
      } catch {}
      this.socket = null;
    }
  }

  /**
   * Register listener for unread count badge
   */
  onUnreadCountChange(cb: (count: number) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /**
   * Register listener for unread chat messages badge
   */
  onUnreadChatCountChange(cb: (count: number) => void) {
    this.chatListeners.add(cb);
    return () => this.chatListeners.delete(cb);
  }

  onChatMessageBanner(cb: (payload: { senderName: string; senderAvatar?: string | null; messageText: string; conversationId?: number }) => void) {
    this.chatBannerListeners.add(cb);
    return () => this.chatBannerListeners.delete(cb);
  }

  notifyChatBanner(payload: { senderName: string; senderAvatar?: string | null; messageText: string; conversationId?: number }) {
    this.chatBannerListeners.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.warn('[NotificationSyncManager] chat banner listener error:', err);
      }
    });
  }

  notifyChatListeners(count: number) {
    this.chatListeners.forEach((cb) => {
      try {
        cb(count);
      } catch (err) {
        console.warn('[NotificationSyncManager] chat listener error:', err);
      }
    });
  }

  /**
   * Register live event listener for status updates (e.g. DELIVERED, QR scan)
   */
  onLiveEvent(cb: (event: any) => void) {
    this.eventListeners.add(cb);
    return () => this.eventListeners.delete(cb);
  }

  private notifyEventListeners(event: any) {
    this.eventListeners.forEach((cb) => {
      try {
        cb(event);
      } catch {}
    });
  }

  private notifyListeners(count: number) {
    this.listeners.forEach((cb) => {
      try {
        cb(count);
      } catch {}
    });
  }

  /**
   * Connect WebSocket matching Web frontend exactly: ws://<host>/ws/notifications/<userId>/
   */
  private async connectWebSocket(seq: number = this.startSeq) {
    if (!this.userId || !this.isRunning || seq !== this.startSeq) return;
    if (this.wsConnecting) return;

    this.wsConnecting = true;
    try {
      const baseUrl = await getApiBaseUrl();
      if (!this.isRunning || seq !== this.startSeq) {
        this.wsConnecting = false;
        return;
      }

      if (this.socket) {
        try {
          this.socket.onclose = null;
          this.socket.close();
        } catch {}
        this.socket = null;
      }

      const wsProtocol = baseUrl.startsWith('https') ? 'wss' : 'ws';
      const host = baseUrl.replace(/^https?:\/\//, '');
      const wsUrl = `${wsProtocol}://${host}/ws/notifications/${this.userId}/`;

      const ws = new WebSocket(wsUrl);
      this.socket = ws;

      ws.onopen = () => {
        this.wsConnecting = false;
        if (!this.isRunning || seq !== this.startSeq) {
          try { ws.onclose = null; ws.close(); } catch {}
          return;
        }
        console.log(`[Flyora Mobile WS] Connected for User #${this.userId}`);
      };

      ws.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);
          const title = data.title || (data.status ? `Trip Update: ${data.status}` : 'Flyora Alert');
          const message = data.message || 'You have a new update regarding your trip or package.';

          // Always broadcast live event immediately to active screens (SenderDetailsScreen, etc.)
          this.notifyEventListeners(data);

          // Trigger both in-app live toast and OS shuttle notification for booking/trip alerts
          const isSilentSync = data.silent_refresh === true;
          if (!isSilentSync) {
            const notifId =
              data.notification_id !== undefined && data.notification_id !== null
                ? String(data.notification_id)
                : null;
            if (!this.isDuplicateAlert(notifId, title, message)) {
              showAppToast('info', title, message);
              await NotificationService.triggerLocalNotification({
                title,
                body: message,
                data,
              });
            }
          }

          // Sync unread badge counts (processedIds already contains notifId so syncFromBackend won't double-fire)
          await this.syncFromBackend(true);
          await this.syncUnreadChatCount();
        } catch (err) {
          console.warn('[Flyora Mobile WS] message parse err:', err);
        }
      };

      ws.onerror = (e) => {
        this.wsConnecting = false;
        console.warn('[Flyora Mobile WS] error:', (e as any)?.message || 'WS error');
      };

      ws.onclose = () => {
        this.wsConnecting = false;
        if (this.socket === ws) {
          this.socket = null;
        }
        // Reconnect after 5 seconds if still running for same session
        if (this.isRunning && seq === this.startSeq) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            this.connectWebSocket(seq);
          }, 5000);
        }
      };
    } catch (e) {
      this.wsConnecting = false;
      console.warn('[Flyora Mobile WS] connection error:', e);
    }
  }

  /**
   * Sync Notifications from Backend REST API
   */
  async syncFromBackend(isSilent: boolean = true) {
    if (!this.isRunning) return;

    try {
      const res = await apiFetch('/api/notifications/');
      if (res.success && Array.isArray(res.data)) {
        const notifs = res.data;
        const unreadCount = notifs.filter((n: any) => !n.is_read).length;
        this.notifyListeners(unreadCount);

        // Check for brand new notifications missed while WebSocket was offline
        for (const n of notifs) {
          const strId = String(n.id);
          const nTitle = n.title || 'Flyora Notification ✈️';
          const nBody = n.message || '';
          if (!this.processedIds.has(strId)) {
            if (!n.is_read && !this.isDuplicateAlert(strId, nTitle, nBody)) {
              showAppToast('info', nTitle, nBody);
              await NotificationService.triggerLocalNotification({
                title: nTitle,
                body: nBody,
                data: { id: n.id, notification_id: n.id, type: n.type },
              });
            } else {
              this.processedIds.add(strId);
            }
          }
        }

        this.persistProcessedIds();
      }
    } catch (err) {
      if (!isSilent) console.warn('[NotificationSyncManager] sync error:', err);
    }
  }

  /**
   * Sync Unread Chat Messages Count from Chat API
   */
  async syncUnreadChatCount() {
    if (!this.isRunning) return;

    try {
      const res = await apiFetch('/api/chat/conversations');
      if (res?.success && Array.isArray(res?.data)) {
        let totalUnread = 0;
        let latestUnreadConv: any = null;
        for (const conv of res.data) {
          const cnt = Number(conv?.unread_count || 0);
          totalUnread += cnt;
          if (cnt > 0 && !latestUnreadConv) latestUnreadConv = conv;
        }
        this.notifyChatListeners(totalUnread);

        if (latestUnreadConv) {
          const msgText =
            typeof latestUnreadConv.last_message === 'string'
              ? latestUnreadConv.last_message
              : latestUnreadConv.last_message?.content || latestUnreadConv.last_message?.text || 'Sent you a message';
          const key = `${latestUnreadConv.id}::${msgText}`;
          if (key !== this.lastChatMsgKey) {
            this.lastChatMsgKey = key;
            const other =
              latestUnreadConv.other_participant ||
              latestUnreadConv.other_user ||
              latestUnreadConv.partner ||
              latestUnreadConv.participant ||
              {};
            const rawAvatar =
              other.profile_image ||
              other.avatar ||
              other.image ||
              latestUnreadConv.other_user_avatar ||
              latestUnreadConv.avatar ||
              null;
            const baseUrl = await getApiBaseUrl();
            const resolvedAvatar =
              rawAvatar && typeof rawAvatar === 'string' && rawAvatar.startsWith('/')
                ? `${baseUrl}${rawAvatar}`
                : rawAvatar;
            const senderName =
              other.full_name ||
              other.name ||
              other.username ||
              latestUnreadConv.other_user_name ||
              latestUnreadConv.title ||
              'New Message';
            this.notifyChatBanner({
              senderName,
              senderAvatar: resolvedAvatar,
              messageText: msgText,
              conversationId: latestUnreadConv.id,
            });
            // Also fire phone system notification shuttle (works even when user is in another app)
            NotificationService.triggerLocalNotification({
              title: senderName,
              body: msgText,
              data: { type: 'chat', conversationId: latestUnreadConv.id },
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      // Silently handle
    }
  }
}

export const GlobalNotificationSync = new NotificationSyncManager();
