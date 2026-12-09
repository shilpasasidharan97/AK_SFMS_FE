import { useState, useEffect } from 'react';
import { useFinanceStore } from '../store/financeStore';
import { StatCard } from '../components/StatCard';
import { getTodayLocalStr, getCurrentMonthLocalStr } from '../utils/dateUtils';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, PieChart, Pie, Cell } from 'recharts';
import { Calendar, BarChart3, TrendingUp, Wallet, FileText, FileSpreadsheet } from 'lucide-react';

const COLORS = ['#8b5cf6', '#10b981', '#f43f5e', '#f59e0b', '#3b82f6', '#ec4899', '#64748b'];

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const Reports = () => {
  const { reportData, fetchReportSummary, exportReportCsv, setToast } = useFinanceStore();

  const todayStr = getTodayLocalStr();
  const currentMonthStr = getCurrentMonthLocalStr();

  const [activeTab, setActiveTab] = useState('daily'); // daily, weekly, monthly
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const requestKey = `${activeTab}|${selectedDate}|${selectedMonth}`;
  const [loadedKey, setLoadedKey] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchReportSummary({
      mode: activeTab,
      date: selectedDate,
      month: selectedMonth,
    }).finally(() => {
      if (!cancelled) setLoadedKey(requestKey);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedDate, selectedMonth, requestKey, fetchReportSummary]);

  const loading = loadedKey !== requestKey;
  const activeData = reportData?.mode === activeTab ? reportData : null;

  const handleCsvExport = () => {
    exportReportCsv({
      mode: activeTab,
      date: selectedDate,
      month: selectedMonth,
    });
  };

  const handlePdfPrintExport = () => {
    if (!activeData || !activeData.has_data) {
      setToast({ type: 'warning', message: 'No report data available to print.' });
      return;
    }

    const appConfig = window.APP_CONFIG || {};
    const suiteTitle = appConfig.APP_SUITE_TITLE || 'Shop Financial Management Suite';

    let subtitle;
    let summaryRows;
    let categoryRows;

    if (activeTab === 'daily') {
      subtitle = `Daily Financial Summary — ${activeData.date}`;
      summaryRows = [
        ['Total Bills Logged', String(activeData.bills || 0)],
        ['Total Sales Revenue', `₹${Number(activeData.grand_total || 0).toLocaleString()}`],
        ['Cash Drawer Sales', `₹${Number(activeData.cash_total || 0).toLocaleString()}`],
        ['GPay / UPI Sales', `₹${Number(activeData.gpay_total || 0).toLocaleString()}`],
        ['Customer Credit Sales', `₹${Number(activeData.credit_amount || 0).toLocaleString()}`],
        ['Supplier & Direct Purchases', `₹${Number(activeData.purchases_total || 0).toLocaleString()}`],
        ['Operational & Salary Expenses', `₹${Number(activeData.total_expenses || 0).toLocaleString()}`],
        ['Net Cash Flow', `₹${Number(activeData.net_change || 0).toLocaleString()}`],
      ];
      categoryRows = (activeData.category_list || []).map(c => [c.name, `₹${Number(c.total || 0).toLocaleString()}`]);
    } else if (activeTab === 'weekly') {
      subtitle = `7-Day Weekly Summary (${activeData.start_date || ''} to ${activeData.end_date || ''})`;
      summaryRows = [
        ['Total Revenue', `₹${Number(activeData.total_revenue || 0).toLocaleString()}`],
        ['Total Purchases Outflow', `₹${Number(activeData.total_purchases || 0).toLocaleString()}`],
        ['Total Operational & Salary Expenses', `₹${Number(activeData.total_expenses || 0).toLocaleString()}`],
        ['Net Balance Change', `₹${Number(activeData.net_change || 0).toLocaleString()}`],
      ];
      categoryRows = (activeData.pie_data || []).map(c => [c.name, `₹${Number(c.value || 0).toLocaleString()}`]);
    } else {
      subtitle = `Monthly P&L Report — ${activeData.month || selectedMonth}`;
      summaryRows = [
        ['Monthly Revenue', `₹${Number(activeData.revenue || 0).toLocaleString()}`],
        ['Purchases Outflow', `₹${Number(activeData.purchases_amt || 0).toLocaleString()}`],
        ['Operational & Salary Expenses', `₹${Number(activeData.expenses_amt || 0).toLocaleString()}`],
        ['Monthly Net Profit', `₹${Number(activeData.net_profit || 0).toLocaleString()}`],
      ];
      categoryRows = (activeData.pie_data || []).map(c => [c.name, `₹${Number(c.value || 0).toLocaleString()}`]);
    }

    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (!printWin) {
      setToast({ type: 'error', message: 'Please allow pop-ups to print or save as PDF.' });
      return;
    }

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(subtitle)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #111827; padding: 32px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { color: #4b5563; font-size: 13px; margin-bottom: 24px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #374151; margin-top: 24px; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
    td:last-child, th:last-child { text-align: right; font-weight: 600; }
    .footer { margin-top: 32px; font-size: 11px; color: #6b7280; }
  </style>
</head>
<body>
  <h1>${escapeHtml(suiteTitle)}</h1>
  <div class="sub">${escapeHtml(subtitle)}</div>
  <h2>Financial Summary</h2>
  <table>
    <thead><tr><th>Metric</th><th>Value</th></tr></thead>
    <tbody>
      ${summaryRows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}
    </tbody>
  </table>
  ${categoryRows.length > 0 ? `
  <h2>Expenses by Category</h2>
  <table>
    <thead><tr><th>Category</th><th>Amount</th></tr></thead>
    <tbody>
      ${categoryRows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}
    </tbody>
  </table>` : ''}
  <div class="footer">Generated on ${escapeHtml(new Date().toLocaleString())}</div>
  <script>window.onload = function() { window.focus(); window.print(); };</script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Financial Reports & Analytics</h1>
          <p className="text-xs text-gray-400 mt-1">Server-aggregated income, outflows, P&L statements, and category breakdowns.</p>
        </div>

        {/* Tab Controls */}
        <div className="grid grid-cols-3 sm:flex w-full sm:w-auto bg-glass border border-dark-border p-1 rounded-2xl gap-1">
          <button
            onClick={() => setActiveTab('daily')}
            className={`px-2 sm:px-4 py-2 rounded-xl text-xs font-semibold font-heading whitespace-nowrap transition-colors ${
              activeTab === 'daily' ? 'bg-brand-primary text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Daily Summary
          </button>
          <button
            onClick={() => setActiveTab('weekly')}
            className={`px-2 sm:px-4 py-2 rounded-xl text-xs font-semibold font-heading whitespace-nowrap transition-colors ${
              activeTab === 'weekly' ? 'bg-brand-primary text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Weekly Charts
          </button>
          <button
            onClick={() => setActiveTab('monthly')}
            className={`px-2 sm:px-4 py-2 rounded-xl text-xs font-semibold font-heading whitespace-nowrap transition-colors ${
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
            <div className="flex flex-wrap items-center gap-2.5">
              <Calendar className="w-5 h-5 text-brand-primary" />
              <span className="text-xs text-gray-300 font-semibold">Select Report Date:</span>
              <input
                type="date"
                max={todayStr}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            {activeData?.has_data ? (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handlePdfPrintExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileText className="w-4 h-4 text-brand-danger" />
                  <span>Print / PDF</span>
                </button>
                <button
                  onClick={handleCsvExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-brand-success" />
                  <span>CSV / Excel</span>
                </button>
              </div>
            ) : !loading && (
              <span className="text-xs text-rose-400">No transactions recorded on this date.</span>
            )}
          </div>

          {activeData?.has_data && (
            <div className="space-y-6">
              {/* Daily metrics widgets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Daily Sales Revenue"
                  value={`₹${Number(activeData.grand_total || 0).toLocaleString()}`}
                  icon={TrendingUp}
                  color="emerald"
                  description={`${activeData.bills || 0} sales logged`}
                />
                <StatCard
                  title="Supplier Purchases"
                  value={`₹${Number(activeData.purchases_total || 0).toLocaleString()}`}
                  icon={Wallet}
                  color="amber"
                  description="Goods and inventory"
                />
                <StatCard
                  title="Operational Expenses"
                  value={`₹${Number(activeData.total_expenses || 0).toLocaleString()}`}
                  icon={Wallet}
                  color="rose"
                  description="Rent, snacks, salaries"
                />
                <StatCard
                  title="Net Flow"
                  value={`${Number(activeData.net_change || 0) >= 0 ? '+' : ''}₹${Number(activeData.net_change || 0).toLocaleString()}`}
                  icon={BarChart3}
                  color={Number(activeData.net_change || 0) >= 0 ? 'emerald' : 'rose'}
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
                      <span className="text-gray-400">Cash Drawer Sales</span>
                      <span className="text-white font-bold">₹{Number(activeData.cash_total || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">GPay / UPI Receipts</span>
                      <span className="text-white font-bold">₹{Number(activeData.gpay_total || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Customer Credit Sales</span>
                      <span className="text-amber-400 font-bold">₹{Number(activeData.credit_amount || 0).toLocaleString()}</span>
                    </div>
                    <div className="border-t border-white/5 pt-2 flex items-center justify-between font-bold text-white">
                      <span>Consolidated Total Sales</span>
                      <span className="text-brand-success">₹{Number(activeData.grand_total || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Expense categories split */}
                <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-dark-border pb-2">Expenses by Category</h3>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {(activeData.category_list || []).length > 0 ? (
                      activeData.category_list.map(cat => (
                        <div key={cat.name} className="flex items-center justify-between text-xs py-1">
                          <span className="text-gray-400">{cat.name}</span>
                          <span className="text-white font-bold">₹{Number(cat.total || 0).toLocaleString()}</span>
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
      {activeTab === 'weekly' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 bg-glass border border-dark-border p-4 rounded-2xl justify-between flex-wrap">
            <div className="flex flex-wrap items-center gap-2.5">
              <Calendar className="w-5 h-5 text-brand-primary" />
              <span className="text-xs text-gray-300 font-semibold">7-Day Window Ending:</span>
              <input
                type="date"
                max={todayStr}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            {activeData?.has_data && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handlePdfPrintExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileText className="w-4 h-4 text-brand-danger" />
                  <span>Print / PDF</span>
                </button>
                <button
                  onClick={handleCsvExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-brand-success" />
                  <span>CSV / Excel</span>
                </button>
              </div>
            )}
          </div>

          {activeData?.has_data ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 7-Day Performance Graph */}
              <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-4 sm:p-5 shadow-xl min-w-0">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">7-Day Sales vs Expenses Trend</h3>
                <div className="h-56 sm:h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeData.chart_data || []} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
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
                      <span className="text-brand-success font-bold">₹{Number(activeData.total_revenue || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Total Purchases Outflow</span>
                      <span className="text-white font-semibold">₹{Number(activeData.total_purchases || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Total Operational Expenses</span>
                      <span className="text-white font-semibold">₹{Number(activeData.total_expenses || 0).toLocaleString()}</span>
                    </div>
                    <div className="border-t border-white/5 pt-2 flex items-center justify-between font-bold text-white">
                      <span>Net Balance Change</span>
                      <span className={Number(activeData.net_change || 0) >= 0 ? 'text-brand-success' : 'text-brand-danger'}>
                        ₹{Number(activeData.net_change || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Peak Highlights */}
                <div className="bg-white/2 border border-white/5 rounded-xl p-3 text-[11px] space-y-1.5 mt-4">
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="text-gray-400">Peak Sales Date:</span>
                    <span className="text-brand-success font-bold">
                      {activeData.peak_revenue?.date || '—'} (₹{Number(activeData.peak_revenue?.amount || 0).toLocaleString()})
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="text-gray-400">Peak Outflow Date:</span>
                    <span className="text-brand-danger font-bold">
                      {activeData.peak_expense?.date || '—'} (₹{Number(activeData.peak_expense?.amount || 0).toLocaleString()})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : !loading && (
            <div className="text-center py-16 bg-glass border border-dark-border rounded-2xl text-gray-500 text-xs">
              No ledger records found for the 7-day window ending {selectedDate}.
            </div>
          )}
        </div>
      )}

      {/* ====================================================
          3. MONTHLY ANALYSIS TAB
          ==================================================== */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 bg-glass border border-dark-border p-4 rounded-2xl justify-between flex-wrap">
            <div className="flex flex-wrap items-center gap-2.5">
              <Calendar className="w-5 h-5 text-brand-primary" />
              <span className="text-xs text-gray-300 font-semibold">Select Month:</span>
              <input
                type="month"
                max={currentMonthStr}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            {/* Export downloads options */}
            {activeData?.has_data && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handlePdfPrintExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileText className="w-4 h-4 text-brand-danger" />
                  <span>Print / PDF</span>
                </button>
                <button
                  onClick={handleCsvExport}
                  className="flex items-center gap-1.5 px-3.5 py-2 border border-dark-border bg-white/3 hover:bg-white/5 text-gray-300 hover:text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-brand-success" />
                  <span>CSV / Excel</span>
                </button>
              </div>
            )}
          </div>

          {activeData?.has_data ? (
            <div className="space-y-6">
              {/* Monthly stats cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Monthly Revenue"
                  value={`₹${Number(activeData.revenue || 0).toLocaleString()}`}
                  icon={TrendingUp}
                  color="emerald"
                  description="Cumulative sales ledger income"
                />
                <StatCard
                  title="Purchases Outflow"
                  value={`₹${Number(activeData.purchases_amt || 0).toLocaleString()}`}
                  icon={Wallet}
                  color="amber"
                  description="Supplier bulk + shop direct"
                />
                <StatCard
                  title="Operational Expenses"
                  value={`₹${Number(activeData.expenses_amt || 0).toLocaleString()}`}
                  icon={Wallet}
                  color="rose"
                  description="Fixed costs & salary payouts"
                />
                <StatCard
                  title="Monthly Net Profit"
                  value={`₹${Number(activeData.net_profit || 0).toLocaleString()}`}
                  icon={BarChart3}
                  color={Number(activeData.net_profit || 0) >= 0 ? 'emerald' : 'rose'}
                  description="Consolidated P&L total"
                />
              </div>

              {/* Chart trends and category pies split */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Week trend Line chart */}
                <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-4 sm:p-5 shadow-xl min-w-0">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Week over Week Performance Trend</h3>
                  <div className="h-56 sm:h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={activeData.week_sums || []} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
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

                  {(activeData.pie_data || []).length > 0 ? (
                    <>
                      <div className="h-44 relative flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={activeData.pie_data}
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={65}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {activeData.pie_data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Legend detail list */}
                      <div className="space-y-1.5 max-h-36 overflow-y-auto text-[10px] pr-1 pt-2">
                        {activeData.pie_data.map((item, index) => (
                          <div key={item.name} className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-gray-400">
                              <span className="w-2 h-2 rounded" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                              {item.name}
                            </span>
                            <span className="text-white font-bold">₹{Number(item.value || 0).toLocaleString()}</span>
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
          ) : !loading && (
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
