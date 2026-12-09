import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useNotesStore } from '../store/notesStore';
import { useFinanceStore } from '../store/financeStore';
import { Bell, LogOut, KeyRound, ShieldAlert, BadgeCheck, Menu } from 'lucide-react';
import { EntryFormModal } from './EntryFormModal';
import { getTodayLocalStr } from '../utils/dateUtils';
import { appConfig } from '../utils/appConfig';

export const Topbar = ({ onMenuClick }) => {
  const { currentUser, logout, changePassword } = useAuthStore();
  const { notes } = useNotesStore();
  const { setToast } = useFinanceStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Change Password modal states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [isSavingPwd, setIsSavingPwd] = useState(false);

  const appName = appConfig.APP_NAME;

  const getPageTitle = (path) => {
    switch (path) {
      case '/': return 'Dashboard Overview';
      case '/billing': return 'Daily Sales & Billing';
      case '/customers': return 'Customers & Credit Ledger';
      case '/purchases': return 'Purchases & Acquisitions';
      case '/vendors': return 'Vendors & Suppliers';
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
        if (path.startsWith('/vendors/')) return 'Vendor Account & Ledger';
        if (path.startsWith('/customers/')) return 'Customer Account & Ledger';
        return `${appName} Expense Management`;
    }
  };

  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    if (currentUser) {
      document.title = `${pageTitle} | ${appName}`;
    }
  }, [currentUser, pageTitle, appName]);

  if (!currentUser) return null;

  const todayStr = getTodayLocalStr();
  const activeReminders = notes.filter(n => n.due_date && !n.is_completed && n.due_date <= todayStr);
  const displayRole = currentUser.designation_name || currentUser.role;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwdError('');
    setShowPasswordModal(true);
  };

  const isPasswordFormValid = Boolean(
    currentPassword &&
    newPassword.length >= 6 &&
    confirmPassword === newPassword
  );

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!isPasswordFormValid || isSavingPwd) return;
    setPwdError('');
    setIsSavingPwd(true);
    const res = await changePassword(currentPassword, newPassword);
    setIsSavingPwd(false);

    if (res.ok) {
      setShowPasswordModal(false);
      setToast({ type: 'success', message: 'Password updated successfully.' });
    } else {
      setPwdError(res.error || 'Failed to update password.');
    }
  };

  return (
    <header className="h-16 fixed top-0 right-0 left-0 lg:left-64 bg-glass border-b border-dark-border z-20 flex items-center justify-between px-3 sm:px-6 gap-2">
      {/* Hamburger (mobile/tablet) + Title */}
      <div className="flex items-center gap-2 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <h2 className="text-sm sm:text-lg font-bold font-heading text-white tracking-wide truncate">
          {pageTitle}
        </h2>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Designation / Role Badge */}
        <div
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-brand-primary/10 border border-brand-primary/30 text-brand-primary"
          title={`Signed in as @${currentUser.username}`}
        >
          <BadgeCheck className="w-3.5 h-3.5" />
          <span>{displayRole}</span>
        </div>

        {/* Change Password */}
        <button
          type="button"
          onClick={openPasswordModal}
          className="relative flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-gray-300 hover:text-white hover:bg-white/5 border border-dark-border transition-colors"
          title={currentUser.is_first_login ? 'Recommended: update your initial password' : 'Change password'}
          aria-label="Change Password"
        >
          <KeyRound className="w-3.5 h-3.5 text-brand-primary" />
          <span className="hidden sm:inline">Password</span>
          {currentUser.is_first_login && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          )}
        </button>

        {/* Notifications Bell */}
        <div
          className="relative cursor-pointer hover:bg-white/5 p-2 rounded-lg transition-colors group"
          onClick={() => navigate('/notes')}
          title="Notes & Reminders"
        >
          <Bell className="w-5 h-5 text-gray-400 group-hover:text-gray-200" />
          {activeReminders.length > 0 && (
            <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-brand-danger rounded-full border-2 border-dark-bg animate-pulse"></span>
          )}
        </div>

        {/* Vertical line divider */}
        <div className="hidden sm:block h-6 w-px bg-dark-border"></div>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign Out"
          title="Sign Out"
          className="flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-xs font-medium text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-200"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>

      {/* Change Password Modal */}
      <EntryFormModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Change Account Password"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4 text-left">
          {currentUser.is_first_login && (
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
              You are still using your initial auto-generated password. Set a personal password below.
            </p>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Current Password *
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              New Password (min 6 characters) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Confirm New Password *
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
            {confirmPassword && confirmPassword !== newPassword && (
              <p className="text-[10px] text-rose-400 mt-1">Passwords do not match.</p>
            )}
          </div>

          {pwdError && (
            <div className="p-3 bg-rose-500/10 border border-brand-danger/25 text-rose-400 text-[10px] rounded-xl flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{pwdError}</span>
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button
              type="button"
              onClick={() => setShowPasswordModal(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isPasswordFormValid || isSavingPwd}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </EntryFormModal>
    </header>
  );
};

export default Topbar;
