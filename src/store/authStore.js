import { create } from 'zustand';
import client from '../api/client';

export const useAuthStore = create((set, get) => {
  // Read initial current user from localStorage if it exists and has a token
  let initialCurrentUser = null;
  try {
    const storedUser = localStorage.getItem('sfms_current_user');
    const storedToken = localStorage.getItem('sfms_access_token');
    initialCurrentUser = (storedUser && storedToken) ? JSON.parse(storedUser) : null;
  } catch {
    localStorage.removeItem('sfms_current_user');
  }

  return {
    users: [],
    assignees: [],
    currentUser: initialCurrentUser,
    isLoading: false,
    error: null,

    login: async (username, password) => {
      set({ isLoading: true, error: null });
      try {
        const response = await client.post('auth/login/', { username, password });
        const { access, refresh, user } = response.data;
        
        localStorage.setItem('sfms_access_token', access);
        localStorage.setItem('sfms_refresh_token', refresh);
        localStorage.setItem('sfms_current_user', JSON.stringify(user));
        
        set({ currentUser: user, isLoading: false });
        get().logAudit(user, 'Logged in successfully', 'User', user.id);
        return true;
      } catch (err) {
        let msg = 'Authentication failed';
        if (err.response && err.response.data) {
          msg = err.response.data.detail || err.response.data.non_field_errors || msg;
        }
        set({ isLoading: false, error: msg });
        return false;
      }
    },

    logout: () => {
      const user = get().currentUser;
      if (user) {
        get().logAudit(user, 'Logged out', 'User', user.id);
      }
      localStorage.removeItem('sfms_access_token');
      localStorage.removeItem('sfms_refresh_token');
      localStorage.removeItem('sfms_current_user');
      set({ currentUser: null, users: [], assignees: [] });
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
          localStorage.setItem('sfms_current_user', JSON.stringify(updatedUser));
          set({ currentUser: updatedUser });
          get().logAudit(updatedUser, 'Changed account password', 'User', user.id);
        }
        return true;
      } catch (err) {
        let msg = 'Password change failed';
        if (err.response && err.response.data) {
          msg = err.response.data.detail || JSON.stringify(err.response.data) || msg;
        }
        set({ error: msg });
        return false;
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

    createUser: async (name, username, email, role, password) => {
      const payload = { name, username, email, role };
      if (password) {
        payload.password = password;
      }
      try {
        const response = await client.post('auth/users/', payload);
        get().logAudit(get().currentUser, `Created new user account: ${name} (${role})`, 'User', response.data.id);
        await get().loadUsers();
        return response.data;
      } catch (err) {
        console.error('Failed to create user:', err);
        throw err;
      }
    },

    updateUserStatus: async (userId, isActive) => {
      try {
        const response = await client.patch(`auth/users/${userId}/`, { is_active: isActive });
        get().logAudit(
          get().currentUser, 
          `${isActive ? 'Activated' : 'Deactivated'} user account: ${response.data.name}`, 
          'User', 
          userId
        );
        await get().loadUsers();
      } catch (err) {
        console.error('Failed to update user status:', err);
      }
    },

    logAudit: (user, action, modelName, objectId) => {
      const auditLogs = JSON.parse(localStorage.getItem('sfms_audit_logs') || '[]');
      const newLog = {
        id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        user_name: user ? user.name : 'System',
        user_role: user ? user.role : 'SYSTEM',
        action,
        model_name: modelName,
        object_id: String(objectId),
        timestamp: new Date().toISOString()
      };
      
      const updatedLogs = [newLog, ...auditLogs].slice(0, 200);
      localStorage.setItem('sfms_audit_logs', JSON.stringify(updatedLogs));
    },

    getAuditLogs: () => {
      return JSON.parse(localStorage.getItem('sfms_audit_logs') || '[]');
    }
  };
});
