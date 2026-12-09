import React, { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFinanceStore } from '../store/financeStore';
import { DataTable } from '../components/DataTable';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Plus, Trash2, Edit, AlertCircle } from 'lucide-react';

export const DailyBilling = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { billing, upsertBilling, deleteBilling } = useFinanceStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');

  // Form states
  const [formDate, setFormDate] = useState('');
  const [totalBills, setTotalBills] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [gpayAmount, setGpayAmount] = useState('');
  const [note, setNote] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];
  const isOwner = currentUser?.role === 'OWNER';

  // Open form to create or edit
  const handleOpenForm = (existing = null) => {
    if (existing) {
      setFormDate(existing.date);
      setTotalBills(existing.total_bills);
      setCashAmount(existing.cash_amount);
      setGpayAmount(existing.gpay_amount);
      setNote(existing.note || '');
    } else {
      setFormDate(todayStr);
      setTotalBills('');
      setCashAmount('');
      setGpayAmount('');
      setNote('');
    }
    setIsOpen(true);
  };

  const isFormValid = Boolean(
    formDate &&
    String(totalBills).trim() !== '' &&
    Number(totalBills) >= 0 &&
    String(cashAmount).trim() !== '' &&
    Number(cashAmount) >= 0 &&
    String(gpayAmount).trim() !== '' &&
    Number(gpayAmount) >= 0
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    
    // Permission guard
    if (formDate !== todayStr && !isOwner) {
      alert("Permission denied. Only the Owner can modify historical entries.");
      return;
    }

    upsertBilling(
      formDate,
      Number(totalBills),
      Number(cashAmount),
      Number(gpayAmount),
      note,
      currentUser
    );
    setIsOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (selectedDate && isOwner) {
      deleteBilling(selectedDate, currentUser);
    }
  };

  // Define table columns
  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      sortable: true,
      render: (row) => <span className="font-semibold">{row.date}</span>
    },
    {
      header: 'No. of Bills',
      accessor: 'total_bills',
      sortable: true
    },
    {
      header: 'Cash Amount',
      accessor: 'cash_amount',
      sortable: true,
      accessorFunc: (row) => row.cash_amount,
      render: (row) => <span>₹{Number(row.cash_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'GPay Amount',
      accessor: 'gpay_amount',
      sortable: true,
      accessorFunc: (row) => row.gpay_amount,
      render: (row) => <span>₹{Number(row.gpay_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Grand Total',
      accessor: 'grand_total',
      sortable: true,
      accessorFunc: (row) => row.grand_total,
      render: (row) => <span className="text-brand-success font-semibold">₹{Number(row.grand_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      header: 'Note',
      accessor: 'note',
      sortable: false,
      render: (row) => <span className="text-gray-400 truncate max-w-xs block">{row.note || '—'}</span>
    },
    {
      header: 'Actions',
      sortable: false,
      render: (row) => {
        const canEdit = isOwner || row.date === todayStr;
        return (
          <div className="flex items-center gap-2">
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
      }
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Daily Billing Ledger</h1>
          <p className="text-xs text-gray-400 mt-1">Record and browse daily aggregated shop bills and payments.</p>
        </div>
        <button 
          onClick={() => handleOpenForm()}
          className="flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>New Daily Entry</span>
        </button>
      </div>

      {/* Info Warning banner if not owner */}
      {!isOwner && (
        <div className="p-3 bg-brand-warning/10 border border-brand-warning/20 text-brand-warning text-xs rounded-xl flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>You can only create or edit sales logs for today ({todayStr}). Modification of past dates is restricted to the Shop Owner.</span>
        </div>
      )}

      {/* Billing history table */}
      <DataTable 
        columns={columns} 
        data={billing}
        searchKey="date"
        searchPlaceholder="Filter by date (YYYY-MM-DD)..."
        exportFilename="daily-billing-history.csv"
        enableDateFilter={true}
        dateFilterAccessor="date"
      />

      {/* Upsert Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={formDate === todayStr ? "Record Today's Sales" : `Edit Sales for ${formDate}`}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date</label>
              <input 
                type="date" 
                required
                disabled={formDate !== todayStr && !isOwner}
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">No. of Bills</label>
              <input 
                type="number" 
                required
                min="0"
                value={totalBills}
                onChange={(e) => setTotalBills(e.target.value)}
                placeholder="30"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Cash Amount (₹)</label>
              <input 
                type="number" 
                required
                min="0"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="4000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">GPay / UPI Amount (₹)</label>
              <input 
                type="number" 
                required
                min="0"
                value={gpayAmount}
                onChange={(e) => setGpayAmount(e.target.value)}
                placeholder="6000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">Calculated Total</label>
            <div className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 opacity-60 flex items-center font-bold text-white">
              ₹{(Number(cashAmount || 0) + Number(gpayAmount || 0)).toLocaleString()}
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5 font-heading">Notes / Summaries</label>
            <textarea 
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. UPI limits exceeded in evening, shift change, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-20 resize-none"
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
              Save Record
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Delete Confirmation */}
      <ConfirmDialog 
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Billing Entry"
        message={`Are you sure you want to delete the billing entry for ${selectedDate}? This will immediately update the cash flow ledger.`}
      />
    </div>
  );
};
export default DailyBilling;
