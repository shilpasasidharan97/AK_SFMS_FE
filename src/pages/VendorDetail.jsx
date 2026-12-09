import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { usePartiesStore } from '../store/partiesStore';
import { useFinanceStore } from '../store/financeStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { getTodayLocalStr } from '../utils/dateUtils';
import {
  sanitizePhoneInput,
  getPhoneError,
  isValidPhone,
  getNameError,
  isValidName,
  getMinTextError,
  isValidMinText,
  getOptionalMinTextError,
  isValidOptionalMinText,
  getAmountError,
} from '../utils/validators';
import {
  ArrowLeft,
  Phone,
  Building2,
  MapPin,
  FileText,
  Edit3,
  Plus,
  IndianRupee,
  Trash2,
  Power,
  ShoppingBag,
  CreditCard,
  BookOpen,
} from 'lucide-react';

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash Drawer' },
  { value: 'GPAY', label: 'GPay / UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout' },
];

const PAYMENT_MODE_LABELS = {
  CASH: 'Cash',
  GPAY: 'GPay / UPI',
  BANK_TRANSFER: 'Bank Payout',
  CREDIT: 'Credit',
};

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const VendorDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const currentUser = useAuthStore(state => state.currentUser);
  const { vendors, vendorTypes, vendorPayments, updateVendor, setVendorActive, addVendorPayment, deleteVendorPayment } = usePartiesStore();
  const { purchases, addPurchase, deletePurchase } = useFinanceStore();

  const isOwner = currentUser?.role === 'OWNER';
  const todayStr = getTodayLocalStr();

  const vendor = useMemo(() => vendors.find(v => String(v.id) === String(id)), [vendors, id]);

  const [activeTab, setActiveTab] = useState('purchases'); // purchases | payments | passbook

  // Edit Vendor modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editType, setEditType] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Record Purchase modal state
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);
  const [pDate, setPDate] = useState(todayStr);
  const [pDescription, setPDescription] = useState('');
  const [pAmount, setPAmount] = useState('');
  const [pPayOption, setPPayOption] = useState(''); // FULL | PARTIAL | CREDIT
  const [pPartialAmount, setPPartialAmount] = useState('');
  const [pMode, setPMode] = useState('');
  const [pAddToExpense, setPAddToExpense] = useState(''); // 'YES' | 'NO' | ''
  const [pNote, setPNote] = useState('');
  const [isSavingPurchase, setIsSavingPurchase] = useState(false);

  // Record Payment modal state
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(todayStr);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payAddToExpense, setPayAddToExpense] = useState(''); // 'YES' | 'NO' | ''
  const [payNotes, setPayNotes] = useState('');
  const [isSavingPay, setIsSavingPay] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'purchase' | 'payment', id, label }

  const vendorPurchases = useMemo(() => {
    return purchases
      .filter(p => String(p.vendor) === String(id))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [purchases, id]);

  const paymentsList = useMemo(() => {
    return vendorPayments
      .filter(p => String(p.vendor) === String(id))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [vendorPayments, id]);

  // Unified chronological Passbook / Statement
  const passbookRows = useMemo(() => {
    const entries = [];
    vendorPurchases.forEach(p => {
      entries.push({
        id: `pur-${p.id}`,
        date: p.date,
        createdSort: p.created_at || p.date,
        kind: 'PURCHASE',
        particulars: p.description || 'Stock Purchase',
        subtext: p.note || '',
        purchased: Number(p.amount || 0),
        paid: 0,
      });
    });
    paymentsList.forEach(pay => {
      entries.push({
        id: `pay-${pay.id}`,
        date: pay.date,
        createdSort: pay.created_at || pay.date,
        kind: 'PAYMENT',
        particulars: `Payment (${PAYMENT_MODE_LABELS[pay.payment_mode] || pay.payment_mode})`,
        subtext: pay.notes || '',
        purchased: 0,
        paid: Number(pay.amount || 0),
      });
    });

    // Sort oldest to newest (purchases before payments on the same date so balance reads naturally)
    entries.sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      if (a.kind !== b.kind) return a.kind === 'PURCHASE' ? -1 : 1;
      return String(a.createdSort).localeCompare(String(b.createdSort));
    });

    let running = 0;
    return entries.map(item => {
      running = running + item.purchased - item.paid;
      return { ...item, runningBalance: Math.max(0, running) };
    });
  }, [vendorPurchases, paymentsList]);

  if (!vendor) {
    return (
      <div className="bg-glass border border-dark-border rounded-2xl p-10 text-center space-y-3">
        <p className="text-sm font-bold text-white">Vendor not found</p>
        <button
          onClick={() => navigate('/vendors')}
          className="px-4 py-2 bg-brand-primary hover:bg-green-600 text-white rounded-xl text-xs font-bold"
        >
          Back to Vendors
        </button>
      </div>
    );
  }

  const totalPurchased = Number(vendor.total_purchased || 0);
  const totalPaid = Number(vendor.total_paid || 0);
  const remainingBalance = Number(vendor.remaining_balance || 0);

  // Validation: Edit Vendor
  const editNameError = getNameError(editName, 'Vendor name');
  const duplicateEditPhone = isValidPhone(editPhone) && vendors.some(
    v => v.phone === editPhone.trim() && String(v.id) !== String(vendor.id)
  );
  const editPhoneError =
    getPhoneError(editPhone) ||
    (duplicateEditPhone ? 'Another vendor already uses this phone number.' : '');
  const editCompanyError = getOptionalMinTextError(editCompany, 2, 'Company name');
  const isEditValid = Boolean(
    isValidName(editName) &&
    isValidPhone(editPhone) &&
    !duplicateEditPhone &&
    isValidOptionalMinText(editCompany, 2) &&
    editType
  );

  // Validation: Record Purchase
  const parsedPAmount = Number(pAmount);
  const parsedPartial = Number(pPartialAmount);
  const pDescError = getMinTextError(pDescription, 2, 'Description');
  const pAmountError = getAmountError(pAmount, { label: 'Purchase amount' });
  const isPurchaseValid = Boolean(
    pDate &&
    pDate <= todayStr &&
    isValidMinText(pDescription, 2) &&
    String(pAmount).trim() !== '' &&
    parsedPAmount > 0 &&
    pPayOption &&
    (pPayOption === 'CREDIT' ||
      (pPayOption === 'FULL' && Boolean(pMode) && (pAddToExpense === 'YES' || pAddToExpense === 'NO')) ||
      (pPayOption === 'PARTIAL' &&
        String(pPartialAmount).trim() !== '' &&
        parsedPartial > 0 &&
        parsedPartial < parsedPAmount &&
        Boolean(pMode) &&
        (pAddToExpense === 'YES' || pAddToExpense === 'NO')))
  );

  // Validation: Record Payment
  const parsedPayAmount = Number(payAmount);
  const payAmountError = getAmountError(payAmount, {
    max: remainingBalance,
    maxMessage: `Amount cannot exceed remaining payable (${formatCurrency(remainingBalance)}).`,
  });
  const isPayValid = Boolean(
    payDate &&
    payDate <= todayStr &&
    String(payAmount).trim() !== '' &&
    parsedPayAmount > 0 &&
    parsedPayAmount <= remainingBalance &&
    payMode &&
    (payAddToExpense === 'YES' || payAddToExpense === 'NO')
  );

  const openEditModal = () => {
    setEditName(vendor.name || '');
    setEditPhone(sanitizePhoneInput(vendor.phone || ''));
    setEditCompany(vendor.company_name || '');
    setEditType(vendor.vendor_type || '');
    setEditAddress(vendor.address || '');
    setEditNotes(vendor.notes || '');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!isEditValid || isSavingEdit) return;
    setIsSavingEdit(true);
    const res = await updateVendor(
      vendor.id,
      {
        name: editName.trim(),
        phone: editPhone.trim(),
        company_name: editCompany.trim(),
        vendor_type: editType,
        address: editAddress.trim(),
        notes: editNotes.trim(),
      },
      currentUser
    );
    setIsSavingEdit(false);
    if (res) setIsEditOpen(false);
  };

  const openPurchaseModal = () => {
    setPDate(todayStr);
    setPDescription('');
    setPAmount('');
    setPPayOption('');
    setPPartialAmount('');
    setPMode('');
    setPAddToExpense('');
    setPNote('');
    setIsPurchaseOpen(true);
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    if (!isPurchaseValid || isSavingPurchase) return;
    setIsSavingPurchase(true);

    const initialPaid =
      pPayOption === 'FULL'
        ? parsedPAmount
        : pPayOption === 'PARTIAL'
        ? parsedPartial
        : 0;

    const res = await addPurchase(
      {
        date: pDate,
        type: 'Supplier',
        vendor: vendor.id,
        supplier_name: vendor.name,
        description: pDescription.trim(),
        amount: parsedPAmount.toFixed(2),
        payment_mode: pPayOption === 'CREDIT' ? 'CREDIT' : pMode,
        initial_paid_amount: initialPaid.toFixed(2),
        add_to_expense: pPayOption === 'CREDIT' ? false : pAddToExpense === 'YES',
        note: pNote.trim(),
      },
      currentUser
    );
    setIsSavingPurchase(false);
    if (res) setIsPurchaseOpen(false);
  };

  const openPayModal = () => {
    setPayDate(todayStr);
    setPayAmount('');
    setPayMode('');
    setPayAddToExpense('');
    setPayNotes('');
    setIsPayOpen(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!isPayValid || isSavingPay) return;
    setIsSavingPay(true);
    const res = await addVendorPayment(
      {
        vendor: vendor.id,
        date: payDate,
        amount: parsedPayAmount.toFixed(2),
        payment_mode: payMode,
        add_to_expense: payAddToExpense === 'YES',
        notes: payNotes.trim(),
      },
      currentUser
    );
    setIsSavingPay(false);
    if (res) setIsPayOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isOwner) return;
    if (deleteTarget.type === 'purchase') {
      await deletePurchase(deleteTarget.id, currentUser);
    } else if (deleteTarget.type === 'payment') {
      await deleteVendorPayment(deleteTarget.id, currentUser);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Back Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <button
          onClick={() => navigate('/vendors')}
          className="flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Vendors</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openPurchaseModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-dark-border text-xs font-bold text-white transition-colors"
          >
            <Plus className="w-4 h-4 text-brand-primary" />
            <span>Record Purchase</span>
          </button>
          <button
            onClick={openPayModal}
            disabled={remainingBalance <= 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white text-xs font-bold font-heading shadow-lg shadow-green-500/20 transition-all"
          >
            <IndianRupee className="w-4 h-4" />
            <span>Pay Vendor</span>
          </button>
        </div>
      </div>

      {/* Two-column Profile + Ledger Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Vendor Profile Card */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-glass border border-dark-border rounded-2xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold font-heading text-white">{vendor.name}</h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                      vendor.is_active
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                        : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                    }`}
                  >
                    {vendor.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {vendor.vendor_type_name || 'Vendor'}
                </span>
              </div>

              {isOwner && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={openEditModal}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-dark-border transition-colors"
                    title="Edit Vendor"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setVendorActive(vendor.id, !vendor.is_active, currentUser)}
                    className={`p-2 rounded-xl border transition-colors ${
                      vendor.is_active
                        ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/25'
                        : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/25'
                    }`}
                    title={vendor.is_active ? 'Deactivate Vendor' : 'Activate Vendor'}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Contact Details */}
            <div className="space-y-2.5 text-xs text-gray-300 pt-3 border-t border-dark-border">
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-gray-500 shrink-0" />
                <span>{vendor.phone}</span>
              </div>
              {vendor.company_name && (
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-gray-500 shrink-0" />
                  <span>{vendor.company_name}</span>
                </div>
              )}
              {vendor.address && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-gray-500 shrink-0 mt-0.5" />
                  <span>{vendor.address}</span>
                </div>
              )}
              {vendor.notes && (
                <div className="flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-gray-500 shrink-0 mt-0.5" />
                  <span className="text-gray-400">{vendor.notes}</span>
                </div>
              )}
            </div>

            {/* Balance Summary */}
            <div className="space-y-2.5 pt-4 border-t border-dark-border">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Total Purchased</span>
                <span className="font-bold text-white">{formatCurrency(totalPurchased)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Total Paid</span>
                <span className="font-bold text-emerald-400">{formatCurrency(totalPaid)}</span>
              </div>
              <div
                className={`mt-2 p-3.5 rounded-xl border flex items-center justify-between ${
                  remainingBalance > 0
                    ? 'bg-rose-500/10 border-rose-500/25'
                    : 'bg-emerald-500/10 border-emerald-500/20'
                }`}
              >
                <span className={`text-[10px] uppercase font-bold tracking-wider ${remainingBalance > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                  Remaining Payable
                </span>
                <span className={`text-base font-bold font-heading ${remainingBalance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {formatCurrency(remainingBalance)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Tabbed History & Passbook */}
        <div className="lg:col-span-8 bg-glass border border-dark-border rounded-2xl p-4 sm:p-5 flex flex-col min-w-0">
          {/* Tabs */}
          <div className="flex border-b border-dark-border gap-4 sm:gap-5 mb-4 overflow-x-auto whitespace-nowrap">
            {[
              { id: 'purchases', label: `Purchase History (${vendorPurchases.length})`, icon: ShoppingBag },
              { id: 'payments', label: `Payment History (${paymentsList.length})`, icon: CreditCard },
              { id: 'passbook', label: 'Passbook / Statement', icon: BookOpen },
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 pb-3 text-xs font-bold font-heading transition-colors border-b-2 flex items-center gap-1.5 ${
                    activeTab === tab.id
                      ? 'border-brand-primary text-brand-primary'
                      : 'border-transparent text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Purchase History */}
          {activeTab === 'purchases' && (
            <div className="flex-1 flex flex-col justify-between">
              {vendorPurchases.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No purchases recorded for this vendor yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-dark-border text-[10px] uppercase tracking-wider text-gray-400">
                        <th className="py-2.5 pr-3">Date</th>
                        <th className="py-2.5 pr-3">Description</th>
                        <th className="py-2.5 pr-3 text-right">Total</th>
                        <th className="py-2.5 pr-3 text-right">Paid</th>
                        <th className="py-2.5 pr-3 text-right">Balance</th>
                        <th className="py-2.5 pr-3 text-center">Status</th>
                        {isOwner && <th className="py-2.5 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-border/60 text-xs">
                      {vendorPurchases.map(p => (
                        <tr key={p.id} className="hover:bg-white/3 transition-colors">
                          <td className="py-3 pr-3 text-gray-300 whitespace-nowrap">{p.date}</td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-white">{p.description}</p>
                            {p.note && <p className="text-[10px] text-gray-400 mt-0.5">{p.note}</p>}
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-white whitespace-nowrap">
                            {formatCurrency(p.amount)}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-emerald-400 whitespace-nowrap">
                            {formatCurrency(p.amount_paid)}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-rose-400 whitespace-nowrap">
                            {formatCurrency(p.remaining_amount)}
                          </td>
                          <td className="py-3 pr-3 text-center whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.payment_status === 'PAID'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : p.payment_status === 'PARTIAL'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {p.payment_status}
                            </span>
                          </td>
                          {isOwner && (
                            <td className="py-3 text-right">
                              <button
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'purchase',
                                    id: p.id,
                                    label: `${p.description} (${formatCurrency(p.amount)})`,
                                  })
                                }
                                className="p-1 text-gray-400 hover:text-brand-danger hover:bg-brand-danger/15 rounded transition-colors"
                                title="Delete Purchase"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Bottom Divider Total */}
              <div className="mt-4 pt-3 border-t-2 border-dark-border flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Total Purchased Summary
                </span>
                <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs">
                  <span>
                    Total: <strong className="text-white">{formatCurrency(totalPurchased)}</strong>
                  </span>
                  <span>
                    Paid: <strong className="text-emerald-400">{formatCurrency(totalPaid)}</strong>
                  </span>
                  <span>
                    Pending: <strong className="text-rose-400">{formatCurrency(remainingBalance)}</strong>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Payment History */}
          {activeTab === 'payments' && (
            <div className="flex-1 flex flex-col justify-between">
              {paymentsList.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No payments recorded to this vendor yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-dark-border text-[10px] uppercase tracking-wider text-gray-400">
                        <th className="py-2.5 pr-3">Date</th>
                        <th className="py-2.5 pr-3">Payment Mode</th>
                        <th className="py-2.5 pr-3">Expense Log</th>
                        <th className="py-2.5 pr-3">Notes</th>
                        <th className="py-2.5 pr-3 text-right">Amount Paid</th>
                        {isOwner && <th className="py-2.5 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-border/60 text-xs">
                      {paymentsList.map(pay => (
                        <tr key={pay.id} className="hover:bg-white/3 transition-colors">
                          <td className="py-3 pr-3 text-gray-300 whitespace-nowrap">{pay.date}</td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                pay.payment_mode === 'CASH'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : pay.payment_mode === 'GPAY'
                                  ? 'bg-blue-500/15 text-blue-400'
                                  : 'bg-purple-500/15 text-purple-400'
                              }`}
                            >
                              {PAYMENT_MODE_LABELS[pay.payment_mode] || pay.payment_mode}
                            </span>
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <span className={`text-[10px] font-semibold ${pay.add_to_expense ? 'text-amber-400' : 'text-gray-400'}`}>
                              {pay.add_to_expense ? 'In Expenses' : 'Ledger Only'}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-gray-300">{pay.notes || '—'}</td>
                          <td className="py-3 pr-3 text-right font-bold text-emerald-400 whitespace-nowrap">
                            {formatCurrency(pay.amount)}
                          </td>
                          {isOwner && (
                            <td className="py-3 text-right">
                              <button
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'payment',
                                    id: pay.id,
                                    label: `Payment of ${formatCurrency(pay.amount)} on ${pay.date}`,
                                  })
                                }
                                className="p-1 text-gray-400 hover:text-brand-danger hover:bg-brand-danger/15 rounded transition-colors"
                                title="Delete Payment"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Bottom Divider Line with Total Paid & Remaining Payable */}
              <div className="mt-4 pt-3 border-t-2 border-dark-border space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400 font-semibold uppercase tracking-wider">Total Paid to Vendor</span>
                  <span className="font-bold text-emerald-400 text-sm">{formatCurrency(totalPaid)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-rose-300 font-bold uppercase tracking-wider">Total Remaining Payable</span>
                  <span className={`font-bold font-heading text-base ${remainingBalance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {formatCurrency(remainingBalance)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Passbook / Statement */}
          {activeTab === 'passbook' && (
            <div className="flex-1 flex flex-col justify-between">
              {passbookRows.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No statement entries yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-dark-border text-[10px] uppercase tracking-wider text-gray-400">
                        <th className="py-2.5 pr-3">Date</th>
                        <th className="py-2.5 pr-3">Particulars</th>
                        <th className="py-2.5 pr-3 text-right">Purchased (+)</th>
                        <th className="py-2.5 pr-3 text-right">Paid (-)</th>
                        <th className="py-2.5 text-right">Running Payable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-border/60 text-xs">
                      {passbookRows.map(row => (
                        <tr key={row.id} className="hover:bg-white/3 transition-colors">
                          <td className="py-3 pr-3 text-gray-300 whitespace-nowrap">{row.date}</td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-white">{row.particulars}</p>
                            {row.subtext && <p className="text-[10px] text-gray-400 mt-0.5">{row.subtext}</p>}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-amber-400 whitespace-nowrap">
                            {row.purchased > 0 ? formatCurrency(row.purchased) : '—'}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold text-emerald-400 whitespace-nowrap">
                            {row.paid > 0 ? formatCurrency(row.paid) : '—'}
                          </td>
                          <td className="py-3 text-right font-bold text-white whitespace-nowrap">
                            {formatCurrency(row.runningBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 pt-3 border-t-2 border-dark-border flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-gray-300">Closing Payable Balance</span>
                <span className={`text-base font-bold font-heading ${remainingBalance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {formatCurrency(remainingBalance)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Vendor Modal */}
      <EntryFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Edit Vendor — ${vendor.name}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Vendor Name *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${editNameError ? 'border border-rose-500/60' : ''}`}
              />
              {editNameError && <p className="text-[10px] text-rose-400 mt-1">{editNameError}</p>}
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Phone Number (10 digits) *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={editPhone}
                onChange={(e) => setEditPhone(sanitizePhoneInput(e.target.value))}
                placeholder="9876543210"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${editPhoneError ? 'border border-rose-500/60' : ''}`}
              />
              {editPhoneError && <p className="text-[10px] text-rose-400 mt-1">{editPhoneError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Vendor Type *
              </label>
              <select
                required
                value={editType}
                onChange={(e) => setEditType(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  Select vendor type...
                </option>
                {vendorTypes.map(vt => (
                  <option key={vt.id} value={vt.id} className="bg-slate-900 text-white">
                    {vt.name}
                  </option>
                ))}
              </select>
              {vendorTypes.length === 0 && (
                <p className="text-[11px] text-amber-400 mt-1">
                  No vendor types configured. Add them in Super Admin under System Defaults &amp; Config.
                </p>
              )}
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Company Name (Optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={editCompany}
                onChange={(e) => setEditCompany(e.target.value)}
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${editCompanyError ? 'border border-rose-500/60' : ''}`}
              />
              {editCompanyError && <p className="text-[10px] text-rose-400 mt-1">{editCompanyError}</p>}
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Address (Optional)
            </label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isEditValid || isSavingEdit}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Record Purchase Modal */}
      <EntryFormModal
        isOpen={isPurchaseOpen}
        onClose={() => setIsPurchaseOpen(false)}
        title={`Record Purchase — ${vendor.name}`}
      >
        <form onSubmit={handlePurchaseSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                required
                max={todayStr}
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Total Purchase Amount (₹) *
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={pAmount}
                onChange={(e) => setPAmount(e.target.value)}
                placeholder="e.g. 5000"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${pAmountError ? 'border border-rose-500/60' : ''}`}
              />
              {pAmountError && <p className="text-[10px] text-rose-400 mt-1">{pAmountError}</p>}
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Items / Description *
            </label>
            <input
              type="text"
              required
              value={pDescription}
              onChange={(e) => setPDescription(e.target.value)}
              placeholder="e.g. 20 boxes milk packets, spices stock"
              className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${pDescError ? 'border border-rose-500/60' : ''}`}
            />
            {pDescError && <p className="text-[10px] text-rose-400 mt-1">{pDescError}</p>}
          </div>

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
                    setPPayOption(opt.value);
                    if (opt.value !== 'PARTIAL') setPPartialAmount('');
                    if (opt.value === 'CREDIT') {
                      setPMode('');
                      setPAddToExpense('');
                    }
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    pPayOption === opt.value
                      ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                      : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {pPayOption === 'PARTIAL' && (
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Amount Paid Now (₹) *
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                max={parsedPAmount > 0 ? parsedPAmount - 0.01 : undefined}
                value={pPartialAmount}
                onChange={(e) => setPPartialAmount(e.target.value)}
                placeholder="Enter upfront paid amount"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
              {parsedPAmount > 0 && parsedPartial > 0 && parsedPartial < parsedPAmount && (
                <p className="text-[11px] text-amber-400 mt-1">
                  Remaining added to vendor credit: {formatCurrency(parsedPAmount - parsedPartial)}
                </p>
              )}
              {parsedPAmount > 0 && parsedPartial >= parsedPAmount && (
                <p className="text-[11px] text-rose-400 mt-1">
                  For full payment, choose &quot;Full Paid&quot; instead.
                </p>
              )}
            </div>
          )}

          {(pPayOption === 'FULL' || pPayOption === 'PARTIAL') && (
            <>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                  Payment Mode *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PAYMENT_MODES.map(mode => (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => setPMode(mode.value)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                        pMode === mode.value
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
                      onClick={() => setPAddToExpense(opt.value)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                        pAddToExpense === opt.value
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

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Internal Note (Optional)
            </label>
            <textarea
              value={pNote}
              onChange={(e) => setPNote(e.target.value)}
              placeholder="Invoice number, remarks..."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsPurchaseOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isPurchaseValid || isSavingPurchase}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingPurchase ? 'Saving...' : 'Save Purchase'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Pay Vendor Modal */}
      <EntryFormModal
        isOpen={isPayOpen}
        onClose={() => setIsPayOpen(false)}
        title={`Pay Vendor — ${vendor.name}`}
      >
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between">
            <span className="text-xs text-rose-300 font-semibold">Remaining Payable</span>
            <span className="text-base font-bold font-heading text-rose-400">
              {formatCurrency(remainingBalance)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Payment Date *
              </label>
              <input
                type="date"
                required
                max={todayStr}
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] uppercase font-semibold text-gray-400">
                  Amount (₹) *
                </label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(remainingBalance.toFixed(2)))}
                  className="text-[10px] font-bold text-brand-primary hover:underline"
                >
                  Pay Full
                </button>
              </div>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                max={remainingBalance}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder={`Max ${remainingBalance.toFixed(2)}`}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              />
            </div>
          </div>

          {payAmountError && (
            <p className="text-[11px] text-rose-400">{payAmountError}</p>
          )}

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Payment Mode *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PAYMENT_MODES.map(mode => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setPayMode(mode.value)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                    payMode === mode.value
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
              Add to Daily Expense? *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { value: 'YES', label: 'Yes — Add to Expense' },
                { value: 'NO', label: 'No — Ledger Only' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPayAddToExpense(opt.value)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                    payAddToExpense === opt.value
                      ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                      : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-gray-500 mt-1">
              All vendor payments always record in Vendor Ledger &amp; Cash Flow Ledger. Choose Yes to also list in Daily Expenses.
            </p>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="e.g. Partial settlement, UPI ref, cash handed over"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsPayOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isPayValid || isSavingPay}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingPay ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={deleteTarget?.type === 'purchase' ? 'Delete Purchase Entry' : 'Delete Vendor Payment'}
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.label}"? This will immediately recalculate the vendor balance and cash ledger.`
            : ''
        }
      />
    </div>
  );
};

export default VendorDetail;
