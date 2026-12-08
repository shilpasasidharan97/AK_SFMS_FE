import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useNotesStore } from '../store/notesStore';
import { Bell, LogOut, ArrowLeftRight, ShieldAlert, Key } from 'lucide-react';
import { EntryFormModal } from './EntryFormModal';

export const Topbar = () => {
  const { currentUser, login, logout } = useAuthStore();
  const { notes } = useNotesStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [targetRole, setTargetRole] = useState(null);
  
  // Auth modal states
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!currentUser) return null;

  // Derive page title from path
  const getPageTitle = (path) => {
    switch (path) {
      case '/': return 'Dashboard Overview';
      case '/billing': return 'Daily Sales & Billing';
      case '/purchases': return 'Purchases & Acquisitions';
      case '/expenses': return 'Operational Expenses';
      case '/cashflow': return 'Cash Flow Ledger';
      case '/attendance': return 'Staff Attendance Ledger';
      case '/staff': return 'Staff Profiles';
      case '/salary': return 'Salary Processing';
      case '/notes': return 'Sticky Notes & Calendar';
      case '/reports': return 'Financial Analytics Reports';
      case '/settings': return 'System Settings';
      default:
        if (path.startsWith('/staff/')) return 'Staff Member Profile';
        return 'SFMS Suite';
    }
  };

  // Find incomplete reminders due today/past due
  const todayStr = new Date().toISOString().split('T')[0];
  const activeReminders = notes.filter(n => n.due_date && !n.is_completed && n.due_date <= todayStr);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRoleSelect = (role) => {
    if (role === currentUser.role) {
      setShowRoleMenu(false);
      return;
    }
    setTargetRole(role);
    setUsernameInput('');
    setPasswordInput('');
    setAuthError('');
    setShowRoleMenu(false);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsSubmitting(true);

    const success = await login(usernameInput, passwordInput);

    if (success) {
      // Get newly logged-in user details from store state
      const newUser = useAuthStore.getState().currentUser;
      if (newUser && newUser.role !== targetRole) {
        setAuthError(`Warning: Logged in successfully, but the user is a ${newUser.role} instead of the target role ${targetRole}.`);
        // We still keep them logged in but warn them
        setTimeout(() => {
          setTargetRole(null);
          navigate('/');
        }, 2000);
      } else {
        setTargetRole(null);
        navigate('/');
      }
    } else {
      setAuthError(useAuthStore.getState().error || 'Invalid credentials. Please try again.');
    }
    setIsSubmitting(false);
  };

  // Helper to suggest usernames based on role
  const getRoleSuggestion = (role) => {
    switch (role) {
      case 'OWNER': return 'Try "rahul" (password: rahul1234) or another owner username.';
      case 'MANAGER': return 'Try "pooja" (password: pooja1234) or another manager username.';
      case 'STAFF': return 'Try "amit" (password: amit1234) or other cashier profiles.';
      case 'DEFAULT': return 'Try "default" (password: default1234).';
      default: return '';
    }
  };

  return (
    <header className="h-16 fixed top-0 right-0 left-64 bg-glass border-b border-dark-border z-20 flex items-center justify-between px-6">
      {/* Title */}
      <div>
        <h2 className="text-lg font-bold font-heading text-white tracking-wide">
          {getPageTitle(location.pathname)}
        </h2>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        
        {/* Role Switcher Pill */}
        <div className="relative">
          <button
            onClick={() => setShowRoleMenu(!showRoleMenu)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-brand-primary/10 border border-brand-primary/30 text-brand-primary hover:bg-brand-primary/20 transition-all cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Role: {currentUser.role}</span>
          </button>

          {/* Role selector dropdown */}
          {showRoleMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-dark-border rounded-2xl shadow-2xl p-1.5 z-50 animate-fade-in">
              <div className="px-3 py-2 text-[9px] uppercase font-bold text-gray-500 border-b border-dark-border mb-1">
                Switch Session User Role
              </div>
              {['OWNER', 'MANAGER', 'STAFF', 'DEFAULT'].map(role => (
                <button
                  key={role}
                  onClick={() => handleRoleSelect(role)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    currentUser.role === role
                      ? 'bg-brand-primary/20 text-brand-primary'
                      : 'text-gray-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {role === 'OWNER' && 'Owner'}
                  {role === 'MANAGER' && 'Manager'}
                  {role === 'STAFF' && 'Staff'}
                  {role === 'DEFAULT' && 'Default'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications Bell */}
        <div className="relative cursor-pointer hover:bg-white/5 p-2 rounded-lg transition-colors group" onClick={() => navigate('/notes')}>
          <Bell className="w-5 h-5 text-gray-400 group-hover:text-gray-200" />
          {activeReminders.length > 0 && (
            <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-brand-danger rounded-full border-2 border-dark-bg animate-pulse"></span>
          )}
        </div>

        {/* Vertical line divider */}
        <div className="h-6 w-px bg-dark-border"></div>

        {/* Logout */}
        <button 
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-200"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Role Switching Authentication Modal */}
      {targetRole && (
        <EntryFormModal
          isOpen={!!targetRole}
          onClose={() => setTargetRole(null)}
          title={`Authenticate as ${targetRole}`}
        >
          <form onSubmit={handleAuthSubmit} className="space-y-4 text-left">
            <div>
              <p className="text-[10px] text-gray-400 leading-normal mb-3">
                To switch your view, please enter the login credentials of a user configured with the <strong>{targetRole}</strong> role.
              </p>
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Username</label>
              <input 
                type="text" 
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="e.g. rahul, amit, pooja"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Password</label>
              <input 
                type="password" 
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>

            {authError && (
              <div className="p-3 bg-rose-500/10 border border-brand-danger/25 text-rose-400 text-[10px] rounded-xl flex gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="p-3 bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-[10px] rounded-xl flex gap-2">
              <Key className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block uppercase leading-none mb-1">Developer Helper Tip</span>
                <span>{getRoleSuggestion(targetRole)}</span>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
              <button 
                type="button"
                onClick={() => setTargetRole(null)}
                className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {isSubmitting ? 'Verifying...' : 'Authenticate & Switch'}
              </button>
            </div>
          </form>
        </EntryFormModal>
      )}
    </header>
  );
};

export default Topbar;

