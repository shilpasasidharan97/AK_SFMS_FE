import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { StatCard } from '../components/StatCard';
import { getTodayLocalStr } from '../utils/dateUtils';
import { Landmark, Coins, Plus, AlertCircle, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const CashFlow = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { ledger, billing, addAdjustment } = useFinanceStore();

  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(getTodayLocalStr());
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [adjustType, setAdjustType] = useState('DEPOSIT'); // DEPOSIT (positive) / WITHDRAWAL (negative)

  const isOwner = currentUser?.role === 'OWNER';

  // Backend returns ledger ordered by -date (index 0 is the latest closing balance)
  const currentClosing = ledger.length > 0 ? Number(ledger[0].closing_balance || 0) : 0;

  // Real cumulative Cash vs GPay/UPI sales totals from DailyBilling API data
  const totalCashSales = billing.reduce((sum, b) => sum + Number(b.cash_amount || 0), 0);
  const totalGpaySales = billing.reduce((sum, b) => sum + Number(b.gpay_amount || 0), 0);

  const isFormValid = Boolean(
    date &&
    String(amount).trim() !== '' &&
    Number(amount) > 0 &&
    reason.trim()
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const multiplier = adjustType === 'DEPOSIT' ? 1 : -1;
    const finalAmount = Number(amount) * multiplier;

    addAdjustment(date, finalAmount, reason, currentUser);
    setIsOpen(false);
    setAmount('');
    setReason('');
  };

  // Define ledger columns
  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      sortable: true,
      render: (row) => <span className="font-semibold text-white">{row.date}</span>
    },
    {
      header: 'Opening Balance',
      accessor: 'opening_balance',
      sortable: true,
      render: (row) => <span>₹{Number(row.opening_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Billing Income (+)',
      accessor: 'billing_total',
      sortable: true,
      render: (row) => <span className="text-emerald-400 font-semibold">+₹{Number(row.billing_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Customer Receipts (+)',
      accessor: 'customer_receipts_total',
      sortable: true,
      render: (row) => {
        const val = Number(row.customer_receipts_total || 0);
        return val > 0 ? (
          <span className="text-emerald-400 font-semibold">+₹{val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        ) : (
          <span className="text-gray-500">—</span>
        );
      }
    },
    {
      header: 'Purchases & Vendors (-)',
      accessor: 'purchase_total',
      sortable: true,
      render: (row) => <span className="text-rose-400">-₹{Number(row.purchase_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Expenses (-)',
      accessor: 'expense_total',
      sortable: true,
      render: (row) => <span className="text-rose-400">-₹{Number(row.expense_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Salaries Paid (-)',
      accessor: 'salary_total',
      sortable: true,
      render: (row) => <span className="text-rose-400">-₹{Number(row.salary_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Adjustments (±)',
      accessor: 'adjustments_total',
      sortable: true,
      render: (row) => {
        const val = Number(row.adjustments_total || 0);
        if (val > 0) return <span className="text-emerald-400 font-semibold">+₹{val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
        if (val < 0) return <span className="text-rose-400">-₹{Math.abs(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
        return <span className="text-gray-500">—</span>;
      }
    },
    {
      header: 'Closing Balance',
      accessor: 'closing_balance',
      sortable: true,
      render: (row) => <span className="font-bold text-white">₹{Number(row.closing_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Cash Flow Ledger</h1>
          <p className="text-xs text-gray-400 mt-1">The primary financial record mapping opening balance, income, outflows, and adjustments.</p>
        </div>
        
        {isOwner && (
          <button 
            onClick={() => setIsOpen(true)}
            className="w-full sm:w-auto justify-center shrink-0 flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
          >
            <Plus className="w-4 h-4" />
            <span>Adjust Balance Ledger</span>
          </button>
        )}
      </div>

      {/* Summary widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
          title="Consolidated Net Cash" 
          value={`₹${currentClosing.toLocaleString()}`}
          icon={Coins}
          color="violet"
          description="Current total holdings balance"
        />
        <StatCard 
          title="Cash Billing Receipts" 
          value={`₹${totalCashSales.toLocaleString()}`}
          icon={Coins}
          color="emerald"
          description="Cumulative cash sales from DB"
        />
        <StatCard 
          title="GPay / UPI Receipts" 
          value={`₹${totalGpaySales.toLocaleString()}`}
          icon={Landmark}
          color="violet"
          description="Cumulative GPay/UPI sales from DB"
        />
      </div>

      {/* Ledger list */}
      <DataTable 
        columns={columns}
        data={ledger}
        searchKey="date"
        searchPlaceholder="Filter date YYYY-MM-DD..."
        exportFilename="daily-cash-flow-ledger.csv"
        enableDateFilter={true}
        dateFilterAccessor="date"
      />

      {/* Adjustment Form Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Manual Balance Ledger Adjustment"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Adjustment Type</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button 
                type="button"
                onClick={() => setAdjustType('DEPOSIT')}
                className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                  adjustType === 'DEPOSIT' 
                    ? 'border-brand-success bg-brand-success/10 text-brand-success' 
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Add Funds / Deposit</span>
              </button>
              <button 
                type="button"
                onClick={() => setAdjustType('WITHDRAWAL')}
                className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                  adjustType === 'WITHDRAWAL' 
                    ? 'border-brand-danger bg-brand-danger/10 text-brand-danger' 
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                <ArrowDownRight className="w-4 h-4" />
                <span>Withdraw / Deduct</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date</label>
              <input 
                type="date" 
                required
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
                placeholder="5000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Reason / Note</label>
            <textarea 
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Deposited excess drawer cash to SBI bank, petty cash correction, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-20 resize-none"
            />
          </div>

          <div className="p-3 bg-brand-warning/10 border border-brand-warning/20 text-brand-warning text-[11px] rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>This adjustment will directly alter the day's closing balance and cascade to subsequent dates.</span>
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
              Commit Adjustment
            </button>
          </div>
        </form>
      </EntryFormModal>
    </div>
  );
};
export default CashFlow;
