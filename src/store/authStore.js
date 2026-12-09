import { create } from 'zustand';
import client from '../api/client';
import { authStorage } from '../utils/authStorage';

const extractErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    return Array.isArray(val) ? val[0] : String(val);
  }
  return fallback;
};

export const useAuthStore = create((set, get) => {
  const storedUser = authStorage.getUser();
  const storedToken = authStorage.getAccessToken();
  const initialCurrentUser = storedUser && storedToken ? storedUser : null;

  return {
    users: [],
    assignees: [],
    currentUser: initialCurrentUser,
    isLoading: false,
    error: null,

    login: async (username, password, rememberMe = false) => {
      set({ isLoading: true, error: null });
      try {
        const response = await client.post('auth/login/', {
          username: username.trim(),
          password,
        });
        const { access, refresh, user } = response.data;

        authStorage.setSession(access, refresh, user, Boolean(rememberMe));
        set({ currentUser: user, isLoading: false, error: null });
        return true;
      } catch (err) {
        const msg = extractErrorMessage(err, 'Invalid username or password.');
        set({ isLoading: false, error: msg });
        return false;
      }
    },

    refreshCurrentUser: async () => {
      if (!authStorage.getAccessToken()) return null;
      try {
        const response = await client.get('auth/me/');
        const fresh = response.data;
        const prev = get().currentUser;
        authStorage.updateUser(fresh);
        if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
          set({ currentUser: fresh });
        }
        return fresh;
      } catch (err) {
        console.error('Failed to sync current user:', err);
        return null;
      }
    },

    logout: () => {
      authStorage.clearSession();
      set({ currentUser: null, users: [], assignees: [], error: null });
    },

    changePassword: async (currentPassword, newPassword) => {
      set({ error: null });
      try {
        await client.post('auth/change-password/', {
          current_password: currentPassword,
          new_password: newPassword,
        });

        const user = get().currentUser;
        if (user) {
          const updatedUser = { ...user, is_first_login: false };
          authStorage.updateUser(updatedUser);
          set({ currentUser: updatedUser });
        }
        return { ok: true };
      } catch (err) {
        const msg = extractErrorMessage(err, 'Password change failed.');
        set({ error: msg });
        return { ok: false, error: msg };
      }
    },

    loadUsers: async () => {
      set({ isLoading: true });
      try {
        const response = await client.get('auth/users/');
        set({ users: response.data, isLoading: false });
      } catch (err) {
        console.error('Failed to load users:', err);
        set({ isLoading: false });
      }
    },

    loadAssignees: async () => {
      try {
        const response = await client.get('auth/assignees/');
        set({ assignees: response.data });
      } catch (err) {
        console.error('Failed to load assignees:', err);
      }
    },

    createUser: async ({ name, username, email, designation, password }) => {
      const payload = {
        name: name.trim(),
        username: username.trim(),
        designation,
      };
      if (email && email.trim()) {
        payload.email = email.trim();
      }
      if (password && password.trim()) {
        payload.password = password;
      }
      try {
        const response = await client.post('auth/users/', payload);
        await get().loadUsers();
        return { ok: true, data: response.data };
      } catch (err) {
        const msg = extractErrorMessage(err, 'Failed to create user account.');
        return { ok: false, error: msg };
      }
    },

    updateUserStatus: async (userId, isActive) => {
      try {
        const response = await client.patch(`auth/users/${userId}/`, { is_active: isActive });
        await get().loadUsers();
        return { ok: true, data: response.data };
      } catch (err) {
        const msg = extractErrorMessage(err, 'Failed to update user status.');
        return { ok: false, error: msg };
      }
    },
  };
});
