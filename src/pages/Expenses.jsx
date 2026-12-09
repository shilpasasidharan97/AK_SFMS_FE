import { useState, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { getTodayLocalStr } from '../utils/dateUtils';
import { appConfig } from '../utils/appConfig';
import { Plus, Trash2, FileText, Image as ImageIcon, Wallet, Calendar, TrendingDown, Layers } from 'lucide-react';

const MAX_RECEIPT_MB = appConfig.MAX_RECEIPT_UPLOAD_MB;
const MAX_RECEIPT_BYTES = MAX_RECEIPT_MB * 1024 * 1024;

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const getCategoryBadgeClass = (row) => {
  const code = row.category_system_code;
  const catName = row.category_name || row.category;
  if (code === 'RENT' || catName === 'Rent') return 'bg-green-600/15 text-green-400';
  if (code === 'ELECTRICITY' || catName === 'Electricity') return 'bg-amber-500/10 text-amber-400';
  if (code === 'SALARIES' || catName === 'Salaries') return 'bg-emerald-500/10 text-emerald-400';
  if (code === 'VENDOR_PAYMENTS' || row.vendor_payment) return 'bg-blue-500/15 text-blue-400';
  if (code === 'PURCHASES' || row.purchase) return 'bg-cyan-500/15 text-cyan-400';
  return 'bg-gray-500/15 text-gray-400';
};

export const Expenses = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { expenses, addExpense, deleteExpense, categories, setToast } = useFinanceStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');

  // Form states
  const todayStr = getTodayLocalStr();
  const [date, setDate] = useState(todayStr);
  const [categoryName, setCategoryName] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [note, setNote] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');

  const isOwner = currentUser?.role === 'OWNER';

  // Apply filters on top of store expenses
  const filteredExpenses = useMemo(() => {
    let result = [...expenses];
    
    if (selectedCategory !== 'ALL') {
      result = result.filter(e => (e.category_name || e.category) === selectedCategory);
    }
    if (minAmount) {
      result = result.filter(e => Number(e.amount || 0) >= Number(minAmount));
    }
    if (maxAmount) {
      result = result.filter(e => Number(e.amount || 0) <= Number(maxAmount));
    }
    return result;
  }, [expenses, selectedCategory, minAmount, maxAmount]);

  const expenseMetrics = useMemo(() => {
    const todayStr = getTodayLocalStr();
    const monthPrefix = todayStr.slice(0, 7);
    const filteredTotal = filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const todayTotal = expenses
      .filter(e => e.date === todayStr)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const monthTotal = expenses
      .filter(e => (e.date || '').startsWith(monthPrefix))
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return {
      filteredTotal,
      filteredCount: filteredExpenses.length,
      todayTotal,
      monthTotal,
      categoriesCount: categories.length,
    };
  }, [expenses, filteredExpenses, categories]);

  const isFormValid = Boolean(
    date &&
    String(amount).trim() !== '' &&
    Number(amount) > 0 &&
    categoryName &&
    paidTo.trim()
  );

  const handleOpenForm = () => {
    setDate(getTodayLocalStr());
    setCategoryName('');
    setAmount('');
    setPaidTo('');
    setNote('');
    setReceiptFile(null);
    setReceiptPreview('');
    setIsOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_RECEIPT_BYTES) {
      setToast({ type: 'error', message: `Receipt file size must be ${MAX_RECEIPT_MB} MB or less.` });
      e.target.value = '';
      return;
    }
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptPreview(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setReceiptPreview('');
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const res = await addExpense({
      date,
      category: categoryName,
      amount: Number(amount),
      paid_to: paidTo,
      note,
      receipt: receiptFile || null,
    }, currentUser);
    if (res) {
      setIsOpen(false);
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedId && isOwner) {
      deleteExpense(selectedId, currentUser);
    }
  };

  // Define columns
  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      sortable: true
    },
    {
      header: 'Category',
      accessor: 'category_name',
      sortable: true,
      render: (row) => {
        const catName = row.category_name || row.category;
        return (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getCategoryBadgeClass(row)}`}>
            {catName}
          </span>
        );
      }
    },
    {
      header: 'Paid To',
      accessor: 'paid_to',
      sortable: true,
      render: (row) => <span className="font-semibold text-white">{row.paid_to}</span>
    },
    {
      header: 'Note',
      accessor: 'note',
      sortable: false
    },
    {
      header: 'Receipt',
      accessor: 'receipt',
      sortable: false,
      render: (row) => {
        const receiptUrl = typeof row.receipt === 'string' ? row.receipt : row.receipt?.preview;
        const isPdf = typeof receiptUrl === 'string' && receiptUrl.toLowerCase().endsWith('.pdf');
        return receiptUrl ? (
          <a 
            href={receiptUrl} 
            target="_blank" 
            rel="noreferrer"
            className="flex items-center gap-1.5 text-brand-primary hover:underline text-[10px] font-semibold"
          >
            {isPdf ? <FileText className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
            <span>{isPdf ? 'View PDF' : 'View Attachment'}</span>
          </a>
        ) : <span className="text-gray-500 text-[10px]">No Attachment</span>;
      }
    },
    {
      header: 'Amount',
      accessor: 'amount',
      sortable: true,
      accessorFunc: (row) => row.amount,
      render: (row) => <span className="font-bold text-white">₹{Number(row.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Actions',
      sortable: false,
      render: (row) => (
        <div>
          {row.vendor_payment ? (
            <span className="text-[10px] text-blue-400/80 italic">Vendor Ledger</span>
          ) : row.purchase ? (
            <span className="text-[10px] text-cyan-400/80 italic">Purchases Log</span>
          ) : isOwner ? (
            <button 
              onClick={() => {
                setSelectedId(row.id);
                setIsDeleteOpen(true);
              }}
              className="p-1 hover:bg-brand-danger/15 hover:text-brand-danger text-gray-400 rounded transition-colors"
              title="Delete expense"
            >
              <Trash2 className="w-4.5 h-4.5" />
            </button>
          ) : (
            <span className="text-[10px] text-gray-500 italic">Locked</span>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Shop Operational Expenses</h1>
          <p className="text-xs text-gray-400 mt-1">Operational costs including utility bills, rent, snack logs, and employee salaries.</p>
        </div>
        <button 
          onClick={handleOpenForm}
          className="w-full sm:w-auto justify-center shrink-0 flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Log Expense</span>
        </button>
      </div>

      {/* Expense Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-rose-500/25 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-rose-300">Total Expenses</p>
            <p className="text-xl font-bold font-heading text-rose-400 mt-1">
              {formatCurrency(expenseMetrics.filteredTotal)}
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5">
              {expenseMetrics.filteredCount} record{expenseMetrics.filteredCount === 1 ? '' : 's'} shown
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-rose-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Today&apos;s Expenses</p>
            <p className="text-xl font-bold font-heading text-amber-400 mt-1">
              {formatCurrency(expenseMetrics.todayTotal)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <TrendingDown className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">This Month</p>
            <p className="text-xl font-bold font-heading text-white mt-1">
              {formatCurrency(expenseMetrics.monthTotal)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
            <Calendar className="w-5 h-5 text-brand-primary" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Expense Categories</p>
            <p className="text-xl font-bold font-heading text-emerald-400 mt-1">
              {expenseMetrics.categoriesCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Layers className="w-5 h-5 text-emerald-400" />
          </div>
        </div>
      </div>

      {/* Expense Filter Controls Grid */}
      <div className="p-4 bg-glass border border-dark-border rounded-2xl flex flex-wrap gap-3 sm:gap-4 items-end">
        <div className="w-full sm:w-auto">
          <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5">Category Filter</label>
          <select 
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs bg-glass-input rounded-xl px-3 py-2 text-gray-300 w-full sm:w-44"
          >
            <option value="ALL">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[110px] sm:flex-none">
          <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5">Min Amount (₹)</label>
          <input 
            type="number"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
            placeholder="100"
            className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white w-full sm:w-28"
          />
        </div>

        <div className="flex-1 min-w-[110px] sm:flex-none">
          <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5">Max Amount (₹)</label>
          <input 
            type="number"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
            placeholder="5000"
            className="text-xs bg-glass-input rounded-xl px-3 py-2 text-white w-full sm:w-28"
          />
        </div>

        {(selectedCategory !== 'ALL' || minAmount || maxAmount) && (
          <button 
            onClick={() => { setSelectedCategory('ALL'); setMinAmount(''); setMaxAmount(''); }}
            className="text-xs text-brand-danger hover:underline font-semibold pb-2.5"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Expenses DataTable */}
      <DataTable 
        columns={columns} 
        data={filteredExpenses}
        searchKey="paid_to"
        searchPlaceholder="Search payee name..."
        exportFilename="expenses-log.csv"
        enableDateFilter={true}
        dateFilterAccessor="date"
      />

      {/* Entry Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Log Operational Expense"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date</label>
              <input 
                type="date" 
                required
                max={todayStr}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Amount (₹)</label>
              <input 
                type="number" 
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="450"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Category</label>
              <select 
                required
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  {categories.length === 0 ? 'No categories configured' : 'Select category...'}
                </option>
                {categories.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Paid To</label>
              <input 
                type="text" 
                required
                value={paidTo}
                onChange={(e) => setPaidTo(e.target.value)}
                placeholder="Electricity board, supplier name"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Attachment Receipt (Optional)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input 
                type="file" 
                id="receipt"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <label 
                htmlFor="receipt"
                className="px-4 py-2 border border-dashed border-white/20 hover:border-brand-primary/45 rounded-xl cursor-pointer text-xs text-gray-300 flex items-center gap-2 hover:bg-brand-primary/5 transition-all"
              >
                <FileText className="w-4 h-4 text-gray-400" />
                <span>{receiptFile ? 'Change Receipt' : 'Upload Receipt'}</span>
              </label>
              {receiptFile && <span className="text-[10px] text-brand-success truncate max-w-[180px] sm:max-w-xs">{receiptFile.name}</span>}
            </div>
          </div>

          {receiptPreview && (
            <div className="mt-2 border border-white/5 rounded-xl p-2 bg-white/2">
              <img src={receiptPreview} alt="Receipt thumbnail" className="h-24 w-auto rounded-lg object-contain" />
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">Internal Notes / Summaries</label>
            <textarea 
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Rent check reference number, items breakdown, electrical billing month, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-16 resize-none"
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
              disabled={!isFormValid}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Save Expense
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Delete Dialog */}
      <ConfirmDialog 
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Expense Entry"
        message="Are you sure you want to delete this expense record? This will instantly adjust the cash flow totals for this date."
      />
    </div>
  );
};
export default Expenses;
