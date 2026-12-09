import React, { useState, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { useStaffStore } from '../store/staffStore';
import { StatCard } from '../components/StatCard';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, PieChart, Pie, Cell } from 'recharts';
import { Calendar, BarChart3, TrendingUp, Download, CheckCircle2, DollarSign, Wallet, FileText, FileSpreadsheet } from 'lucide-react';

export const Reports = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { ledger, billing, purchases, expenses, categories, setToast } = useFinanceStore();
  const { staff, attendance } = useStaffStore();

  const [activeTab, setActiveTab] = useState('daily'); // daily, weekly, monthly
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const isOwner = currentUser?.role === 'OWNER';

  // ----------------------------------------------------
  // DAILY REPORT LOGIC
  // ----------------------------------------------------
  const dailyMetrics = useMemo(() => {
    const dayLedger = ledger.find(l => l.date === selectedDate);
    const dayBilling = billing.find(b => b.date === selectedDate);
    
    const bills = dayBilling ? Number(dayBilling.total_bills || 0) : 0;
    const cashTotal = dayBilling ? Number(dayBilling.cash_amount || 0) : 0;
    const gpayTotal = dayBilling ? Number(dayBilling.gpay_amount || 0) : 0;

    const dayPurchases = purchases.filter(p => p.date === selectedDate);
    const purchasesTotal = dayPurchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const dayExpenses = expenses.filter(e => e.date === selectedDate);
    const normalExpensesTotal = dayExpenses
      .filter(e => (e.category_name || e.category) !== 'Salaries')
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const salariesTotal = dayExpenses
      .filter(e => (e.category_name || e.category) === 'Salaries')
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const netChange = Number(dayBilling?.grand_total || 0) - purchasesTotal - normalExpensesTotal - salariesTotal;

    // Category breakdown
    const categoryMap = {};
    dayExpenses.forEach(e => {
      const catLabel = e.category_name || e.category;
      categoryMap[catLabel] = (categoryMap[catLabel] || 0) + Number(e.amount || 0);
    });

    const categoryList = Object.entries(categoryMap).map(([name, total]) => ({ name, total }));

    return {
      bills,
      cashTotal,
      gpayTotal,
      purchasesTotal,
      normalExpensesTotal,
      salariesTotal,
      netChange,
      categoryList,
      hasData: !!(dayBilling || purchasesTotal || normalExpensesTotal || salariesTotal)
    };
  }, [selectedDate, ledger, billing, purchases, expenses]);

  // ----------------------------------------------------
  // WEEKLY REPORT LOGIC (Last 7 days relative to selectedDate)
  // ----------------------------------------------------
  const weeklyMetrics = useMemo(() => {
    // Backend ledger is ordered descending (-date); take up to 7 days <= selectedDate in chronological order
    const eligible = ledger.filter(l => l.date <= selectedDate);
    const weekData = eligible.slice(0, 7).reverse();

    if (weekData.length === 0) return { hasData: false };

    let totalRevenue = 0;
    let totalPurchases = 0;
    let totalExpenses = 0;
    let totalSalaries = 0;

    let peakRevenue = { date: '', amount: 0 };
    let peakExpense = { date: '', amount: 0 };

    const chartData = weekData.map(d => {
      const rev = Number(d.billing_total || 0);
      const pur = Number(d.purchase_total || 0);
      const exp = Number(d.expense_total || 0);
      const sal = Number(d.salary_total || 0);

      totalRevenue += rev;
      totalPurchases += pur;
      totalExpenses += exp;
      totalSalaries += sal;

      const dayOutflow = pur + exp + sal;

      if (rev > peakRevenue.amount) {
        peakRevenue = { date: d.date, amount: rev };
      }
      if (dayOutflow > peakExpense.amount) {
        peakExpense = { date: d.date, amount: dayOutflow };
      }

      return {
        name: d.date.split('-').slice(1).join('/'), // MM/DD
        Revenue: rev,
        Expenses: dayOutflow
      };
    });

    // Expenses category distribution for this week
    const dateRange = weekData.map(d => d.date);
    const weekExpenses = expenses.filter(e => dateRange.includes(e.date));
    const catMap = {};
    weekExpenses.forEach(e => {
      const catLabel = e.category_name || e.category;
      catMap[catLabel] = (catMap[catLabel] || 0) + Number(e.amount || 0);
    });
    const pieData = Object.entries(catMap).map(([name, value]) => ({ name, value }));

    return {
      chartData,
      pieData,
      totalRevenue,
      totalPurchases,
      totalExpenses: totalExpenses + totalSalaries,
      netChange: totalRevenue - totalPurchases - totalExpenses - totalSalaries,
      peakRevenue,
      peakExpense,
      hasData: true
    };
  }, [selectedDate, ledger, expenses]);

  // ----------------------------------------------------
  // MONTHLY REPORT LOGIC (Based on selectedMonth YYYY-MM)
  // ----------------------------------------------------
  const monthlyMetrics = useMemo(() => {
    const monthData = ledger.filter(l => l.date.startsWith(selectedMonth));
    if (monthData.length === 0) return { hasData: false };

    let revenue = 0;
    let purchasesAmt = 0;
    let expensesAmt = 0;
    let salariesAmt = 0;

    // Group week trend lines (e.g. split into 4 weeks)
    const weekSums = [{ name: 'W1', Revenue: 0, Expenses: 0 }, { name: 'W2', Revenue: 0, Expenses: 0 }, { name: 'W3', Revenue: 0, Expenses: 0 }, { name: 'W4', Revenue: 0, Expenses: 0 }];
    
    monthData.forEach(d => {
      const rev = Number(d.billing_total || 0);
      const pur = Number(d.purchase_total || 0);
      const exp = Number(d.expense_total || 0);
      const sal = Number(d.salary_total || 0);

      revenue += rev;
      purchasesAmt += pur;
      expensesAmt += exp;
      salariesAmt += sal;

      const dayStr = d.date.split('-')[2];
      const day = Number(dayStr);
      let weekIdx = 0;
      if (day <= 7) weekIdx = 0;
      else if (day <= 14) weekIdx = 1;
      else if (day <= 21) weekIdx = 2;
      else weekIdx = 3;

      weekSums[weekIdx].Revenue += rev;
      weekSums[weekIdx].Expenses += pur + exp + sal;
    });

    const netProfit = revenue - purchasesAmt - expensesAmt - salariesAmt;

    // Expense category pie split
    const monthExpenses = expenses.filter(e => e.date.startsWith(selectedMonth));
    const catMap = {};
    monthExpenses.forEach(e => {
      const catLabel = e.category_name || e.category;
      catMap[catLabel] = (catMap[catLabel] || 0) + Number(e.amount || 0);
    });
    const pieData = Object.entries(catMap).map(([name, value]) => ({ name, value }));

    return {
      weekSums,
      pieData,
      revenue,
      purchasesAmt,
      expensesAmt: expensesAmt + salariesAmt,
      netProfit,
      hasData: true
    };
  }, [selectedMonth, ledger, expenses]);

  // Mock Export Download Engine
  const triggerExport = (type) => {
    setToast({ type: 'info', message: `Compiling layout reports...` });

    setTimeout(() => {
      const docHeader = `SHOP FINANCIAL MANAGEMENT SYSTEM\n===============================\nMonthly Financial Report Summary - ${selectedMonth}\n\n`;
      const docTotals = `Total Sales Revenue: ₹${monthlyMetrics.revenue?.toLocaleString()}\nTotal Supplier/Direct Purchases: ₹${monthlyMetrics.purchasesAmt?.toLocaleString()}\nTotal Operational Costs (Expenses+Salary): ₹${monthlyMetrics.expensesAmt?.toLocaleString()}\nNet Cash Profit: ₹${monthlyMetrics.netProfit?.toLocaleString()}\n\n`;
      const docSplit = `Category Wise Expenses Distribution:\n`;
      const docCategories = monthlyMetrics.pieData?.map(c => ` - ${c.name}: ₹${c.value.toLocaleString()}`).join('\n');
      
      const fileData = docHeader + docTotals + docSplit + docCategories;
      
      const blob = new Blob([fileData], { type: 'text/plain;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `sfms-report-${selectedMonth}.${type === 'PDF' ? 'txt' : 'csv'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setToast({ type: 'success', message: `${type} download compiled successfully!` });
    }, 1500);
  };

  const COLORS = ['#8b5cf6', '#10b981', '#f43f5e', '#f59e0b', '#3b82f6', '#ec4899', '#64748b'];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Financial Reports & Analytics</h1>
          <p className="text-xs text-gray-400 mt-1">Cross-reference income, outflows, P&L statements, and team stats directories.</p>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-glass border border-dark-border p-1 rounded-2xl gap-1">
          <button 
            onClick={() => setActiveTab('daily')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold font-heading transition-colors ${
              activeTab === 'daily' ? 'bg-brand-primary text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Daily Summary
          </button>
          <button 
            onClick={() => setActiveTab('weekly')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold font-heading transition-colors ${
              activeTab === 'weekly' ? 'bg-brand-primary text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Weekly Charts
          </button>
          <button 
            onClick={() => setActiveTab('monthly')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold font-heading transition-colors ${
              activeTab === 'monthly' ? 'bg-brand-primary text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Monthly P&L
          </button>
        </div>
      </div>

      {/* ====================================================
          1. DAILY SUMMARY TAB
          ==================================================== */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 bg-glass border border-dark-border p-4 rounded-2xl justify-between flex-wrap">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-brand-primary" />
              <span className="text-xs text-gray-300 font-semibold">Select Report Date:</span>
              <input 
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>
            {!dailyMetrics.hasData && <span className="text-xs text-rose-400">No transactions recorded on this date.</span>}
          </div>

          {dailyMetrics.hasData && (
            <div className="space-y-6">
              {/* Daily metrics widgets */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <StatCard 
                  title="Daily Sales Revenue" 
                  value={`₹${(dailyMetrics.cashTotal + dailyMetrics.gpayTotal).toLocaleString()}`}
                  icon={TrendingUp}
                  color="emerald"
                  description={`${dailyMetrics.bills} sales logged`}
                />
                <StatCard 
                  title="Supplier Purchases" 
                  value={`₹${dailyMetrics.purchasesTotal.toLocaleString()}`}
                  icon={Wallet}
                  color="amber"
                  description="Goods and inventory"
                />
                <StatCard 
                  title="Operational Expenses" 
                  value={`₹${(dailyMetrics.normalExpensesTotal + dailyMetrics.salariesTotal).toLocaleString()}`}
                  icon={Wallet}
                  color="rose"
                  description="Rent, snacks, salaries"
                />
                <StatCard 
                  title="Net Flow" 
                  value={`${dailyMetrics.netChange >= 0 ? '+' : ''}₹${dailyMetrics.netChange.toLocaleString()}`}
                  icon={BarChart3}
                  color={dailyMetrics.netChange >= 0 ? "emerald" : "rose"}
                  description="Consolidated cash net flow"
                />
              </div>

              {/* Breakdown detail list */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Sales splits */}
                <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-dark-border pb-2">Sales Mode Breakdown</h3>
                  <div className="space-y-3 pt-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Cash Drawer Receipts</span>
                      <span className="text-white font-bold">₹{dailyMetrics.cashTotal.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">GPay / UPI Receipts</span>
                      <span className="text-white font-bold">₹{dailyMetrics.gpayTotal.toLocaleString()}</span>
                    </div>
                    <div className="border-t border-white/5 pt-2 flex items-center justify-between font-bold text-white">
                      <span>Consolidated sales</span>
                      <span className="text-brand-success">₹{(dailyMetrics.cashTotal + dailyMetrics.gpayTotal).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Expense categories split */}
                <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-dark-border pb-2">Expenses by Category</h3>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {dailyMetrics.categoryList.length > 0 ? (
                      dailyMetrics.categoryList.map(cat => (
                        <div key={cat.name} className="flex items-center justify-between text-xs py-1">
                          <span className="text-gray-400">{cat.name}</span>
                          <span className="text-white font-bold">₹{cat.total.toLocaleString()}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-gray-500 py-8 text-xs">No categorised operational expenses paid on this day.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================
          2. WEEKLY ANALYSIS TAB
          ==================================================== */}
      {activeTab === 'weekly' && weeklyMetrics.hasData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 7-Day Performance Graph */}
            <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-5 shadow-xl">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">7-Day Sales vs Expenses Trend</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyMetrics.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" stroke="#6b7280" fontSize={10} tickLine={false} />
                    <YAxis stroke="#6b7280" fontSize={10} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }} />
                    <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Weekly Aggregated Cards */}
            <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-dark-border pb-2 mb-4">Weekly summary details</h3>
                <div className="space-y-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Total Sales Income</span>
                    <span className="text-brand-success font-bold">₹{weeklyMetrics.totalRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Total Purchases Outflow</span>
                    <span className="text-white font-semibold">₹{weeklyMetrics.totalPurchases.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Total Operational Expenses</span>
                    <span className="text-white font-semibold">₹{weeklyMetrics.totalExpenses.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-white/5 pt-2 flex items-center justify-between font-bold text-white">
                    <span>Net Balance Change</span>
                    <span className={weeklyMetrics.netChange >= 0 ? "text-brand-success" : "text-brand-danger"}>
                      ₹{weeklyMetrics.netChange.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Peak Highlights */}
              <div className="bg-white/2 border border-white/5 rounded-xl p-3 text-[11px] space-y-1.5 mt-4">
                <div className="flex justify-between">
                  <span className="text-gray-400">Peak Sales Date:</span>
                  <span className="text-brand-success font-bold">{weeklyMetrics.peakRevenue.date} (₹{weeklyMetrics.peakRevenue.amount.toLocaleString()})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Peak Outflow Date:</span>
                  <span className="text-brand-danger font-bold">{weeklyMetrics.peakExpense.date} (₹{weeklyMetrics.peakExpense.amount.toLocaleString()})</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================
          3. MONTHLY ANALYSIS TAB
          ==================================================== */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 bg-glass border border-dark-border p-4 rounded-2xl justify-between flex-wrap">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-brand-primary" />
              <span className="text-xs text-gray-300 font-semibold">Select Month:</span>
              <input 
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>
            
            {/* Export downloads options */}
            {monthlyMetrics.hasData && (
              <div className="flex gap-2">
                <button 
                  onClick={() => triggerExport('PDF')}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileText className="w-4 h-4 text-brand-danger" />
                  <span>PDF Export</span>
                </button>
                <button 
                  onClick={() => triggerExport('EXCEL')}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-brand-success" />
                  <span>Excel Export</span>
                </button>
              </div>
            )}
          </div>

          {monthlyMetrics.hasData ? (
            <div className="space-y-6">
              {/* Monthly stats cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <StatCard 
                  title="Monthly Revenue" 
                  value={`₹${monthlyMetrics.revenue.toLocaleString()}`}
                  icon={TrendingUp}
                  color="emerald"
                  description="Cumulative sales ledger income"
                />
                <StatCard 
                  title="Purchases Outflow" 
                  value={`₹${monthlyMetrics.purchasesAmt.toLocaleString()}`}
                  icon={Wallet}
                  color="amber"
                  description="Supplier bulk + shop direct"
                />
                <StatCard 
                  title="Operational Expenses" 
                  value={`₹${monthlyMetrics.expensesAmt.toLocaleString()}`}
                  icon={Wallet}
                  color="rose"
                  description="Fixed costs & salary payouts"
                />
                <StatCard 
                  title="Monthly Net Profit" 
                  value={`₹${monthlyMetrics.netProfit.toLocaleString()}`}
                  icon={BarChart3}
                  color={monthlyMetrics.netProfit >= 0 ? "emerald" : "rose"}
                  description="Consolidated P&L total"
                />
              </div>

              {/* Chart trends and category pies split */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Week trend Line chart */}
                <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-5 shadow-xl">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Week over Week Performance Trend</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlyMetrics.weekSums} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="name" stroke="#6b7280" fontSize={10} tickLine={false} />
                        <YAxis stroke="#6b7280" fontSize={10} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }} />
                        <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '10px' }} />
                        <Line type="monotone" dataKey="Revenue" stroke="#10b981" strokeWidth={2.5} activeDot={{ r: 6 }} />
                        <Line type="monotone" dataKey="Expenses" stroke="#f43f5e" strokeWidth={2.5} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Pie Chart categories split */}
                <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl flex flex-col justify-between">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-dark-border pb-2 mb-2">Category Wise Distribution</h3>
                  
                  {monthlyMetrics.pieData.length > 0 ? (
                    <>
                      <div className="h-44 relative flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={monthlyMetrics.pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={65}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {monthlyMetrics.pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Legend detail list */}
                      <div className="space-y-1.5 max-h-36 overflow-y-auto text-[10px] pr-1 pt-2">
                        {monthlyMetrics.pieData.map((item, index) => (
                          <div key={item.name} className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-gray-400">
                              <span className="w-2 h-2 rounded" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                              {item.name}
                            </span>
                            <span className="text-white font-bold">₹{item.value.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-center text-gray-500 py-12 text-xs">No categorised operational expenses paid this month.</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 bg-glass border border-dark-border rounded-2xl text-gray-500 text-xs">
              No financial records located for the selected month ({selectedMonth}). Make sure daily billing or expenses are logged.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default Reports;
