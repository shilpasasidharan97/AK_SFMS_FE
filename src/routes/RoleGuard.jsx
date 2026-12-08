import React from 'react';
import { useAuthStore } from '../store/authStore';
import { ShieldAlert } from 'lucide-react';

export const RoleGuard = ({ children, allowedRoles }) => {
  const currentUser = useAuthStore(state => state.currentUser);

  if (!currentUser) return null;

  const hasAccess = allowedRoles.includes(currentUser.role);

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-8 bg-glass rounded-2xl border border-rose-500/20 max-w-md mx-auto mt-16 animate-fade-in">
        <ShieldAlert className="w-16 h-16 text-brand-danger mb-4" />
        <h2 className="text-2xl font-bold font-heading text-rose-400 mb-2">Access Denied</h2>
        <p className="text-gray-400 mb-6">
          Your current session role is <span className="text-amber-400 font-semibold">{currentUser.role}</span>, which does not have permission to access this financial module.
        </p>
        <div className="text-xs text-gray-500">
          Only users with roles: [{allowedRoles.join(', ')}] are permitted.
        </div>
      </div>
    );
  }

  return children;
};
export default RoleGuard;
