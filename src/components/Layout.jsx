import { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useFinanceStore } from '../store/financeStore';
import { useStaffStore } from '../store/staffStore';
import { useNotesStore } from '../store/notesStore';
import { usePartiesStore } from '../store/partiesStore';
import { useAuthStore } from '../store/authStore';
import { AlertCircle, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

export const Layout = ({ children }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const toast = useFinanceStore(state => state.toast);
  const currentUser = useAuthStore(state => state.currentUser);

  const { fetchCategories, fetchBilling, fetchPurchases, fetchExpenses, fetchLedger, fetchAdjustments } = useFinanceStore();
  const { fetchDesignations, fetchStaff, fetchAdvances, fetchAttendance, fetchSalaries } = useStaffStore();
  const { fetchNotes } = useNotesStore();
  const {
    fetchVendorTypes,
    fetchVendors,
    fetchVendorPayments,
    fetchCustomers,
    fetchCustomerSales,
    fetchCustomerPayments,
  } = usePartiesStore();
  const { loadUsers, loadAssignees, refreshCurrentUser } = useAuthStore();
  const userId = currentUser?.id;
  const userRole = currentUser?.role;

  useEffect(() => {
    if (userId) {
      refreshCurrentUser();
    }
  }, [userId, refreshCurrentUser]);

  useEffect(() => {
    if (userId && userRole) {
      const role = userRole;

      // Common fetches for authenticated operational roles (Owner, Manager, Staff)
      if (role !== 'DEFAULT') {
        fetchCategories();
        fetchBilling();
        fetchDesignations();
        fetchStaff();
        fetchAdvances();
        fetchAttendance();
        fetchSalaries();
      }

      if (role === 'OWNER' || role === 'MANAGER') {
        fetchPurchases();
        fetchVendorTypes();
        fetchVendors();
        fetchVendorPayments();
        fetchCustomers();
        fetchCustomerSales();
        fetchCustomerPayments();
        fetchExpenses();
        fetchNotes();
        loadAssignees();
      }

      if (role === 'OWNER') {
        fetchLedger();
        fetchAdjustments();
        loadUsers();
      }
    }
  }, [
    userId,
    userRole,
    fetchCategories,
    fetchBilling,
    fetchDesignations,
    fetchStaff,
    fetchAdvances,
    fetchAttendance,
    fetchSalaries,
    fetchPurchases,
    fetchVendorTypes,
    fetchVendors,
    fetchVendorPayments,
    fetchCustomers,
    fetchCustomerSales,
    fetchCustomerPayments,
    fetchExpenses,
    fetchNotes,
    loadAssignees,
    fetchLedger,
    fetchAdjustments,
    loadUsers,
  ]);

  return (
    <div className="min-h-screen bg-dark-bg grid-bg flex">
      {/* Navigation sidebar (drawer on mobile/tablet, fixed on lg+) */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Primary viewport wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Header toolbar */}
        <Topbar onMenuClick={() => setIsSidebarOpen(prev => !prev)} />

        {/* Render child pages */}
        <main className="flex-1 mt-16 p-3 sm:p-5 lg:p-6 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Global reactive toast indicator */}
      {toast && (
        <div className={`fixed top-4 right-4 left-4 sm:left-auto max-w-[calc(100vw-2rem)] sm:max-w-sm z-[60] px-4 py-3.5 rounded-xl shadow-2xl border flex items-center gap-3 animate-fade-in ${
          toast.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/25 text-emerald-400' :
          toast.type === 'warning' ? 'bg-amber-950/90 border-amber-500/25 text-amber-400' :
          toast.type === 'error' ? 'bg-rose-950/90 border-rose-500/25 text-rose-400' :
          'bg-slate-900/90 border-white/10 text-gray-200'
        }`}>
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-brand-danger shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-brand-primary shrink-0" />}
          <span className="text-xs font-semibold font-sans">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
export default Layout;
