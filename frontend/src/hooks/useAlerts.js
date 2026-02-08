import { create } from 'zustand';
import axios from 'axios';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export const useAlertStore = create((set, get) => ({
  alerts: [],
  unreadCount: 0,
  loading: false,
  error: null,
  socketConnected: false,

  // Fetch alerts from backend
  fetchAlerts: async (getToken, page = 1) => {
    set({ loading: true, error: null });
    try {
      const token = typeof getToken === 'function' ? await getToken() : getToken;
      const response = await axios.get(`${API_URL}/alerts?page=${page}&limit=30`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      set({ alerts: response.data.alerts || [], loading: false });
      return response.data;
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  // Fetch unread count
  fetchUnreadCount: async (getToken) => {
    try {
      const token = typeof getToken === 'function' ? await getToken() : getToken;
      const response = await axios.get(`${API_URL}/alerts/unread-count`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      set({ unreadCount: response.data.unreadCount || 0 });
    } catch (error) {
      // silently fail – the badge just won't update
    }
  },

  // Mark single alert as read
  markAsRead: async (alertId, getToken) => {
    try {
      const token = typeof getToken === 'function' ? await getToken() : getToken;
      await axios.put(`${API_URL}/alerts/${alertId}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      set((state) => ({
        alerts: state.alerts.map((a) =>
          a._id === alertId ? { ...a, isRead: true } : a
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (error) {
      console.error('Mark as read error:', error);
    }
  },

  // Mark all alerts as read
  markAllRead: async (getToken) => {
    try {
      const token = typeof getToken === 'function' ? await getToken() : getToken;
      await axios.put(`${API_URL}/alerts/read-all`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      set((state) => ({
        alerts: state.alerts.map((a) => ({ ...a, isRead: true })),
        unreadCount: 0,
      }));
    } catch (error) {
      console.error('Mark all read error:', error);
    }
  },

  // Delete an alert
  deleteAlert: async (alertId, getToken) => {
    try {
      const token = typeof getToken === 'function' ? await getToken() : getToken;
      await axios.delete(`${API_URL}/alerts/${alertId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      set((state) => {
        const removed = state.alerts.find((a) => a._id === alertId);
        return {
          alerts: state.alerts.filter((a) => a._id !== alertId),
          unreadCount: removed && !removed.isRead
            ? Math.max(0, state.unreadCount - 1)
            : state.unreadCount,
        };
      });
    } catch (error) {
      console.error('Delete alert error:', error);
    }
  },

  // Connect to Socket.io for real-time alerts
  connectSocket: (clerkId) => {
    if (socket?.connected) return;
    socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      set({ socketConnected: true });
      socket.emit('subscribe-alerts', clerkId);
    });

    socket.on('new-alert', (alert) => {
      set((state) => ({
        alerts: [alert, ...state.alerts],
        unreadCount: state.unreadCount + 1,
      }));
    });

    socket.on('disconnect', () => {
      set({ socketConnected: false });
    });
  },

  // Disconnect socket
  disconnectSocket: () => {
    if (socket) {
      socket.disconnect();
      socket = null;
      set({ socketConnected: false });
    }
  },
}));
