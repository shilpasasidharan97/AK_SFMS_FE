import { create } from 'zustand';
import client from '../api/client';
import { playNotificationChime } from '../utils/notificationSound';

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  hasInitialized: false,
  lastSeenLatestId: null,
  liveBanner: null,

  dismissBanner: () => set({ liveBanner: null }),

  fetchUnreadCount: async () => {
    try {
      const res = await client.get('notifications/unread-count/');
      const count = Number(res.data?.unread_count || 0);
      const latest = res.data?.latest || null;
      const { hasInitialized, lastSeenLatestId } = get();

      const isNewArrival =
        hasInitialized &&
        latest?.id &&
        latest.id !== lastSeenLatestId;

      set({
        unreadCount: count,
        hasInitialized: true,
        lastSeenLatestId: latest?.id || lastSeenLatestId,
        ...(isNewArrival ? { liveBanner: latest } : {}),
      });

      if (isNewArrival) {
        playNotificationChime();
        // Keep the full list fresh immediately when a new alert arrives
        get().fetchNotifications({ silent: true });
      }
      return count;
    } catch {
      return get().unreadCount;
    }
  },

  fetchNotifications: async ({ unreadOnly = false, limit = 100, silent = false } = {}) => {
    if (!silent) set({ isLoading: true });
    try {
      const res = await client.get('notifications/', {
        params: {
          limit,
          ...(unreadOnly ? { unread_only: 'true' } : {}),
        },
      });
      const list = res.data?.results || [];
      const firstUnread = list.find((n) => !n.is_read);
      set({
        notifications: list,
        unreadCount: Number(res.data?.unread_count || 0),
        isLoading: false,
        hasInitialized: true,
        ...(firstUnread?.id ? { lastSeenLatestId: firstUnread.id } : {}),
      });
      return true;
    } catch {
      set({ isLoading: false });
      return false;
    }
  },

  markAsRead: async (receiptId) => {
    const prevList = get().notifications;
    const target = prevList.find((n) => n.id === receiptId);
    const currentBanner = get().liveBanner;
    if (target && !target.is_read) {
      set({
        notifications: prevList.map((n) =>
          n.id === receiptId
            ? { ...n, is_read: true, read_at: new Date().toISOString() }
            : n
        ),
        unreadCount: Math.max(0, get().unreadCount - 1),
        ...(currentBanner?.id === receiptId ? { liveBanner: null } : {}),
      });
    } else if (currentBanner?.id === receiptId) {
      set({ liveBanner: null });
    }
    try {
      const res = await client.post(`notifications/${receiptId}/mark-read/`);
      if (typeof res.data?.unread_count === 'number') {
        set({ unreadCount: res.data.unread_count });
      }
    } catch {
      get().fetchNotifications({ silent: true });
    }
  },

  markAllAsRead: async () => {
    const now = new Date().toISOString();
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.is_read ? n : { ...n, is_read: true, read_at: now }
      ),
      unreadCount: 0,
      liveBanner: null,
    }));
    try {
      await client.post('notifications/mark-all-read/');
    } catch {
      get().fetchNotifications({ silent: true });
    }
  },

  reset: () =>
    set({
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      hasInitialized: false,
      lastSeenLatestId: null,
      liveBanner: null,
    }),
}));
