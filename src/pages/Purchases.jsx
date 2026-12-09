import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { usePartiesStore } from '../store/partiesStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { getMinTextError, isValidMinText, getAmountError } from '../utils/validators';
import { getTodayLocalStr } from '../utils/dateUtils';
import { Plus, Trash2, ExternalLink, ShoppingBag, CheckCircle2, Wallet, AlertCircle } from 'lucide-react';

const PAID_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'GPAY', label: 'GPay' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout' },
];

const SHOP_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'GPAY', label: 'GPay' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout' },
  { value: 'CREDIT', label: 'Credit' },
];

const MODE_LABELS = {
  CASH: 'Cash',
  GPAY: 'GPay',
  BANK_TRANSFER: 'Bank Payout',
  CREDIT: 'Credit',
};

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const Purchases = () => {
  const navigate = useNavigate();
  const currentUser = useAuthStore(state => state.currentUser);
  const { purchases, addPurchase, deletePurchase } = useFinanceStore();
  const { vendors } = usePartiesStore();

  const todayStr = getTodayLocalStr();

  const [isOpen, setIsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [activeTab, setActiveTab] = useState('transactions'); // transactions, summaries

  // Form states
  const [purchaseType, setPurchaseType] = useState('Supplier'); // Supplier / Shop
  const [date, setDate] = useState(todayStr);
  const [vendorId, setVendorId] = useState('');
  const [purchasedFrom, setPurchasedFrom] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentOption, setPaymentOption] = useState(''); // FULL | PARTIAL | CREDIT (for Supplier)
  const [partialPaidAmount, setPartialPaidAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState(''); // CASH | GPAY | BANK_TRANSFER | CREDIT
  const [addToExpense, setAddToExpense] = useState(''); // 'YES' | 'NO' | ''
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isOwner = currentUser?.role === 'OWNER';

  const activeVendors = useMemo(
    () => vendors.filter(v => v.is_active).sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    [vendors]
  );

  // Overall Purchases KPI summary (reflecting live vendor settlements + ad-hoc credit purchases)
  const purchaseMetrics = useMemo(() => {
    const totalPurchased = purchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const vendorRemaining = vendors.reduce((sum, v) => sum + Number(v.remaining_balance || 0), 0);
    const adhocCreditRemaining = purchases
      .filter(p => !p.vendor && p.payment_mode === 'CREDIT')
      .reduce((sum, p) => sum + Number(p.remaining_amount ?? p.amount ?? 0), 0);
    const totalToPay = vendorRemaining + adhocCreditRemaining;
    const totalPaid = Math.max(0, totalPurchased - totalToPay);
    const pendingVendorsCount = vendors.filter(v => Number(v.remaining_balance || 0) > 0).length;
    const pendingAdhocCount = purchases.filter(p => !p.vendor && p.payment_mode === 'CREDIT').length;
    return {
      totalOrders: purchases.length,
      totalPurchased,
      totalPaid,
      totalToPay,
      pendingCount: pendingVendorsCount + pendingAdhocCount,
    };
  }, [purchases, vendors]);

  // Supplier / Vendor aggregations (Owner only)
  const supplierSummaries = useMemo(() => {
    const vendorMap = {};
    vendors.forEach(v => {
      vendorMap[String(v.id)] = v;
    });

    const map = {};
    purchases
      .filter(p => p.type === 'Supplier')
      .forEach(p => {
        const key = p.vendor ? `v:${p.vendor}` : `s:${p.supplier_name || 'Unknown'}`;
        const displayName = p.vendor_name || p.supplier_name || 'Unknown Supplier';
        if (!map[key]) {
          map[key] = {
            key,
            vendorId: p.vendor || null,
            name: displayName,
            total: 0,
            paid: 0,
            remaining: 0,
            transactionsCount: 0,
          };
        }
        map[key].total += Number(p.amount || 0);
        map[key].paid += Number(p.amount_paid || 0);
        map[key].remaining += Number(p.remaining_amount || 0);
        map[key].transactionsCount += 1;
      });

    // For linked vendors, use true vendor-level paid & remaining (includes on-account settlements)
    return Object.values(map)
      .map(item => {
        const v = item.vendorId ? vendorMap[String(item.vendorId)] : null;
        if (v) {
          return {
            ...item,
            total: Number(v.total_purchased || item.total),
            paid: Number(v.total_paid || item.paid),
            remaining: Number(v.remaining_balance || 0),
          };
        }
        return item;
      })
      .sort((a, b) => b.remaining - a.remaining || b.total - a.total);
  }, [purchases, vendors]);

  const parsedAmount = Number(amount);
  const parsedPartial = Number(partialPaidAmount);
  const amountError = getAmountError(amount, { label: 'Purchase amount' });
  const descriptionError = getMinTextError(description, 2, 'Description');
  const purchasedFromError = purchaseType === 'Shop' ? getMinTextError(purchasedFrom, 2, 'Purchased from') : '';

  const isFormValid = Boolean(
    date &&
    date <= todayStr &&
    String(amount).trim() !== '' &&
    parsedAmount > 0 &&
    isValidMinText(description, 2) &&
    (purchaseType === 'Supplier'
      ? Boolean(vendorId) &&
        Boolean(paymentOption) &&
        (paymentOption === 'CREDIT' ||
          (paymentOption === 'FULL' && Boolean(paymentMode) && (addToExpense === 'YES' || addToExpense === 'NO')) ||
          (paymentOption === 'PARTIAL' &&
            String(partialPaidAmount).trim() !== '' &&
            parsedPartial > 0 &&
            parsedPartial < parsedAmount &&
            Boolean(paymentMode) &&
            (addToExpense === 'YES' || addToExpense === 'NO')))
      : isValidMinText(purchasedFrom, 2) &&
        Boolean(paymentMode) &&
        (paymentMode === 'CREDIT' || addToExpense === 'YES' || addToExpense === 'NO'))
  );

  const handleOpenForm = () => {
    setPurchaseType('Supplier');
    setDate(todayStr);
    setVendorId('');
    setPurchasedFrom('');
    setDescription('');
    setAmount('');
    setPaymentOption('');
    setPartialPaidAmount('');
    setPaymentMode('');
    setAddToExpense('');
    setNote('');
    setIsOpen(true);
  };

  const handleSwitchType = (type) => {
    setPurchaseType(type);
    setPaymentOption('');
    setPartialPaidAmount('');
    setPaymentMode('');
    setAddToExpense('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;
    setIsSubmitting(true);

    let data;
    if (purchaseType === 'Supplier') {
      const selectedVendor = vendors.find(v => String(v.id) === String(vendorId));
      const initialPaid =
        paymentOption === 'FULL'
          ? parsedAmount
          : paymentOption === 'PARTIAL'
          ? parsedPartial
          : 0;
      data = {
        date,
        type: 'Supplier',
        vendor: vendorId,
        supplier_name: selectedVendor?.name || '',
        purchased_from: '',
        description: description.trim(),
        amount: parsedAmount.toFixed(2),
        payment_mode: paymentOption === 'CREDIT' ? 'CREDIT' : paymentMode,
        initial_paid_amount: initialPaid.toFixed(2),
        add_to_expense: paymentOption === 'CREDIT' ? false : addToExpense === 'YES',
        note: note.trim(),
      };
    } else {
      data = {
        date,
        type: 'Shop',
        vendor: null,
        supplier_name: '',
        purchased_from: purchasedFrom.trim(),
        description: description.trim(),
        amount: parsedAmount.toFixed(2),
        payment_mode: paymentMode,
        add_to_expense: paymentMode === 'CREDIT' ? false : addToExpense === 'YES',
        note: note.trim(),
      };
    }

    const res = await addPurchase(data, currentUser);
    setIsSubmitting(false);
    if (res) {
      setIsOpen(false);
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedId && isOwner) {
      deletePurchase(selectedId, currentUser);
    }
  };

  // Main list columns
  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      sortable: true,
    },
    {
      header: 'Type',
      accessor: 'type',
      sortable: true,
      render: (row) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            row.type === 'Supplier' ? 'bg-green-500/10 text-green-400' : 'bg-amber-500/10 text-amber-400'
          }`}
        >
          {row.type}
        </span>
      ),
    },
    {
      header: 'Vendor / Source',
      accessor: 'vendor_name',
      sortable: true,
      accessorFunc: (row) =>
        row.type === 'Supplier' ? row.vendor_name || row.supplier_name : row.purchased_from,
      render: (row) => {
        const label = row.type === 'Supplier' ? row.vendor_name || row.supplier_name : row.purchased_from;
        if (row.vendor) {
          return (
            <button
              type="button"
              onClick={() => navigate(`/vendors/${row.vendor}`)}
              className="font-semibold text-brand-primary hover:underline inline-flex items-center gap-1 text-left"
            >
              <span>{label}</span>
              <ExternalLink className="w-3 h-3 opacity-75" />
            </button>
          );
        }
        return <span className="font-semibold text-white">{label}</span>;
      },
    },
    {
      header: 'Description',
      accessor: 'description',
      sortable: false,
    },
    {
      header: 'Payment Status',
      accessor: 'payment_status',
      sortable: true,
      render: (row) => {
        const status = row.payment_status || (row.payment_mode === 'CREDIT' ? 'CREDIT' : 'PAID');
        return (
          <div className="flex flex-col gap-0.5">
            <span
              className={`inline-block w-fit px-2 py-0.5 rounded-full text-[10px] font-bold ${
                status === 'PAID'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : status === 'PARTIAL'
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {status}
            </span>
            <span className="text-[10px] text-gray-400">
              {MODE_LABELS[row.payment_mode] || row.payment_mode}
            </span>
          </div>
        );
      },
    },
    {
      header: 'Amount',
      accessor: 'amount',
      sortable: true,
      accessorFunc: (row) => Number(row.amount || 0),
      render: (row) => {
        const status = row.payment_status;
        return (
          <div>
            <span className="font-bold text-white">{formatCurrency(row.amount)}</span>
            {status === 'PARTIAL' && (
              <div className="text-[10px] text-gray-400 mt-0.5">
                Paid {formatCurrency(row.amount_paid)} · Due{' '}
                <span className="text-rose-400 font-semibold">{formatCurrency(row.remaining_amount)}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      header: 'Actions',
      sortable: false,
      render: (row) => (
        <div>
          {isOwner ? (
            <button
              onClick={() => {
                setSelectedId(row.id);
                setIsDeleteOpen(true);
              }}
              className="p-1 hover:bg-brand-danger/15 hover:text-brand-danger text-gray-400 rounded transition-colors"
              title="Delete purchase"
            >
              <Trash2 className="w-4.5 h-4.5" />
            </button>
          ) : (
            <span className="text-[10px] text-gray-500 italic">Locked</span>
          )}
        </div>
      ),
    },
  ];

  // Supplier summary columns
  const supplierColumns = [
    {
      header: 'Vendor / Supplier',
      accessor: 'name',
      sortable: true,
      render: (row) =>
        row.vendorId ? (
          <button
            type="button"
            onClick={() => navigate(`/vendors/${row.vendorId}`)}
            className="font-semibold text-brand-primary hover:underline inline-flex items-center gap-1"
          >
            <span>{row.name}</span>
            <ExternalLink className="w-3 h-3 opacity-75" />
          </button>
        ) : (
          <span className="font-semibold text-white">{row.name}</span>
        ),
    },
    {
      header: 'Orders',
      accessor: 'transactionsCount',
      sortable: true,
    },
    {
      header: 'Total Purchased',
      accessor: 'total',
      sortable: true,
      accessorFunc: (row) => row.total,
      render: (row) => <span className="font-bold text-white">{formatCurrency(row.total)}</span>,
    },
    {
      header: 'Paid',
      accessor: 'paid',
      sortable: true,
      accessorFunc: (row) => row.paid,
      render: (row) => <span className="font-semibold text-emerald-400">{formatCurrency(row.paid)}</span>,
    },
    {
      header: 'Purchase Balance',
      accessor: 'remaining',
      sortable: true,
      accessorFunc: (row) => row.remaining,
      render: (row) => (
        <span className={`font-bold ${row.remaining > 0 ? 'text-rose-400' : 'text-gray-400'}`}>
          {formatCurrency(row.remaining)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Store Purchases</h1>
          <p className="text-xs text-gray-400 mt-1">
            Acquisitions tracker for vendor goods (cash, partial, or credit) and ad-hoc local items.
          </p>
        </div>
        <button
          onClick={handleOpenForm}
          className="w-full sm:w-auto justify-center shrink-0 flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Purchase</span>
        </button>
      </div>

      {/* Purchase Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Purchased</p>
            <p className="text-xl font-bold font-heading text-white mt-1">
              {formatCurrency(purchaseMetrics.totalPurchased)}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              {purchaseMetrics.totalOrders} purchase{purchaseMetrics.totalOrders === 1 ? '' : 's'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
            <ShoppingBag className="w-5 h-5 text-brand-primary" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Paid</p>
            <p className="text-xl font-bold font-heading text-emerald-400 mt-1">
              {formatCurrency(purchaseMetrics.totalPaid)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Pending Payables</p>
            <p className="text-xl font-bold font-heading text-amber-400 mt-1">
              {purchaseMetrics.pendingCount}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">Unsettled vendors / credit bills</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-glass border border-rose-500/25 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-rose-300">Total Amount to Pay</p>
            <p className="text-xl font-bold font-heading text-rose-400 mt-1">
              {formatCurrency(purchaseMetrics.totalToPay)}
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5">Remaining credit balance due</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-rose-400" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      {isOwner && (
        <div className="flex border-b border-dark-border gap-4 overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => setActiveTab('transactions')}
            className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 ${
              activeTab === 'transactions'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            All Transactions
          </button>
          <button
            onClick={() => setActiveTab('summaries')}
            className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 ${
              activeTab === 'summaries'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            Supplier Aggregations
          </button>
        </div>
      )}

      {/* Content views */}
      {activeTab === 'transactions' ? (
        <DataTable
          columns={columns}
          data={purchases}
          searchKey="description"
          searchPlaceholder="Search descriptions..."
          exportFilename="purchases-log.csv"
          enableDateFilter={true}
          dateFilterAccessor="date"
        />
      ) : (
        <DataTable
          columns={supplierColumns}
          data={supplierSummaries}
          searchKey="name"
          searchPlaceholder="Search vendor name..."
          exportFilename="supplier-spend-summary.csv"
        />
      )}

      {/* Entry Modal */}
      <EntryFormModal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Log Purchase Transaction">
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Purchase Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchType('Supplier')}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  purchaseType === 'Supplier'
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                Supplier / Vendor Delivery
              </button>
              <button
                type="button"
                onClick={() => handleSwitchType('Shop')}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  purchaseType === 'Shop'
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                Shop Direct Purchase
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date *</label>
              <input
                type="date"
                required
                max={todayStr}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Total Amount (₹) *
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="2500"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${amountError ? 'border border-rose-500/60' : ''}`}
              />
              {amountError && <p className="text-[10px] text-rose-400 mt-1">{amountError}</p>}
            </div>
          </div>

          {/* Vendor dropdown (Supplier) or Direct Source text input (Shop) */}
          {purchaseType === 'Supplier' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] uppercase font-semibold text-gray-400">Vendor *</label>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/vendors');
                  }}
                  className="text-[10px] font-bold text-brand-primary hover:underline"
                >
                  + Manage Vendors
                </button>
              </div>
              <select
                required
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  Select vendor...
                </option>
                {activeVendors.map(v => (
                  <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                    {v.name} {v.company_name ? `(${v.company_name})` : ''}
                  </option>
                ))}
              </select>
              {activeVendors.length === 0 && (
                <p className="text-[11px] text-amber-400 mt-1">
                  No active vendors found. Add a vendor from the Vendors page first.
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Purchased From (Source) *
              </label>
              <input
                type="text"
                required
                value={purchasedFrom}
                onChange={(e) => setPurchasedFrom(e.target.value)}
                placeholder="e.g. Reliance Smart, local market"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${purchasedFromError ? 'border border-rose-500/60' : ''}`}
              />
              {purchasedFromError && <p className="text-[10px] text-rose-400 mt-1">{purchasedFromError}</p>}
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Bulk grocery packets, lightbulb fittings"
              className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${descriptionError ? 'border border-rose-500/60' : ''}`}
            />
            {descriptionError && <p className="text-[10px] text-rose-400 mt-1">{descriptionError}</p>}
          </div>

          {/* Payment controls */}
          {purchaseType === 'Supplier' ? (
            <>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                  Payment Option *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { value: 'FULL', label: 'Full Paid' },
                    { value: 'PARTIAL', label: 'Partial Paid' },
                    { value: 'CREDIT', label: 'Full Credit' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setPaymentOption(opt.value);
                        if (opt.value !== 'PARTIAL') setPartialPaidAmount('');
                        if (opt.value === 'CREDIT') {
                          setPaymentMode('');
                          setAddToExpense('');
                        }
                      }}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        paymentOption === opt.value
                          ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                          : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentOption === 'PARTIAL' && (
                <div>
                  <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                    Amount Paid Now (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    max={parsedAmount > 0 ? parsedAmount - 0.01 : undefined}
                    value={partialPaidAmount}
                    onChange={(e) => setPartialPaidAmount(e.target.value)}
                    placeholder="Enter partial amount paid now"
                    className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
                  />
                  {parsedAmount > 0 && parsedPartial > 0 && parsedPartial < parsedAmount && (
                    <p className="text-[11px] text-amber-400 mt-1">
                      Added to vendor credit balance: {formatCurrency(parsedAmount - parsedPartial)}
                    </p>
                  )}
                  {parsedAmount > 0 && parsedPartial >= parsedAmount && (
                    <p className="text-[11px] text-rose-400 mt-1">
                      For full payment, choose &quot;Full Paid&quot; instead.
                    </p>
                  )}
                </div>
              )}

              {(paymentOption === 'FULL' || paymentOption === 'PARTIAL') && (
                <>
                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                      Payment Mode *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {PAID_MODES.map(mode => (
                        <button
                          key={mode.value}
                          type="button"
                          onClick={() => setPaymentMode(mode.value)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            paymentMode === mode.value
                              ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                              : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                      Add Paid Amount to Daily Expense? *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        { value: 'YES', label: 'Yes — Add to Expense' },
                        { value: 'NO', label: 'No — Ledger Only' },
                      ].map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setAddToExpense(opt.value)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            addToExpense === opt.value
                              ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                              : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                  Payment Mode *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SHOP_MODES.map(mode => (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => {
                        setPaymentMode(mode.value);
                        if (mode.value === 'CREDIT') setAddToExpense('');
                      }}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        paymentMode === mode.value
                          ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                          : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMode && paymentMode !== 'CREDIT' && (
                <div>
                  <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                    Add Paid Amount to Daily Expense? *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { value: 'YES', label: 'Yes — Add to Expense' },
                      { value: 'NO', label: 'No — Ledger Only' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAddToExpense(opt.value)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          addToExpense === opt.value
                            ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                            : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">
              Internal Notes (Optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add order receipts detail, invoice number, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSubmitting ? 'Saving...' : 'Log Purchase'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Purchase Transaction"
        message="Are you sure you want to delete this purchase entry? This will instantly adjust vendor balances and cash flow totals for this date."
      />
    </div>
  );
};
export default Purchases;
