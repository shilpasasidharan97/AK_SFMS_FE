import React, { useState, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Plus, Trash2, Edit, HelpCircle, LayoutGrid, Calendar } from 'lucide-react';

export const Purchases = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { purchases, addPurchase, deletePurchase } = useFinanceStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [activeTab, setActiveTab] = useState('transactions'); // transactions, summaries

  // Form states
  const [purchaseType, setPurchaseType] = useState('Supplier'); // Supplier / Shop
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [supplierName, setSupplierName] = useState('');
  const [purchasedFrom, setPurchasedFrom] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('GPAY'); // CASH, GPAY, CREDIT
  const [note, setNote] = useState('');

  const [showAutocompletes, setShowAutocompletes] = useState(false);

  const isOwner = currentUser?.role === 'OWNER';

  // Get unique past suppliers for autocomplete suggestions
  const pastSuppliers = useMemo(() => {
    const list = purchases
      .filter(p => p.type === 'Supplier' && p.supplier_name)
      .map(p => p.supplier_name);
    return Array.from(new Set(list));
  }, [purchases]);

  // Autocomplete matching lists
  const filteredSuggestions = useMemo(() => {
    if (!supplierName) return [];
    return pastSuppliers.filter(s => s.toLowerCase().includes(supplierName.toLowerCase()) && s !== supplierName);
  }, [supplierName, pastSuppliers]);

  // Supplier summaries logic (Owner only)
  const supplierSummaries = useMemo(() => {
    const map = {};
    purchases.filter(p => p.type === 'Supplier').forEach(p => {
      const name = p.supplier_name;
      if (!map[name]) {
        map[name] = { name, total: 0, transactionsCount: 0 };
      }
      map[name].total += Number(p.amount || 0);
      map[name].transactionsCount += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [purchases]);

  const isFormValid = Boolean(
    date &&
    String(amount).trim() !== '' &&
    Number(amount) > 0 &&
    (purchaseType === 'Supplier' ? supplierName.trim() : purchasedFrom.trim()) &&
    description.trim()
  );

  const handleOpenForm = () => {
    setDate(new Date().toISOString().split('T')[0]);
    setSupplierName('');
    setPurchasedFrom('');
    setDescription('');
    setAmount('');
    setPaymentMode('GPAY');
    setNote('');
    setIsOpen(true);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();

    const data = {
      date,
      type: purchaseType,
      supplier_name: purchaseType === 'Supplier' ? supplierName : '',
      purchased_from: purchaseType === 'Shop' ? purchasedFrom : '',
      description,
      amount: Number(amount),
      payment_mode: paymentMode,
      note
    };

    addPurchase(data, currentUser);
    setIsOpen(false);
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
      sortable: true
    },
    {
      header: 'Type',
      accessor: 'type',
      sortable: true,
      render: (row) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
          row.type === 'Supplier' ? 'bg-green-500/10 text-green-400' : 'bg-amber-500/10 text-amber-400'
        }`}>
          {row.type}
        </span>
      )
    },
    {
      header: 'Vendor / Source',
      accessor: 'vendor',
      sortable: true,
      accessorFunc: (row) => row.type === 'Supplier' ? row.supplier_name : row.purchased_from,
      render: (row) => (
        <span className="font-semibold text-white">
          {row.type === 'Supplier' ? row.supplier_name : row.purchased_from}
        </span>
      )
    },
    {
      header: 'Description',
      accessor: 'description',
      sortable: false
    },
    {
      header: 'Payment Mode',
      accessor: 'payment_mode',
      sortable: true,
      render: (row) => (
        <span className={`text-[10px] font-semibold ${
          row.payment_mode === 'GPAY' ? 'text-blue-400' : 
          row.payment_mode === 'CASH' ? 'text-emerald-400' : 'text-amber-400'
        }`}>
          {row.payment_mode}
        </span>
      )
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
      )
    }
  ];

  // Supplier columns
  const supplierColumns = [
    {
      header: 'Supplier Name',
      accessor: 'name',
      sortable: true,
      render: (row) => <span className="font-semibold text-white">{row.name}</span>
    },
    {
      header: 'No. of Orders',
      accessor: 'transactionsCount',
      sortable: true
    },
    {
      header: 'Total Spent',
      accessor: 'total',
      sortable: true,
      accessorFunc: (row) => row.total,
      render: (row) => <span className="font-bold text-brand-primary">₹{Number(row.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Store Purchases</h1>
          <p className="text-xs text-gray-400 mt-1">Acquisitions tracker for vendor goods and ad-hoc local items.</p>
        </div>
        <button 
          onClick={handleOpenForm}
          className="flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Purchase</span>
        </button>
      </div>

      {/* Tabs */}
      {isOwner && (
        <div className="flex border-b border-dark-border gap-4">
          <button 
            onClick={() => setActiveTab('transactions')}
            className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 ${
              activeTab === 'transactions' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            All Transactions
          </button>
          <button 
            onClick={() => setActiveTab('summaries')}
            className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 ${
              activeTab === 'summaries' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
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
          searchPlaceholder="Search supplier name..."
          exportFilename="supplier-spend-summary.csv"
        />
      )}

      {/* Entry Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Log Purchase Transaction"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Purchase Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button 
                type="button"
                onClick={() => setPurchaseType('Supplier')}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  purchaseType === 'Supplier' 
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary' 
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                Supplier Delivery
              </button>
              <button 
                type="button"
                onClick={() => setPurchaseType('Shop')}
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

          <div className="grid grid-cols-2 gap-4">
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
                placeholder="2500"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          {/* Supplier Autocomplete Input */}
          {purchaseType === 'Supplier' ? (
            <div className="relative">
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Supplier Name</label>
              <input 
                type="text" 
                required
                value={supplierName}
                onChange={(e) => {
                  setSupplierName(e.target.value);
                  setShowAutocompletes(true);
                }}
                onFocus={() => setShowAutocompletes(true)}
                placeholder="Enter supplier name"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
              
              {/* Autocomplete suggestion drop list */}
              {showAutocompletes && filteredSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 max-h-32 overflow-y-auto bg-slate-900 border border-white/10 rounded-xl shadow-2xl z-20 p-1 divide-y divide-dark-border">
                  {filteredSuggestions.map(item => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSupplierName(item);
                        setShowAutocompletes(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-brand-primary/10 hover:text-brand-primary transition-colors"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Purchased From (Source)</label>
              <input 
                type="text" 
                required
                value={purchasedFrom}
                onChange={(e) => setPurchasedFrom(e.target.value)}
                placeholder="e.g. Reliance Smart, local market"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Description</label>
            <input 
              type="text" 
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Bulk grocery packets, lightbulb fittings"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 col-span-3">Payment Mode</label>
            {['GPAY', 'CASH', 'CREDIT'].map(mode => (
              <button 
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  paymentMode === mode 
                    ? 'bg-brand-primary/20 text-brand-primary border border-brand-primary/30' 
                    : 'bg-white/3 border border-dark-border text-gray-400'
                }`}
              >
                {mode === 'GPAY' ? 'GPay' : mode === 'CASH' ? 'Cash' : 'Credit'}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">Internal Notes (Optional)</label>
            <textarea 
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add order receipts detail, delivery delays, etc."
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
              Log Outflow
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
        message="Are you sure you want to delete this purchase entry? This will instantly adjust the cash flow totals for this date."
      />
    </div>
  );
};
export default Purchases;
