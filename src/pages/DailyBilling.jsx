import { useState, useEffect, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Plus,
  Trash2,
  Edit,
  AlertCircle,
  History,
  ReceiptIndianRupee,
  Wallet,
  CreditCard,
  Coins,
  Clock,
} from 'lucide-react';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const FIELD_LABELS = {
  opening_balance: 'Opening Balance',
  total_bills: 'No. of Bills',
  grand_total: 'Total Sale',
  gpay_amount: 'GPay / UPI',
  credit_amount: 'Credit Amount',
  cash_amount: 'Cash Sale',
  due_collection: 'Due Collection',
  expenses_total: 'Expenses',
  after_12am_cash_sale: 'After 12 AM Cash',
  note: 'Note',
};

const formatTimestamp = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export const DailyBilling = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const {
    billing,
    billingAuditLogs,
    fetchBillingAuditLogs,
    fetchBillingDaySummary,
    upsertBilling,
    deleteBilling,
  } = useFinanceStore();

  const todayStr = getTodayLocalStr();
  const isOwner = currentUser?.role === 'OWNER';

  const [activeTab, setActiveTab] = useState('records'); // records | audit
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Per-date audit modal
  const [auditModalDate, setAuditModalDate] = useState(null);
  const [auditModalLogs, setAuditModalLogs] = useState([]);
  const [loadingModalAudit, setLoadingModalAudit] = useState(false);

  // Editable Form states
  const [formDate, setFormDate] = useState(todayStr);
  const [openingBalance, setOpeningBalance] = useState('');
  const [totalBills, setTotalBills] = useState('');
  const [grandTotal, setGrandTotal] = useState('');
  const [gpayAmount, setGpayAmount] = useState('');
  const [after12amCash, setAfter12amCash] = useState('');
  const [note, setNote] = useState('');

  // Live read-only day summary fetched from API for formDate
  const [daySummary, setDaySummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    fetchBillingAuditLogs();
  }, [fetchBillingAuditLogs]);

  // Fetch live read-only Credit, Due Collection, and Expenses whenever modal is open or date changes
  useEffect(() => {
    if (!isOpen || !formDate) return;
    let active = true;
    const loadSummary = async () => {
      setLoadingSummary(true);
      const data = await fetchBillingDaySummary(formDate);
      if (active) {
        setDaySummary(data);
        setLoadingSummary(false);
      }
    };
    loadSummary();
    return () => {
      active = false;
    };
  }, [isOpen, formDate, fetchBillingDaySummary]);

  const existingForFormDate = useMemo(
    () => billing.find(b => b.date === formDate) || null,
    [billing, formDate]
  );

  // Aggregate KPI metrics across all records
  const kpis = useMemo(() => {
    return billing.reduce(
      (acc, row) => {
        acc.totalSales += Number(row.grand_total || 0);
        acc.totalCash += Number(row.cash_amount || 0) + Number(row.after_12am_cash_sale || 0);
        acc.totalGpay += Number(row.gpay_amount || 0);
        acc.totalCredit += Number(row.credit_amount || 0);
        return acc;
      },
      { totalSales: 0, totalCash: 0, totalGpay: 0, totalCredit: 0 }
    );
  }, [billing]);

  const populateFieldsFromRow = (row) => {
    setOpeningBalance(String(row.opening_balance ?? '0'));
    setTotalBills(String(row.total_bills ?? ''));
    setGrandTotal(String(row.grand_total ?? ''));
    setGpayAmount(String(row.gpay_amount ?? ''));
    setAfter12amCash(String(row.after_12am_cash_sale ?? '0'));
    setNote(row.note || '');
  };

  const handleOpenForm = (existing = null) => {
    const targetRow = existing || billing.find(b => b.date === todayStr) || null;
    if (targetRow) {
      setFormDate(targetRow.date);
      populateFieldsFromRow(targetRow);
    } else {
      setFormDate(todayStr);
      setOpeningBalance('');
      setTotalBills('');
      setGrandTotal('');
      setGpayAmount('');
      setAfter12amCash('');
      setNote('');
    }
    setIsOpen(true);
  };

  const handleFormDateChange = (newDate) => {
    setFormDate(newDate);
    const match = billing.find(b => b.date === newDate);
    if (match) {
      populateFieldsFromRow(match);
    }
  };

  const openDateAuditModal = async (dateStr) => {
    setAuditModalDate(dateStr);
    setLoadingModalAudit(true);
    const logs = await fetchBillingAuditLogs(dateStr);
    setAuditModalLogs(logs);
    setLoadingModalAudit(false);
  };

  // Live calculations in modal
  const liveCredit = Number(daySummary?.credit_amount ?? existingForFormDate?.credit_amount ?? 0);
  const liveDueTotal = Number(daySummary?.due_collection ?? existingForFormDate?.due_collection ?? 0);
  const liveDueCash = Number(daySummary?.due_collection_cash ?? existingForFormDate?.due_collection_cash ?? 0);
  const liveDueDigital = Number(daySummary?.due_collection_digital ?? existingForFormDate?.due_collection_digital ?? 0);
  const liveExpenses = Number(daySummary?.expenses_total ?? existingForFormDate?.expenses_total ?? 0);
  const expenseBreakdown = daySummary?.expense_breakdown || existingForFormDate?.expense_breakdown || null;

  const numOpening = Number(openingBalance || 0);
  const numTotalSale = Number(grandTotal || 0);
  const numGpay = Number(gpayAmount || 0);
  const numAfter12am = Number(after12amCash || 0);

  const calculatedCash = numTotalSale - numGpay - liveCredit;
  const isCashNegative = String(grandTotal).trim() !== '' && calculatedCash < 0;
  const expectedClosingCash = numOpening + Math.max(0, calculatedCash) + liveDueCash + numAfter12am - liveExpenses;

  const isDateBlockedForRole = Boolean(!isOwner && formDate !== todayStr);
  const isFormValid = Boolean(
    formDate &&
    formDate <= todayStr &&
    !isDateBlockedForRole &&
    String(openingBalance).trim() !== '' &&
    numOpening >= 0 &&
    String(totalBills).trim() !== '' &&
    Number(totalBills) >= 0 &&
    Number.isInteger(Number(totalBills)) &&
    String(grandTotal).trim() !== '' &&
    numTotalSale >= 0 &&
    String(gpayAmount).trim() !== '' &&
    numGpay >= 0 &&
    String(after12amCash).trim() !== '' &&
    numAfter12am >= 0 &&
    !isCashNegative
  );

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid || isSaving) return;
    setIsSaving(true);

    const res = await upsertBilling(
      {
        date: formDate,
        opening_balance: numOpening.toFixed(2),
        total_bills: Number(totalBills),
        grand_total: numTotalSale.toFixed(2),
        gpay_amount: numGpay.toFixed(2),
        after_12am_cash_sale: numAfter12am.toFixed(2),
        note: note.trim(),
      },
      currentUser
    );
    setIsSaving(false);
    if (res) {
      setIsOpen(false);
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedDate && isOwner) {
      deleteBilling(selectedDate, currentUser);
    }
  };

  // All-records table columns
  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      sortable: true,
      render: (row) => <span className="font-semibold text-white whitespace-nowrap">{row.date}</span>,
    },
    {
      header: 'Opening',
      accessor: 'opening_balance',
      sortable: true,
      accessorFunc: (row) => Number(row.opening_balance || 0),
      render: (row) => <span className="text-gray-300 whitespace-nowrap">{formatCurrency(row.opening_balance)}</span>,
    },
    {
      header: 'Bills',
      accessor: 'total_bills',
      sortable: true,
    },
    {
      header: 'Total Sale',
      accessor: 'grand_total',
      sortable: true,
      accessorFunc: (row) => Number(row.grand_total || 0),
      render: (row) => <span className="font-bold text-white whitespace-nowrap">{formatCurrency(row.grand_total)}</span>,
    },
    {
      header: 'GPay',
      accessor: 'gpay_amount',
      sortable: true,
      accessorFunc: (row) => Number(row.gpay_amount || 0),
      render: (row) => <span className="text-blue-400 font-semibold whitespace-nowrap">{formatCurrency(row.gpay_amount)}</span>,
    },
    {
      header: 'Credit',
      accessor: 'credit_amount',
      sortable: true,
      accessorFunc: (row) => Number(row.credit_amount || 0),
      render: (row) => (
        <span className={`font-semibold whitespace-nowrap ${Number(row.credit_amount || 0) > 0 ? 'text-amber-400' : 'text-gray-500'}`}>
          {formatCurrency(row.credit_amount)}
        </span>
      ),
    },
    {
      header: 'Cash (Calc)',
      accessor: 'cash_amount',
      sortable: true,
      accessorFunc: (row) => Number(row.cash_amount || 0),
      render: (row) => <span className="text-emerald-400 font-bold whitespace-nowrap">{formatCurrency(row.cash_amount)}</span>,
    },
    {
      header: 'Due Coll.',
      accessor: 'due_collection',
      sortable: true,
      accessorFunc: (row) => Number(row.due_collection || 0),
      render: (row) => (
        <span className={`font-semibold whitespace-nowrap ${Number(row.due_collection || 0) > 0 ? 'text-emerald-300' : 'text-gray-500'}`}>
          {formatCurrency(row.due_collection)}
        </span>
      ),
    },
    {
      header: 'Expenses',
      accessor: 'expenses_total',
      sortable: true,
      accessorFunc: (row) => Number(row.expenses_total || 0),
      render: (row) => (
        <span className={`font-semibold whitespace-nowrap ${Number(row.expenses_total || 0) > 0 ? 'text-rose-400' : 'text-gray-500'}`}>
          {formatCurrency(row.expenses_total)}
        </span>
      ),
    },
    {
      header: 'After 12 AM',
      accessor: 'after_12am_cash_sale',
      sortable: true,
      accessorFunc: (row) => Number(row.after_12am_cash_sale || 0),
      render: (row) => (
        <span className={`whitespace-nowrap ${Number(row.after_12am_cash_sale || 0) > 0 ? 'text-purple-300 font-semibold' : 'text-gray-500'}`}>
          {formatCurrency(row.after_12am_cash_sale)}
        </span>
      ),
    },
    {
      header: 'Closing Cash',
      accessor: 'closing_cash',
      sortable: true,
      accessorFunc: (row) => Number(row.closing_cash || 0),
      render: (row) => <span className="text-brand-primary font-bold whitespace-nowrap">{formatCurrency(row.closing_cash)}</span>,
    },
    {
      header: 'Actions',
      sortable: false,
      render: (row) => {
        const canEdit = isOwner || row.date === todayStr;
        return (
          <div className="flex items-center gap-1.5">
            {canEdit ? (
              <button
                onClick={() => handleOpenForm(row)}
                className="p-1 hover:bg-brand-primary/15 hover:text-brand-primary text-gray-400 rounded transition-colors"
                title="Edit entry"
              >
                <Edit className="w-4 h-4" />
              </button>
            ) : (
              <span className="text-[10px] text-gray-500 font-sans italic">Locked</span>
            )}
            <button
              onClick={() => openDateAuditModal(row.date)}
              className="p-1 hover:bg-blue-500/15 hover:text-blue-400 text-gray-400 rounded transition-colors relative"
              title={`View Audit History (${row.audit_count || 0})`}
            >
              <History className="w-4 h-4" />
            </button>
            {isOwner && (
              <button
                onClick={() => {
                  setSelectedDate(row.date);
                  setIsDeleteOpen(true);
                }}
                className="p-1 hover:bg-brand-danger/15 hover:text-brand-danger text-gray-400 rounded transition-colors"
                title="Delete record"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const renderAuditList = (logs) => {
    if (!logs || logs.length === 0) {
      return (
        <div className="py-12 text-center text-xs text-gray-400">
          No audit history entries found yet.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {logs.map(log => {
          const actionStyle =
            log.action === 'CREATED'
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
              : log.action === 'UPDATED'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/25'
              : 'bg-rose-500/15 text-rose-400 border-rose-500/25';

          const changeEntries = Object.entries(log.changes || {});
          return (
            <div key={log.id} className="bg-white/3 border border-dark-border rounded-2xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${actionStyle}`}>
                    {log.action}
                  </span>
                  <span className="text-xs font-bold text-white">Billing Date: {log.billing_date}</span>
                  <span className="text-[11px] text-gray-400">
                    by <strong className="text-gray-200">{log.changed_by_name}</strong>
                    {log.changed_by_role ? ` (${log.changed_by_role})` : ''}
                  </span>
                </div>
                <span className="text-[10px] text-gray-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatTimestamp(log.timestamp)}
                </span>
              </div>

              {changeEntries.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-dark-border/60">
                  {changeEntries.map(([field, diff]) => (
                    <div key={field} className="bg-slate-900/60 border border-white/5 rounded-xl px-2.5 py-1.5 text-[11px]">
                      <span className="block text-[9px] uppercase font-bold text-gray-500">
                        {FIELD_LABELS[field] || field}
                      </span>
                      <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {diff.old !== null && diff.old !== undefined && (
                          <span className="text-rose-400/90 line-through">{String(diff.old || '—')}</span>
                        )}
                        {diff.old !== null && diff.new !== null && <span className="text-gray-500">→</span>}
                        {diff.new !== null && diff.new !== undefined && (
                          <span className="text-emerald-400 font-semibold">{String(diff.new || '—')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Daily Billing Ledger</h1>
          <p className="text-xs text-gray-400 mt-1">
            All daily counter closings with Total &amp; GPay entry, auto-calculated Cash, live Credit, Due Collection, Expenses, and full Audit History.
          </p>
        </div>
        <button
          onClick={() => handleOpenForm()}
          className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>{billing.some(b => b.date === todayStr) ? "Update Today's Billing" : 'New Daily Entry'}</span>
        </button>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Billed Sales</p>
            <p className="text-xl font-bold font-heading text-white mt-1">{formatCurrency(kpis.totalSales)}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">{billing.length} day{billing.length === 1 ? '' : 's'} logged</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
            <ReceiptIndianRupee className="w-5 h-5 text-brand-primary" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Cash + After 12 AM</p>
            <p className="text-xl font-bold font-heading text-emerald-400 mt-1">{formatCurrency(kpis.totalCash)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Coins className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total GPay / UPI</p>
            <p className="text-xl font-bold font-heading text-blue-400 mt-1">{formatCurrency(kpis.totalGpay)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-blue-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Customer Credit</p>
            <p className="text-xl font-bold font-heading text-amber-400 mt-1">{formatCurrency(kpis.totalCredit)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Role notice */}
      {!isOwner && (
        <div className="p-3 bg-brand-warning/10 border border-brand-warning/20 text-brand-warning text-xs rounded-xl flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            You can view all historical billing records and edit today&apos;s entry ({todayStr}). Editing or deleting past dates is restricted to the Shop Owner.
          </span>
        </div>
      )}

      {/* Tabs: All Records vs Audit History */}
      <div className="flex border-b border-dark-border gap-4 sm:gap-5 overflow-x-auto whitespace-nowrap">
        <button
          onClick={() => setActiveTab('records')}
          className={`shrink-0 pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 ${
            activeTab === 'records'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          All Billing Records ({billing.length})
        </button>
        <button
          onClick={() => {
            setActiveTab('audit');
            fetchBillingAuditLogs();
          }}
          className={`shrink-0 pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 flex items-center gap-1.5 ${
            activeTab === 'audit'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Audit History ({billingAuditLogs.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'records' ? (
        <DataTable
          columns={columns}
          data={billing}
          searchKey="date"
          searchPlaceholder="Filter by date (YYYY-MM-DD)..."
          exportFilename="daily-billing-history.csv"
          enableDateFilter={true}
          dateFilterAccessor="date"
        />
      ) : (
        <div className="bg-glass border border-dark-border rounded-2xl p-3 sm:p-5">
          {renderAuditList(billingAuditLogs)}
        </div>
      )}

      {/* Upsert Modal */}
      <EntryFormModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={existingForFormDate ? `Edit Daily Billing — ${formDate}` : `Record Daily Billing — ${formDate}`}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {/* 1. Date & No. of Bills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date *</label>
              <input
                type="date"
                required
                max={todayStr}
                disabled={!isOwner}
                value={formDate}
                onChange={(e) => handleFormDateChange(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white disabled:opacity-55 disabled:cursor-not-allowed"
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
                placeholder="e.g. 45"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
          </div>

          {/* 2. Total Sale Amount & GPay / UPI Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Total Sale Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={grandTotal}
                onChange={(e) => setGrandTotal(e.target.value)}
                placeholder="e.g. 15000"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${isCashNegative ? 'border border-rose-500/60' : ''}`}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                GPay / UPI Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={gpayAmount}
                onChange={(e) => setGpayAmount(e.target.value)}
                placeholder="e.g. 6000"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${isCashNegative ? 'border border-rose-500/60' : ''}`}
              />
            </div>
          </div>

          {/* 3. Opening Balance & After 12 AM Cash Sale */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Opening Balance (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="e.g. 2000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                After 12 AM Cash Sale (₹) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={after12amCash}
                onChange={(e) => setAfter12amCash(e.target.value)}
                placeholder="0"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
          </div>

          {/* 4. Auto-Generated Read-Only Amounts */}
          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                Auto-Generated Amounts ({formDate})
              </span>
              {loadingSummary && <span className="text-[10px] text-brand-primary">Syncing...</span>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className={`rounded-xl px-3 py-2 border ${isCashNegative ? 'bg-rose-500/10 border-rose-500/35' : 'bg-emerald-500/10 border-emerald-500/25'}`}>
                <span className="block text-[9px] uppercase font-bold text-emerald-300">Cash Amount (Calculated)</span>
                <span className={`font-bold text-sm ${isCashNegative ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {formatCurrency(calculatedCash)}
                </span>
                <span className="block text-[9px] text-gray-400">Total − GPay − Credit</span>
              </div>

              <div className="bg-white/3 rounded-xl px-3 py-2 border border-dark-border">
                <span className="block text-[9px] uppercase font-bold text-amber-300">Credit Amount (Read-Only)</span>
                <span className="font-bold text-amber-400 text-sm">{formatCurrency(liveCredit)}</span>
                <span className="block text-[9px] text-gray-500">Unpaid customer credit in total</span>
              </div>

              <div className="bg-white/3 rounded-xl px-3 py-2 border border-dark-border">
                <span className="block text-[9px] uppercase font-bold text-emerald-300">Due Collection (Read-Only)</span>
                <span className="font-bold text-emerald-400 text-sm">{formatCurrency(liveDueTotal)}</span>
                <span className="block text-[9px] text-gray-500">
                  Cash {formatCurrency(liveDueCash)} · GPay/Bank {formatCurrency(liveDueDigital)}
                </span>
              </div>

              <div className="bg-white/3 rounded-xl px-3 py-2 border border-dark-border">
                <span className="block text-[9px] uppercase font-bold text-rose-300">Expenses (Read-Only)</span>
                <span className="font-bold text-rose-400 text-sm">{formatCurrency(liveExpenses)}</span>
                <span className="block text-[9px] text-gray-500">Daily exp. + Cash salary + Marked purchases</span>
              </div>
            </div>

            {/* Expense & Purchase Breakdown */}
            {expenseBreakdown && (
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                {Number(expenseBreakdown.regular_expenses) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/5 text-gray-300">
                    Regular: {formatCurrency(expenseBreakdown.regular_expenses)}
                  </span>
                )}
                {Number(expenseBreakdown.salaries_expense) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300">
                    Salaries: {formatCurrency(expenseBreakdown.salaries_expense)}
                  </span>
                )}
                {Number(expenseBreakdown.vendor_payments_expense) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300">
                    Vendor Exp: {formatCurrency(expenseBreakdown.vendor_payments_expense)}
                  </span>
                )}
                {Number(expenseBreakdown.shop_purchases_expense) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300">
                    Purchase Exp: {formatCurrency(expenseBreakdown.shop_purchases_expense)}
                  </span>
                )}
                {Number(expenseBreakdown.paid_purchases_total) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-300">
                    Paid Purchases: {formatCurrency(expenseBreakdown.paid_purchases_total)}
                  </span>
                )}
                {Number(expenseBreakdown.credit_purchases_total) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300">
                    Credit Purchases: {formatCurrency(expenseBreakdown.credit_purchases_total)}
                  </span>
                )}
              </div>
            )}

            {/* Closing Cash Highlight */}
            <div className="pt-2 border-t border-dark-border flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-300">Expected Closing Cash in Drawer</span>
                <span className="block text-[9px] text-gray-500">
                  Opening + Cash Amount + Cash Due Coll. + After 12 AM − Expenses
                </span>
              </div>
              <span className="text-base font-bold font-heading text-brand-primary">
                {formatCurrency(expectedClosingCash)}
              </span>
            </div>
          </div>

          {isCashNegative && (
            <p className="text-[11px] text-rose-400">
              Total Sale Amount cannot be less than GPay ({formatCurrency(numGpay)}) + Credit Amount ({formatCurrency(liveCredit)}).
            </p>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">
              Notes / Handover Summary (Optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Shift handover remarks, late night cash note..."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || isSaving}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSaving ? 'Saving...' : existingForFormDate ? 'Update Billing' : 'Save Record'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Per-Date Audit History Modal */}
      <EntryFormModal
        isOpen={!!auditModalDate}
        onClose={() => setAuditModalDate(null)}
        title={auditModalDate ? `Audit History — ${auditModalDate}` : 'Audit History'}
        maxWidthClass="max-w-2xl"
      >
        <div className="max-h-[65vh] overflow-y-auto pr-1">
          {loadingModalAudit ? (
            <p className="text-xs text-gray-400 py-8 text-center">Loading audit history...</p>
          ) : (
            renderAuditList(auditModalLogs)
          )}
        </div>
      </EntryFormModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Billing Entry"
        message={`Are you sure you want to delete the billing entry for ${selectedDate}? This action will be recorded in the Audit History and will recalculate the Cash Flow Ledger.`}
      />
    </div>
  );
};
export default DailyBilling;
