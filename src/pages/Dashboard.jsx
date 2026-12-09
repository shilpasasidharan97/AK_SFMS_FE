import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { StatCard } from '../components/StatCard';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { 
  Wallet, 
  TrendingUp, 
  TrendingDown, 
  UserRound,
  PlusCircle, 
  Pin, 
  ReceiptIndianRupee, 
  Clock,
  ArrowRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Dashboard = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const appConfig = window.APP_CONFIG || {};
  const logoPath = appConfig.LOGO_PATH || '/logo.jpg';
  const appSuiteTitle = appConfig.APP_SUITE_TITLE || 'Shop Financial Management Suite';
  const appName = appConfig.APP_NAME || 'SFMS';
  const {
    billing,
    categories,
    dashboardSummary,
    fetchDashboardSummary,
    upsertBilling,
    fetchBillingDaySummary,
    addExpense,
  } = useFinanceStore();
  const navigate = useNavigate();

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  // Cashier billing form state
  const [openingBalance, setOpeningBalance] = useState('');
  const [totalBills, setTotalBills] = useState('');
  const [grandTotal, setGrandTotal] = useState('');
  const [gpayAmount, setGpayAmount] = useState('');
  const [after12amCash, setAfter12amCash] = useState('');
  const [billNote, setBillNote] = useState('');
  const [staffDaySummary, setStaffDaySummary] = useState(null);

  useEffect(() => {
    if (!currentUser || currentUser.role === 'DEFAULT') return;
    fetchDashboardSummary(todayStr);
    if (currentUser.role === 'STAFF') {
      fetchBillingDaySummary(todayStr).then(data => {
        if (data) setStaffDaySummary(data);
      });
    }
  }, [currentUser, todayStr, fetchDashboardSummary, fetchBillingDaySummary]);

  // Manager quick expense state
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [expCategory, setExpCategory] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPaidTo, setExpPaidTo] = useState('');
  const [expNote, setExpNote] = useState('');

  const quickExpenseCategories = categories.filter(c => c.show_in_quick_expense);
  const quickCategoryOptions = quickExpenseCategories.length > 0 ? quickExpenseCategories : categories;

  const openQuickExpenseModal = () => {
    setExpCategory('');
    setShowQuickExpense(true);
  };

  const isQuickExpenseValid = Boolean(
    expCategory &&
    String(expAmount).trim() !== '' &&
    Number(expAmount) > 0 &&
    expPaidTo.trim()
  );

  const todayBilling = billing.find(b => b.date === todayStr);
  const staffLiveCredit = Number(staffDaySummary?.credit_amount ?? todayBilling?.credit_amount ?? 0);
  const staffLiveDue = Number(staffDaySummary?.due_collection ?? todayBilling?.due_collection ?? 0);
  const staffLiveDueCash = Number(staffDaySummary?.due_collection_cash ?? todayBilling?.due_collection_cash ?? 0);
  const staffLiveExpenses = Number(staffDaySummary?.expenses_total ?? todayBilling?.expenses_total ?? 0);
  const staffCalcCash = Number(grandTotal || 0) - Number(gpayAmount || 0) - staffLiveCredit;
  const staffCashNegative = String(grandTotal).trim() !== '' && staffCalcCash < 0;
  const staffClosingCash =
    Number(openingBalance || 0) +
    Math.max(0, staffCalcCash) +
    staffLiveDueCash +
    Number(after12amCash || 0) -
    staffLiveExpenses;

  const isCashierFormValid = Boolean(
    String(openingBalance).trim() !== '' &&
    Number(openingBalance) >= 0 &&
    String(totalBills).trim() !== '' &&
    Number(totalBills) >= 0 &&
    String(grandTotal).trim() !== '' &&
    Number(grandTotal) >= 0 &&
    String(gpayAmount).trim() !== '' &&
    Number(gpayAmount) >= 0 &&
    String(after12amCash).trim() !== '' &&
    Number(after12amCash) >= 0 &&
    !staffCashNegative
  );

  if (!currentUser) return null;
  const role = currentUser.role;

  // Server-aggregated dashboard summary values (GET /api/v1/dashboard/summary/)
  const hasTodayBilling = Boolean(dashboardSummary?.has_today_billing ?? todayBilling);
  const billingTotal = Number(dashboardSummary?.daily_revenue ?? todayBilling?.grand_total ?? 0);
  const billsCount = Number(dashboardSummary?.bills_count ?? todayBilling?.total_bills ?? 0);

  const dailyExpenseTotal = Number(dashboardSummary?.daily_expense || 0);
  const dailyExpenseCount = Number(dashboardSummary?.daily_expense_count || 0);

  const totalCustomerCredit = Number(dashboardSummary?.total_customer_credit || 0);
  const dueCustomersCount = Number(dashboardSummary?.due_customers_count || 0);

  const vendorAndPurchasePayable = Number(dashboardSummary?.vendor_and_purchase_payable || 0);
  const pendingVendorCount = Number(dashboardSummary?.pending_vendor_count || 0);
  const pendingSalariesTotal = Number(dashboardSummary?.pending_salaries_total || 0);

  const ownerTotalToPay = Number(dashboardSummary?.total_amount_to_pay || 0);
  const ownerPayableDescription =
    pendingSalariesTotal > 0
      ? `Vendors ₹${vendorAndPurchasePayable.toLocaleString()} · Salaries ₹${pendingSalariesTotal.toLocaleString()}`
      : `${pendingVendorCount} unsettled vendor / credit bill${pendingVendorCount === 1 ? '' : 's'}`;

  const chartData = dashboardSummary?.chart_data || [];
  const pinnedNotes = dashboardSummary?.pinned_notes || [];
  const totalNotesCount = dashboardSummary?.total_notes_count ?? pinnedNotes.length;

  // Submit cashier sales log
  const handleCashierSubmit = async (e) => {
    e.preventDefault();
    if (!isCashierFormValid) return;
    const res = await upsertBilling(
      {
        date: todayStr,
        opening_balance: Number(openingBalance).toFixed(2),
        total_bills: Number(totalBills),
        grand_total: Number(grandTotal).toFixed(2),
        gpay_amount: Number(gpayAmount).toFixed(2),
        after_12am_cash_sale: Number(after12amCash).toFixed(2),
        note: billNote.trim(),
      },
      currentUser
    );
    if (res) {
      setOpeningBalance('');
      setTotalBills('');
      setGrandTotal('');
      setGpayAmount('');
      setAfter12amCash('');
      setBillNote('');
      await Promise.all([
        fetchDashboardSummary(todayStr),
        fetchBillingDaySummary(todayStr).then(data => {
          if (data) setStaffDaySummary(data);
        }),
      ]);
    }
  };

  // Submit manager quick expense
  const handleManagerExpenseSubmit = async (e) => {
    e.preventDefault();
    const res = await addExpense({
      date: todayStr,
      category: expCategory,
      amount: Number(expAmount),
      paid_to: expPaidTo,
      note: expNote,
      receipt: null
    }, currentUser);

    if (res) {
      await fetchDashboardSummary(todayStr);
      // Clear and close
      setExpAmount('');
      setExpPaidTo('');
      setExpNote('');
      setShowQuickExpense(false);
    }
  };

  // 1. OWNER VIEW LAYOUT
  if (role === 'OWNER') {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Row 1: Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Daily Revenue" 
            value={`₹${billingTotal.toLocaleString()}`}
            icon={TrendingUp} 
            color="emerald"
            description={`${billsCount} bill${billsCount === 1 ? '' : 's'} logged today`}
            onClick={() => navigate('/billing')}
          />
          <StatCard 
            title="Daily Expense" 
            value={`₹${dailyExpenseTotal.toLocaleString()}`}
            icon={TrendingDown} 
            color="rose"
            description={`${dailyExpenseCount} expense entr${dailyExpenseCount === 1 ? 'y' : 'ies'} today`}
            onClick={() => navigate('/expenses')}
          />
          <StatCard 
            title="Customer Credit Due" 
            value={`₹${totalCustomerCredit.toLocaleString()}`}
            icon={UserRound} 
            color="amber"
            description={`${dueCustomersCount} customer${dueCustomersCount === 1 ? '' : 's'} need to pay`}
            onClick={() => navigate('/customers')}
          />
          <StatCard 
            title="Total Amount to Pay" 
            value={`₹${ownerTotalToPay.toLocaleString()}`}
            icon={Wallet} 
            color="rose"
            description={ownerPayableDescription}
            onClick={() => navigate('/vendors')}
          />
        </div>

        {/* Row 2: Charts and Pinned Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue Chart */}
          <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-4 sm:p-5 shadow-xl min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold font-heading text-white">7-Day Financial Performance</h3>
              <button 
                onClick={() => navigate('/reports')}
                className="text-xs text-brand-primary font-semibold hover:underline flex items-center gap-1"
              >
                <span>Full Reports</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#6b7280" fontSize={10} tickLine={false} />
                  <YAxis stroke="#6b7280" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    labelStyle={{ color: '#94a3b8', fontSize: '11px', fontWeight: 'bold' }}
                    itemStyle={{ color: '#fff', fontSize: '12px' }}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '10px' }} />
                  <Bar dataKey="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sticky Notes & Announcements */}
          <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-2">
                <div className="flex items-center gap-2">
                  <Pin className="w-4 h-4 text-brand-primary" />
                  <h3 className="text-sm font-bold font-heading text-white">Pinned Notes & Alerts</h3>
                </div>
                <button 
                  onClick={() => navigate('/notes')}
                  className="text-xs text-brand-primary font-semibold hover:underline"
                >
                  Manage
                </button>
              </div>

              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {pinnedNotes.length > 0 ? (
                  pinnedNotes.map(note => (
                    <div key={note.id} className="p-3 bg-white/3 border border-white/5 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white truncate">{note.title}</span>
                        <span className="text-[9px] text-brand-primary uppercase font-bold bg-brand-primary/10 px-2 py-0.5 rounded-full shrink-0">{note.assigned_to}</span>
                      </div>
                      <p className="text-gray-400 text-[11px] leading-relaxed">{note.body}</p>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 py-8 text-xs">
                    No pinned notes. Pinned notes appear here.
                  </div>
                )}
              </div>
            </div>

            {/* Live sync indicator */}
            <div className="border-t border-dark-border pt-3 mt-4 text-[10px] text-gray-400 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-brand-success" />
              <span>Synced with live database ({totalNotesCount} notes)</span>
            </div>
          </div>
        </div>

        {/* Row 3: Quick Action shortcuts */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button 
            onClick={() => navigate('/billing')}
            className="p-4 bg-gradient-to-tr from-brand-primary/10 to-emerald-500/5 hover:from-brand-primary/20 hover:to-emerald-500/10 border border-brand-primary/20 hover:border-brand-primary/40 rounded-2xl flex items-center justify-between gap-3 text-left transition-all duration-300 group"
          >
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-white">Manage Daily Billing</h4>
              <p className="text-xs text-gray-400 mt-1">Review bill counts, cash payments, & UPI logs</p>
            </div>
            <PlusCircle className="w-6 h-6 shrink-0 text-brand-primary group-hover:scale-110 transition-transform" />
          </button>
          <button 
            onClick={() => navigate('/attendance')}
            className="p-4 bg-gradient-to-tr from-emerald-500/10 to-teal-500/5 hover:from-emerald-500/20 hover:to-teal-500/10 border border-emerald-500/20 hover:border-emerald-500/40 rounded-2xl flex items-center justify-between gap-3 text-left transition-all duration-300 group"
          >
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-white">Record Attendance</h4>
              <p className="text-xs text-gray-400 mt-1">Submit bulk checklist grids for employee status</p>
            </div>
            <PlusCircle className="w-6 h-6 shrink-0 text-brand-success group-hover:scale-110 transition-transform" />
          </button>
          <button 
            onClick={() => navigate('/salary')}
            className="p-4 bg-gradient-to-tr from-amber-500/10 to-yellow-500/5 hover:from-amber-500/20 hover:to-yellow-500/10 border border-amber-500/20 hover:border-amber-500/40 rounded-2xl flex items-center justify-between gap-3 text-left transition-all duration-300 group"
          >
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-white">Process Salaries</h4>
              <p className="text-xs text-gray-400 mt-1">Calculate gross payouts & deduct outstanding loans</p>
            </div>
            <PlusCircle className="w-6 h-6 shrink-0 text-brand-warning group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </div>
    );
  }

  // 2. MANAGER VIEW LAYOUT
  if (role === 'MANAGER') {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Row 1: Manager Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Daily Revenue" 
            value={`₹${billingTotal.toLocaleString()}`}
            icon={TrendingUp} 
            color="emerald"
            description={`Recorded ${billsCount} bill entries today`}
            onClick={() => navigate('/billing')}
          />
          <StatCard 
            title="Daily Expense" 
            value={`₹${dailyExpenseTotal.toLocaleString()}`}
            icon={TrendingDown} 
            color="rose"
            description={`${dailyExpenseCount} expense entr${dailyExpenseCount === 1 ? 'y' : 'ies'} today`}
            onClick={() => navigate('/expenses')}
          />
          <StatCard 
            title="Customer Credit Due" 
            value={`₹${totalCustomerCredit.toLocaleString()}`}
            icon={UserRound} 
            color="amber"
            description={`${dueCustomersCount} customer${dueCustomersCount === 1 ? '' : 's'} need to pay`}
            onClick={() => navigate('/customers')}
          />
          <StatCard 
            title="Total Amount to Pay" 
            value={`₹${vendorAndPurchasePayable.toLocaleString()}`}
            icon={Wallet} 
            color="rose"
            description={`${pendingVendorCount} unsettled vendor / credit bill${pendingVendorCount === 1 ? '' : 's'}`}
            onClick={() => navigate('/vendors')}
          />
        </div>

        {/* Row 2: Manager Shortcuts & Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Shortcuts */}
          <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold font-heading text-white border-b border-dark-border pb-2">Operational Tasks</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button 
                onClick={() => navigate('/billing')}
                className="p-4 bg-white/3 border border-dark-border hover:bg-white/5 rounded-2xl text-left transition-colors flex justify-between items-center group"
              >
                <div>
                  <h4 className="text-xs font-bold text-white">Daily Billing Input</h4>
                  <p className="text-[10px] text-gray-400 mt-1">Submit GPay & Cash sales split</p>
                </div>
                <ArrowRight className="w-4 h-4 text-brand-primary group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                onClick={() => navigate('/purchases')}
                className="p-4 bg-white/3 border border-dark-border hover:bg-white/5 rounded-2xl text-left transition-colors flex justify-between items-center group"
              >
                <div>
                  <h4 className="text-xs font-bold text-white">Log Purchase Transaction</h4>
                  <p className="text-[10px] text-gray-400 mt-1">Record store supplies & goods bought</p>
                </div>
                <ArrowRight className="w-4 h-4 text-brand-primary group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                onClick={() => navigate('/attendance')}
                className="p-4 bg-white/3 border border-dark-border hover:bg-white/5 rounded-2xl text-left transition-colors flex justify-between items-center group"
              >
                <div>
                  <h4 className="text-xs font-bold text-white">Mark Staff Attendance</h4>
                  <p className="text-[10px] text-gray-400 mt-1">Bulk grid checking for shifts</p>
                </div>
                <ArrowRight className="w-4 h-4 text-brand-primary group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                onClick={openQuickExpenseModal}
                className="p-4 bg-white/3 border border-dark-border hover:bg-white/5 rounded-2xl text-left transition-colors flex justify-between items-center group"
              >
                <div>
                  <h4 className="text-xs font-bold text-white">Log Quick Expense</h4>
                  <p className="text-[10px] text-gray-400 mt-1">Record office, maintenance, refreshments</p>
                </div>
                <PlusCircle className="w-4 h-4 text-brand-danger group-hover:scale-110 transition-transform" />
              </button>
            </div>
          </div>

          {/* Sticky Notes */}
          <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4 border-b border-dark-border pb-2">
              <Pin className="w-4 h-4 text-brand-primary" />
              <h3 className="text-sm font-bold font-heading text-white">Pinned Notes</h3>
            </div>
            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {pinnedNotes.length > 0 ? (
                pinnedNotes.map(note => (
                  <div key={note.id} className="p-3 bg-white/3 border border-white/5 rounded-xl text-xs">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-white truncate">{note.title}</span>
                      <span className="text-[8px] font-bold bg-brand-primary/10 text-brand-primary px-1.5 py-0.5 rounded-full shrink-0">{note.assigned_to}</span>
                    </div>
                    <p className="text-gray-400 text-[11px] leading-relaxed">{note.body}</p>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-8 text-xs">No pinned notes.</div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Expense Form Modal */}
        {showQuickExpense && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowQuickExpense(false)}></div>
            <form onSubmit={handleManagerExpenseSubmit} className="relative w-full max-w-sm bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-4 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4 z-10 animate-fade-in">
              <h3 className="text-sm font-bold font-heading text-white border-b border-dark-border pb-2">Quick Log Expense</h3>
              
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Category</label>
                <select 
                  required
                  value={expCategory} 
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2 text-white"
                >
                  <option value="" disabled>
                    {quickCategoryOptions.length === 0 ? 'No quick categories configured' : 'Select category...'}
                  </option>
                  {quickCategoryOptions.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Amount (₹)</label>
                <input 
                  type="number" 
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="250"
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Paid To</label>
                <input 
                  type="text" 
                  required
                  value={expPaidTo}
                  onChange={(e) => setExpPaidTo(e.target.value)}
                  placeholder="Snack vendor"
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Notes (Optional)</label>
                <textarea 
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="Tea & samosas for office visit"
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2 h-16 resize-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowQuickExpense(false)}
                  className="px-3 py-1.5 border border-dark-border text-xs text-gray-400 hover:text-white rounded-lg"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={!isQuickExpenseValid}
                  className="px-4 py-1.5 bg-brand-primary hover:bg-violet-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-xs text-white font-bold rounded-lg"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 3. STAFF VIEW LAYOUT
  if (role === 'STAFF') {
    return (
      <div className="space-y-6 max-w-xl mx-auto animate-fade-in mt-2 sm:mt-6">
        {/* Today's Sales Status summary */}
        <div className="bg-glass border border-dark-border rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Today's Sales Count</span>
            <h2 className="text-xl font-bold font-heading text-white mt-1">
              {hasTodayBilling ? `₹${billingTotal.toLocaleString()}` : 'Not logged yet'}
            </h2>
            {hasTodayBilling && <p className="text-[10px] text-gray-400 mt-1">{billsCount} bills registered total</p>}
          </div>

          <div className="p-3 bg-brand-primary/10 rounded-2xl text-brand-primary">
            <ReceiptIndianRupee className="w-8 h-8" />
          </div>
        </div>

        {/* Input billing form */}
        <div className="bg-glass border border-dark-border rounded-3xl p-4 sm:p-6 shadow-2xl">
          <h3 className="text-sm font-bold font-heading text-white border-b border-dark-border pb-3 mb-5">
            {todayBilling ? 'Update Today\'s Billing Summary' : 'Log Today\'s Sales Summary'}
          </h3>

          <form onSubmit={handleCashierSubmit} className="space-y-4">
            {/* 1. Date & No. of Bills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date</label>
                <input 
                  type="text" 
                  disabled
                  value={todayStr}
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 opacity-55 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">No. of Bills *</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  step="1"
                  value={totalBills}
                  onChange={(e) => setTotalBills(e.target.value)}
                  placeholder={todayBilling ? String(todayBilling.total_bills) : "25"}
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
                />
              </div>
            </div>

            {/* 2. Total Sale Amount & GPay Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Total Sale Amount (₹) *</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  step="0.01"
                  value={grandTotal}
                  onChange={(e) => setGrandTotal(e.target.value)}
                  placeholder={todayBilling ? String(todayBilling.grand_total) : "10000"}
                  className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${staffCashNegative ? 'border border-rose-500/60' : ''}`}
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">GPay / UPI Amount (₹) *</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  step="0.01"
                  value={gpayAmount}
                  onChange={(e) => setGpayAmount(e.target.value)}
                  placeholder={todayBilling ? String(todayBilling.gpay_amount) : "4500"}
                  className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${staffCashNegative ? 'border border-rose-500/60' : ''}`}
                />
              </div>
            </div>

            {/* 3. Opening Balance & After 12 AM Cash Sale */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Opening Balance (₹) *</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  step="0.01"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  placeholder={todayBilling ? String(todayBilling.opening_balance) : "2000"}
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">After 12 AM Cash Sale (₹) *</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  step="0.01"
                  value={after12amCash}
                  onChange={(e) => setAfter12amCash(e.target.value)}
                  placeholder={todayBilling ? String(todayBilling.after_12am_cash_sale) : "0"}
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
                />
              </div>
            </div>

            {/* 4. Auto-Generated Read-Only Amounts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-slate-900/60 border border-white/10 text-xs">
              <div>
                <span className="block text-[9px] uppercase font-bold text-emerald-300">Cash Amount (Calculated)</span>
                <span className={`font-bold ${staffCashNegative ? 'text-rose-400' : 'text-emerald-400'}`}>
                  ₹{staffCalcCash.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[9px] uppercase font-bold text-amber-300">Credit Amount (RO)</span>
                <span className="font-bold text-amber-400">₹{staffLiveCredit.toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase font-bold text-emerald-300">Due Collection (RO)</span>
                <span className="font-bold text-emerald-400">₹{staffLiveDue.toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase font-bold text-rose-300">Expenses (RO)</span>
                <span className="font-bold text-rose-400">₹{staffLiveExpenses.toLocaleString()}</span>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-dark-border flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-gray-300">Expected Closing Cash</span>
                <span className="font-bold text-brand-primary text-sm">₹{staffClosingCash.toLocaleString()}</span>
              </div>
            </div>

            {staffCashNegative && (
              <p className="text-[11px] text-rose-400">
                Total Sale Amount cannot be less than GPay Amount + Credit Amount.
              </p>
            )}

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Note (Optional)</label>
              <textarea 
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder={todayBilling ? todayBilling.note || "Add custom details..." : "Add details about today's trade..."}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-20 resize-none"
              />
            </div>

            <button 
              type="submit"
              disabled={!isCashierFormValid}
              className="w-full py-2.5 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
            >
              {todayBilling ? 'Update Entries' : 'Submit Today\'s Total'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 4. DEFAULT (RESTRICTED GUEST) VIEW LAYOUT
  if (role === 'DEFAULT') {
    return (
      <div className="space-y-6 max-w-xl mx-auto animate-fade-in mt-6 sm:mt-12 text-center p-5 sm:p-8 bg-glass rounded-3xl border border-white/10 shadow-2xl">
        <img 
          src={logoPath} 
          alt={`${appName} Logo`} 
          className="w-16 h-16 rounded-2xl object-cover shadow-lg shadow-green-500/20 border border-white/10 mx-auto mb-4" 
        />
        <h2 className="text-xl font-bold font-heading text-white font-sans">{appSuiteTitle}</h2>
        <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
          Welcome to the {appName} dashboard. In this default mode, all financial records and employee data sheets are restricted.
        </p>

        <div className="p-4 bg-brand-primary/10 border border-brand-primary/20 rounded-2xl text-xs text-brand-primary max-w-sm mx-auto font-bold font-heading">
          Please sign out and log in with an authorized Owner, Manager, or Staff account to view data.
        </div>
      </div>
    );
  }

  return null;
};
export default Dashboard;
