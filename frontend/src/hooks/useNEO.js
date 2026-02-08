import { create } from 'zustand';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const useNEOStore = create((set) => ({
  neos: [],
  watchedNeos: [],
  loading: false,
  error: null,

  fetchNEOs: async () => {
    set({ loading: true, error: null });
    try {
      const response = await axios.get(`${API_URL}/neo/list`);
      set({ neos: response.data, loading: false });
      return response.data;
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  fetchNEOsFromNASA: async (getToken) => {
    set({ loading: true, error: null });
    try {
      // First try reading cached data from DB
      const listResponse = await axios.get(`${API_URL}/neo/list`);
      if (listResponse.data && listResponse.data.length > 0) {
        set({ neos: listResponse.data, loading: false });
        return { neos: listResponse.data };
      }
      // If DB is empty, fetch from NASA
      let config = {};
      if (typeof getToken === 'function') {
        const token = await getToken();
        if (token) config = { headers: { Authorization: `Bearer ${token}` } };
      } else if (getToken) {
        config = { headers: { Authorization: `Bearer ${getToken}` } };
      }
      const response = await axios.post(`${API_URL}/neo/fetch`, {}, config);
      set({ neos: response.data.neos || [], loading: false });
      return response.data;
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  getWatchedNeos: async (getToken) => {
    set({ loading: true });
    try {
      let token = typeof getToken === 'function' ? await getToken() : getToken;
      const response = await axios.get(`${API_URL}/neo/watched/all`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      set({ watchedNeos: response.data, loading: false });
      return response.data;
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  watchNeo: async (neoId, neoName, getToken) => {
    try {
      let token = typeof getToken === 'function' ? await getToken() : getToken;
      const response = await axios.post(
        `${API_URL}/neo/watch`,
        { neoId, neoName },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  unwatchNeo: async (neoId, getToken) => {
    try {
      let token = typeof getToken === 'function' ? await getToken() : getToken;
      const response = await axios.delete(`${API_URL}/neo/watch/${neoId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      set((state) => ({
        watchedNeos: state.watchedNeos.filter(neo => neo.neoId !== neoId)
      }));
      return response.data;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  getUpcomingApproaches: async () => {
    try {
      const response = await axios.get(`${API_URL}/neo/upcoming`);
      return response.data;
    } catch (error) {
      set({ error: error.message });
    }
  }
}));
