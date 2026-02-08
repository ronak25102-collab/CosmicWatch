import { create } from 'zustand';
import { useUser, useAuth as useClerkAuth, useClerk } from '@clerk/clerk-react';
import { useEffect, useCallback } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Zustand store for MongoDB-synced user data (alert settings, watched asteroids, etc.)
const useMongoUserStore = create((set) => ({
  mongoUser: null,
  loading: false,
  error: null,

  setMongoUser: (user) => set({ mongoUser: user }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  clear: () => set({ mongoUser: null, loading: false, error: null }),
}));

/**
 * Syncs Clerk user to MongoDB backend. Called after sign-in/sign-up.
 * Creates or updates the user record in MongoDB.
 */
async function syncUserToBackend(token) {
  if (!token) return null;
  try {
    const response = await axios.post(
      `${API_URL}/auth/sync`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data.user;
  } catch (error) {
    console.error('Failed to sync user to backend:', error);
    return null;
  }
}

/**
 * Hook that wraps Clerk auth + MongoDB user data into a unified API.
 * Maintains backward compatibility with the old useAuthStore interface.
 */
export function useAuthStore() {
  const { user: clerkUser, isLoaded: isUserLoaded } = useUser();
  const { getToken, isSignedIn, isLoaded: isAuthLoaded } = useClerkAuth();
  const { signOut } = useClerk();
  const { mongoUser, loading, error, setMongoUser, setLoading, setError, clear } = useMongoUserStore();

  // Sync Clerk user to MongoDB when signed in
  useEffect(() => {
    if (!isAuthLoaded || !isUserLoaded) return;

    if (isSignedIn && clerkUser) {
      (async () => {
        setLoading(true);
        try {
          const token = await getToken();
          const synced = await syncUserToBackend(token);
          if (synced) {
            setMongoUser(synced);
          }
        } catch (err) {
          console.error('Sync error:', err);
        } finally {
          setLoading(false);
        }
      })();
    } else {
      clear();
    }
  }, [isSignedIn, clerkUser?.id, isAuthLoaded, isUserLoaded]);

  // Build a unified user object
  const user = clerkUser
    ? {
        id: mongoUser?.id || mongoUser?._id || clerkUser.id,
        clerkId: clerkUser.id,
        username: mongoUser?.username || clerkUser.username || clerkUser.firstName || clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'User',
        email: mongoUser?.email || clerkUser.emailAddresses?.[0]?.emailAddress,
        imageUrl: clerkUser.imageUrl,
        watchedAsteroids: mongoUser?.watchedAsteroids || [],
        alertSettings: mongoUser?.alertSettings || {
          maxDistance: 0.05,
          minDiameter: 140,
          enableNotifications: true,
        },
        createdAt: mongoUser?.createdAt || clerkUser.createdAt,
      }
    : null;

  // Get a fresh Clerk session token for API calls
  const getAuthToken = useCallback(async () => {
    if (!isSignedIn) return null;
    return await getToken();
  }, [isSignedIn, getToken]);

  // Token getter - returns a promise, but for backward compat expose a truthy value when signed in
  const token = isSignedIn ? 'clerk-session' : null;

  const logout = useCallback(() => {
    clear();
    signOut();
  }, [signOut, clear]);

  const fetchUser = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    try {
      const tkn = await getToken();
      const response = await axios.get(`${API_URL}/auth/profile`, {
        headers: { Authorization: `Bearer ${tkn}` },
      });
      setMongoUser(response.data);
    } catch (error) {
      console.error('Failed to fetch user:', error);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, getToken]);

  const updateUser = useCallback(async (username, email) => {
    setLoading(true);
    setError(null);
    try {
      const tkn = await getToken();
      const response = await axios.put(
        `${API_URL}/auth/profile`,
        { username, email },
        { headers: { Authorization: `Bearer ${tkn}` } }
      );
      setMongoUser(response.data.user);
      return response.data;
    } catch (error) {
      const errorMsg = error.response?.data?.error || 'Update failed';
      setError(errorMsg);
      throw new Error(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  const updateProfileAndSettings = useCallback(async (username, email, maxDistance, minDiameter, enableNotifications) => {
    setLoading(true);
    setError(null);
    try {
      const tkn = await getToken();
      // Update profile first
      await axios.put(
        `${API_URL}/auth/profile`,
        { username, email },
        { headers: { Authorization: `Bearer ${tkn}` } }
      );
      // Then update alert settings
      const settingsResp = await axios.put(
        `${API_URL}/auth/settings`,
        { maxDistance, minDiameter, enableNotifications },
        { headers: { Authorization: `Bearer ${tkn}` } }
      );
      // Set the final state from settings response (has all fields)
      setMongoUser(settingsResp.data.user);
      return settingsResp.data;
    } catch (error) {
      const errorMsg = error.response?.data?.error || 'Update failed';
      setError(errorMsg);
      throw new Error(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  const updateAlertSettings = useCallback(async (maxDistance, minDiameter, enableNotifications) => {
    setLoading(true);
    setError(null);
    try {
      const tkn = await getToken();
      const response = await axios.put(
        `${API_URL}/auth/settings`,
        { maxDistance, minDiameter, enableNotifications },
        { headers: { Authorization: `Bearer ${tkn}` } }
      );
      setMongoUser(response.data.user);
      return response.data;
    } catch (error) {
      const errorMsg = error.response?.data?.error || 'Update failed';
      setError(errorMsg);
      throw new Error(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  return {
    user,
    token,
    loading,
    error,
    isSignedIn: !!isSignedIn,
    isLoaded: isAuthLoaded && isUserLoaded,
    logout,
    fetchUser,
    updateUser,
    updateAlertSettings,
    updateProfileAndSettings,
    getAuthToken,
  };
}
