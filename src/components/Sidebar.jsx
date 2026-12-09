import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { 
  LayoutDashboard, 
  ReceiptIndianRupee, 
  ShoppingBag, 
  Truck,
  UserRound,
  TrendingUp, 
  Wallet, 
  Users, 
  CalendarDays, 
  BadgeIndianRupee, 
  BarChart3, 
  NotebookPen, 
  Settings,
  X
} from 'lucide-react';

export const Sidebar = ({ isOpen = false, onClose = () => {} }) => {
  const currentUser = useAuthStore(state => state.currentUser);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);
  
  if (!currentUser) return null;
  const role = currentUser.role;

  const appConfig = window.APP_CONFIG || {};
  const appName = appConfig.APP_NAME || 'SFMS';
  const appVersion = appConfig.APP_VERSION || 'v1.0';
  const logoPath = appConfig.LOGO_PATH || '/logo.jpg';

  // Define sidebar items with roles allowed
  const navigationItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['OWNER', 'MANAGER', 'STAFF', 'DEFAULT'] },
    { name: 'Daily Billing', path: '/billing', icon: ReceiptIndianRupee, roles: ['OWNER', 'MANAGER', 'STAFF'] },
    { name: 'Customers', path: '/customers', icon: UserRound, roles: ['OWNER', 'MANAGER'] },
    { name: 'Purchases', path: '/purchases', icon: ShoppingBag, roles: ['OWNER', 'MANAGER'] },
    { name: 'Vendors', path: '/vendors', icon: Truck, roles: ['OWNER', 'MANAGER'] },
    { name: 'Expenses', path: '/expenses', icon: Wallet, roles: ['OWNER', 'MANAGER'] },
    { name: 'Cash Flow Ledger', path: '/cashflow', icon: TrendingUp, roles: ['OWNER'] },
    { name: 'Attendance Entry', path: '/attendance', icon: CalendarDays, roles: ['OWNER', 'MANAGER'] },
    { name: 'Staff Profiles', path: '/staff', icon: Users, roles: ['OWNER'] },
    { 
      name: 'My Attendance & Salary', 
      path: currentUser?.staff_profile_id ? `/staff/${currentUser.staff_profile_id}` : '/', 
      icon: Users, 
      roles: ['STAFF'] 
    },
    { name: 'Salary Processing', path: '/salary', icon: BadgeIndianRupee, roles: ['OWNER'] },
    { name: 'Notes & Calendar', path: '/notes', icon: NotebookPen, roles: ['OWNER', 'MANAGER'] },
    { name: 'Financial Reports', path: '/reports', icon: BarChart3, roles: ['OWNER'] },
    { name: 'Settings & Logs', path: '/settings', icon: Settings, roles: ['OWNER', 'MANAGER', 'STAFF', 'DEFAULT'] },
  ];

  const visibleItems = navigationItems.filter(item => item.roles.includes(role));

  const handleLogoClick = () => {
    navigate('/');
    onClose();
  };

  const displayName = currentUser.name || currentUser.username || 'User';

  return (
    <>
      {/* Mobile / Tablet Drawer Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
        />
      )}

      <aside
        className={`w-64 fixed inset-y-0 left-0 bg-slate-950/95 lg:bg-glass border-r border-dark-border z-40 flex flex-col justify-between p-4 transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Brand logo */}
          <div className="flex items-center justify-between px-2 py-3 border-b border-dark-border mb-4 shrink-0">
            <div
              onClick={handleLogoClick}
              className="flex items-center gap-3 cursor-pointer hover:opacity-85 active:scale-98 transition-all group min-w-0"
              title="Go to Dashboard"
            >
              <img 
                src={logoPath} 
                alt={`${appName} Logo`} 
                className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-green-500/20 border border-white/10 group-hover:scale-105 transition-transform shrink-0" 
              />
              <div className="min-w-0">
                <h1 className="text-lg font-bold font-heading text-white tracking-tight leading-none group-hover:text-brand-primary transition-colors truncate">{appName}</h1>
                <span className="text-[10px] text-gray-400">Financial Suite {appVersion}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Links */}
          <nav className="space-y-1 flex-1 min-h-0 overflow-y-auto pr-1 scrollbar-thin">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={onClose}
                  className={({ isActive }) => 
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                      isActive 
                        ? 'bg-gradient-to-r from-brand-primary/20 to-brand-primary/5 text-brand-primary border-l-4 border-brand-primary pl-2 shadow-inner' 
                        : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                    }`
                  }
                >
                  <Icon className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                  <span className="truncate">{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card info */}
        <div className="border-t border-dark-border pt-4 px-3 flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-brand-primary/30 to-green-500/10 border border-brand-primary/30 flex items-center justify-center font-bold text-brand-primary uppercase shrink-0">
              {displayName[0]}
            </div>
            <div className="overflow-hidden min-w-0">
              <h4 className="text-sm font-bold text-white truncate leading-none mb-1">{displayName}</h4>
              <span className="text-[10px] text-brand-success bg-brand-success/10 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold font-sans inline-block max-w-full truncate">
                {currentUser.designation_name || currentUser.role}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
