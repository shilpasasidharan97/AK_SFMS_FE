import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { useNotificationStore } from '../store/notificationStore';
import {
  Bell,
  LogOut,
  KeyRound,
  ShieldAlert,
  BadgeCheck,
  Menu,
  CheckCheck,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';
import { EntryFormModal } from './EntryFormModal';
import { appConfig } from '../utils/appConfig';
import { initNotificationAudio } from '../utils/notificationSound';

const ACTION_BADGE_CLASS = {
  CREATED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  UPDATED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  DELETED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  APPROVED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  REJECTED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  PAID: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  OTHER: 'bg-gray-500/15 text-gray-300 border-gray-500/30',
};

const formatExactTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatRelativeTime = (iso) => {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const Topbar = ({ onMenuClick }) => {
  const { currentUser, logout, changePassword } = useAuthStore();
  const { setToast } = useFinanceStore();
  const {
    notifications,
    unreadCount,
    liveBanner,
    isLoading: isLoadingNotifs,
    fetchNotifications,
    fetchUnreadCount,
    markAsRead,
    markAllAsRead,
    dismissBanner,
    reset: resetNotifications,
  } = useNotificationStore();

  const location = useLocation();
  const navigate = useNavigate();

  // Notification drawer state (Owner only)
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState('ALL'); // 'ALL' | 'UNREAD'
  const [expandedNotifId, setExpandedNotifId] = useState(null);
  const notifContainerRef = useRef(null);

  // Change Password modal states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [isSavingPwd, setIsSavingPwd] = useState(false);

  const appName = appConfig.APP_NAME;
  const isOwner = currentUser?.role === 'OWNER';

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

  // Poll unread notification count for OWNER accounts every 5s & on tab focus + unlock audio
  useEffect(() => {
    if (!isOwner) {
      resetNotifications();
      return;
    }
    initNotificationAudio();
    fetchUnreadCount();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchUnreadCount();
      }
    }, 5000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchUnreadCount();
        if (notifOpen) fetchNotifications({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isOwner, fetchUnreadCount, fetchNotifications, resetNotifications, notifOpen]);

  // Auto-dismiss live floating notification banner after 5.5s
  useEffect(() => {
    if (!liveBanner) return;
    const t = setTimeout(() => {
      dismissBanner();
    }, 5500);
    return () => clearTimeout(t);
  }, [liveBanner, dismissBanner]);

  // Close popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  if (!currentUser) return null;

  const displayRole = currentUser.designation_name || currentUser.role;

  const handleToggleNotifs = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      fetchNotifications();
    }
  };

  const handleNotificationClick = async (item) => {
    const isCollapsing = expandedNotifId === item.id;
    setExpandedNotifId(isCollapsing ? null : item.id);
    if (!item.is_read) {
      await markAsRead(item.id);
    }
  };

  const handleBannerClick = async (banner) => {
    dismissBanner();
    setNotifTab('ALL');
    setNotifOpen(true);
    setExpandedNotifId(banner.id);
    await fetchNotifications({ silent: true });
    if (!banner.is_read) {
      await markAsRead(banner.id);
    }
  };

  const handleLogout = () => {
    resetNotifications();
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

  const visibleNotifs =
    notifTab === 'UNREAD'
      ? notifications.filter((n) => !n.is_read)
      : notifications;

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

        {/* Owner-Only Live Notifications Bell & Popover */}
        {isOwner && (
          <div className="relative" ref={notifContainerRef}>
            <button
              type="button"
              onClick={handleToggleNotifs}
              aria-label="Owner Notifications"
              title="Owner Notifications"
              className={`relative p-2 rounded-lg transition-colors border ${
                notifOpen
                  ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                  : 'border-transparent hover:bg-white/5 text-gray-400 hover:text-gray-200'
              }`}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-dark-bg shadow-sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute right-2 sm:right-0 top-16 sm:top-12 w-[calc(100vw-1rem)] sm:w-[440px] max-h-[80vh] bg-[#0f172a] border border-dark-border rounded-2xl shadow-2xl overflow-hidden flex flex-col z-50">
                {/* Drawer Header */}
                <div className="px-4 py-3 border-b border-dark-border flex items-center justify-between bg-[#111827]">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">Notifications</h3>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-brand-primary/20 text-brand-primary">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/10 transition-colors"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all seen</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="px-3 py-2 border-b border-dark-border flex gap-1.5 bg-[#0b1220]">
                  <button
                    type="button"
                    onClick={() => setNotifTab('ALL')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      notifTab === 'ALL'
                        ? 'bg-brand-primary text-black'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('UNREAD')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      notifTab === 'UNREAD'
                        ? 'bg-brand-primary text-black'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>

                {/* Notification List */}
                <div className="overflow-y-auto divide-y divide-dark-border/70">
                  {isLoadingNotifs && notifications.length === 0 ? (
                    <div className="py-10 text-center text-xs text-gray-400">
                      Loading notifications...
                    </div>
                  ) : visibleNotifs.length === 0 ? (
                    <div className="py-10 px-4 text-center text-xs text-gray-400">
                      {notifTab === 'UNREAD'
                        ? 'All caught up! No unseen notifications.'
                        : 'No activity notifications yet.'}
                    </div>
                  ) : (
                    visibleNotifs.map((item) => {
                      const badgeCls =
                        ACTION_BADGE_CLASS[item.action_type] || ACTION_BADGE_CLASS.OTHER;
                      const isExpanded = expandedNotifId === item.id;
                      const changeEntries = Object.entries(item.details?.changes || {});
                      const fieldEntries = Object.entries(item.details?.fields || {});
                      return (
                        <div
                          key={item.id}
                          className={`transition-colors ${
                            !item.is_read
                              ? 'bg-brand-primary/[0.08] border-l-2 border-l-brand-primary'
                              : isExpanded
                                ? 'bg-white/[0.03]'
                                : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleNotificationClick(item)}
                            className="w-full text-left px-4 py-3 hover:bg-white/[0.04] transition-colors flex gap-3 items-start"
                          >
                            <div className="pt-1 shrink-0">
                              {!item.is_read ? (
                                <span className="block w-2.5 h-2.5 rounded-full bg-brand-primary shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-gray-500" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs truncate ${
                                    !item.is_read
                                      ? 'font-bold text-white'
                                      : 'font-medium text-gray-300'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] text-gray-500">
                                    {formatRelativeTime(item.created_at)}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-brand-primary" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
                                  )}
                                </div>
                              </div>
                              <p
                                className={`text-[11px] mt-0.5 leading-relaxed ${
                                  !item.is_read ? 'text-gray-200' : 'text-gray-400'
                                }`}
                              >
                                {item.message}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${badgeCls}`}
                                >
                                  {item.action_type}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  by <span className="text-gray-300 font-medium">{item.actor_name}</span>
                                  {item.actor_designation ? ` (${item.actor_designation})` : ''}
                                </span>
                                {changeEntries.length > 0 && (
                                  <span className="text-[10px] text-amber-300 font-medium">
                                    · {changeEntries.length} field{changeEntries.length > 1 ? 's' : ''} changed
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-3.5 pt-0.5">
                              <div className="bg-[#0b1220] border border-dark-border/80 rounded-xl p-3 space-y-3 text-left">
                                {/* Field Changes (Old -> New) */}
                                {changeEntries.length > 0 && (
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1.5">
                                      Changed Fields
                                    </p>
                                    <div className="space-y-1.5">
                                      {changeEntries.map(([label, diff]) => (
                                        <div
                                          key={label}
                                          className="flex flex-col gap-1 bg-white/[0.03] border border-dark-border/60 rounded-lg px-2.5 py-1.5"
                                        >
                                          <span className="text-[10px] font-semibold text-gray-400">
                                            {label}
                                          </span>
                                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                                            <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 line-through">
                                              {diff?.old ?? '—'}
                                            </span>
                                            <ArrowRight className="w-3 h-3 text-gray-500 shrink-0" />
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                                              {diff?.new ?? '—'}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Full Record Fields */}
                                {fieldEntries.length > 0 && (
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-primary mb-1.5">
                                      Full Details
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {fieldEntries.map(([label, val]) => (
                                        <div
                                          key={label}
                                          className="bg-white/[0.025] border border-dark-border/50 rounded-lg px-2.5 py-1.5"
                                        >
                                          <div className="text-[9px] uppercase tracking-wider text-gray-500 font-semibold">
                                            {label}
                                          </div>
                                          <div className="text-[11px] text-gray-200 font-medium break-words mt-0.5">
                                            {val === null || val === undefined || val === '' ? '—' : String(val)}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Activity Metadata */}
                                <div className="pt-2 border-t border-dark-border/60 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-gray-400">
                                  <div>
                                    <span className="text-gray-500">Module: </span>
                                    <span className="text-gray-200 font-medium">{item.module}</span>
                                  </div>
                                  <div>
                                    <span className="text-gray-500">Action: </span>
                                    <span className="text-gray-200 font-medium">{item.action_type}</span>
                                  </div>
                                  <div className="col-span-2">
                                    <span className="text-gray-500">Done by: </span>
                                    <span className="text-gray-200 font-medium">
                                      {item.actor_name}
                                      {item.actor_designation ? ` (${item.actor_designation})` : ''}
                                    </span>
                                  </div>
                                  <div className="col-span-2">
                                    <span className="text-gray-500">Time: </span>
                                    <span className="text-gray-200">{formatExactTime(item.created_at)}</span>
                                  </div>
                                  {item.read_at && (
                                    <div className="col-span-2">
                                      <span className="text-gray-500">Seen by you: </span>
                                      <span className="text-emerald-400">{formatExactTime(item.read_at)}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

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

      {/* Live Floating Notification Alert Toast (Owners Only — visible on every page) */}
      {isOwner && liveBanner && (
        <div className="fixed top-20 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-96 bg-[#0f172a] border border-brand-primary/50 rounded-2xl shadow-2xl p-3.5 flex items-start gap-3 animate-fade-in">
          <button
            type="button"
            onClick={() => handleBannerClick(liveBanner)}
            className="flex items-start gap-3 flex-1 min-w-0 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-brand-primary/15 border border-brand-primary/30 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-brand-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-primary shrink-0" />
                <p className="text-xs font-bold text-white truncate">{liveBanner.title}</p>
              </div>
              <p className="text-[11px] text-gray-200 mt-0.5 line-clamp-2 leading-relaxed">
                {liveBanner.message}
              </p>
              <p className="text-[10px] text-brand-primary mt-1 font-semibold">
                By {liveBanner.actor_name} · Tap to view full details
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss notification"
            className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
