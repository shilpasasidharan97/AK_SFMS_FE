import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { usePartiesStore } from '../store/partiesStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { getTodayLocalStr } from '../utils/dateUtils';
import {
  sanitizePhoneInput,
  getPhoneError,
  isValidPhone,
  getNameError,
  isValidName,
  getMinTextError,
  isValidMinText,
  getAmountError,
} from '../utils/validators';
import {
  Plus,
  Search,
  UserRound,
  Phone,
  MapPin,
  Edit3,
  IndianRupee,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Wallet,
  ShoppingBag,
} from 'lucide-react';

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash Drawer' },
  { value: 'GPAY', label: 'GPay / UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
];

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const Customers = () => {
  const navigate = useNavigate();
  const currentUser = useAuthStore(state => state.currentUser);
  const { customers, addCustomer, updateCustomer, addCustomerSale, addCustomerPayment } = usePartiesStore();

  const isOwner = currentUser?.role === 'OWNER';
  const todayStr = getTodayLocalStr();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // ALL, DUE, SETTLED

  // Add / Edit Customer Modal state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);

  // Quick Add Sale Modal state
  const [saleTargetCustomer, setSaleTargetCustomer] = useState(null);
  const [sDate, setSDate] = useState(todayStr);
  const [sDescription, setSDescription] = useState('');
  const [sAmount, setSAmount] = useState('');
  const [sPayOption, setSPayOption] = useState(''); // FULL | PARTIAL | CREDIT
  const [sPartialAmount, setSPartialAmount] = useState('');
  const [sMode, setSMode] = useState('');
  const [sIncludeLedger, setSIncludeLedger] = useState(false);
  const [sNotes, setSNotes] = useState('');
  const [isSavingSale, setIsSavingSale] = useState(false);

  // Quick Receive Payment Modal state
  const [payTargetCustomer, setPayTargetCustomer] = useState(null);
  const [payDate, setPayDate] = useState(todayStr);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [isSavingPay, setIsSavingPay] = useState(false);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalCount = customers.length;
    const activeCount = customers.filter(c => c.is_active).length;
    const dueCustomersCount = customers.filter(c => Number(c.remaining_balance || 0) > 0).length;
    const totalReceivable = customers.reduce((acc, c) => acc + Number(c.remaining_balance || 0), 0);
    return { totalCount, activeCount, dueCustomersCount, totalReceivable };
  }, [customers]);

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      const balance = Number(c.remaining_balance || 0);
      if (filterMode === 'DUE' && balance <= 0) return false;
      if (filterMode === 'SETTLED' && balance > 0) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [customers, filterMode, searchQuery]);

  // Customer form validation
  const nameError = getNameError(name, 'Customer name');
  const duplicateCustomerPhone = useMemo(() => {
    const cleaned = phone.trim();
    if (!isValidPhone(cleaned)) return false;
    return customers.some(
      c => c.phone === cleaned && (!editingCustomer || String(c.id) !== String(editingCustomer.id))
    );
  }, [customers, phone, editingCustomer]);
  const phoneError =
    getPhoneError(phone) ||
    (duplicateCustomerPhone ? 'A customer with this phone number already exists.' : '');

  const isCustomerFormValid = Boolean(
    isValidName(name) &&
    isValidPhone(phone) &&
    !duplicateCustomerPhone
  );

  // Quick Sale validation
  const parsedSAmount = Number(sAmount);
  const parsedSPartial = Number(sPartialAmount);
  const sDescError = getMinTextError(sDescription, 2, 'Items / Description');
  const sAmountError = getAmountError(sAmount, { label: 'Purchase amount' });
  const isSaleFormValid = Boolean(
    saleTargetCustomer &&
    sDate &&
    sDate <= todayStr &&
    isValidMinText(sDescription, 2) &&
    String(sAmount).trim() !== '' &&
    parsedSAmount > 0 &&
    sPayOption &&
    (sPayOption === 'CREDIT' ||
      (sPayOption === 'FULL' && Boolean(sMode)) ||
      (sPayOption === 'PARTIAL' &&
        String(sPartialAmount).trim() !== '' &&
        parsedSPartial > 0 &&
        parsedSPartial < parsedSAmount &&
        Boolean(sMode)))
  );

  // Quick Pay validation
  const payMax = Number(payTargetCustomer?.remaining_balance || 0);
  const parsedPayAmount = Number(payAmount);
  const payAmountError = getAmountError(payAmount, {
    max: payMax,
    maxMessage: `Amount cannot exceed customer due balance (${formatCurrency(payMax)}).`,
  });
  const isPayFormValid = Boolean(
    payTargetCustomer &&
    payDate &&
    payDate <= todayStr &&
    String(payAmount).trim() !== '' &&
    parsedPayAmount > 0 &&
    parsedPayAmount <= payMax &&
    payMode
  );

  const openAddCustomerModal = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setIsCustomerModalOpen(true);
  };

  const openEditCustomerModal = (e, customer) => {
    e.stopPropagation();
    setEditingCustomer(customer);
    setName(customer.name || '');
    setPhone(sanitizePhoneInput(customer.phone || ''));
    setAddress(customer.address || '');
    setNotes(customer.notes || '');
    setIsCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!isCustomerFormValid || isSavingCustomer) return;
    setIsSavingCustomer(true);
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
    };
    const res = editingCustomer
      ? await updateCustomer(editingCustomer.id, payload, currentUser)
      : await addCustomer(payload, currentUser);
    setIsSavingCustomer(false);
    if (res) {
      setIsCustomerModalOpen(false);
    }
  };

  const openQuickSaleModal = (e, customer) => {
    e.stopPropagation();
    setSaleTargetCustomer(customer);
    setSDate(todayStr);
    setSDescription('');
    setSAmount('');
    setSPayOption('');
    setSPartialAmount('');
    setSMode('');
    setSIncludeLedger(false);
    setSNotes('');
  };

  const handleSaleSubmit = async (e) => {
    e.preventDefault();
    if (!isSaleFormValid || isSavingSale) return;
    setIsSavingSale(true);

    const initialPaid =
      sPayOption === 'FULL'
        ? parsedSAmount
        : sPayOption === 'PARTIAL'
        ? parsedSPartial
        : 0;

    const res = await addCustomerSale(
      {
        customer: saleTargetCustomer.id,
        date: sDate,
        description: sDescription.trim(),
        total_amount: parsedSAmount.toFixed(2),
        payment_mode: sPayOption === 'CREDIT' ? 'CREDIT' : sMode,
        initial_paid_amount: initialPaid.toFixed(2),
        include_in_ledger: sPayOption === 'CREDIT' ? false : sIncludeLedger,
        notes: sNotes.trim(),
      },
      currentUser
    );
    setIsSavingSale(false);
    if (res) {
      setSaleTargetCustomer(null);
    }
  };

  const openQuickPayModal = (e, customer) => {
    e.stopPropagation();
    setPayTargetCustomer(customer);
    setPayDate(todayStr);
    setPayAmount('');
    setPayMode('');
    setPayNotes('');
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!isPayFormValid || isSavingPay) return;
    setIsSavingPay(true);
    const res = await addCustomerPayment(
      {
        customer: payTargetCustomer.id,
        date: payDate,
        amount: parsedPayAmount.toFixed(2),
        payment_mode: payMode,
        include_in_ledger: true,
        notes: payNotes.trim(),
      },
      currentUser
    );
    setIsSavingPay(false);
    if (res) {
      setPayTargetCustomer(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Customers & Credit Ledger</h1>
          <p className="text-xs text-gray-400 mt-1">
            Manage shop customers, credit purchases, partial payments, and remaining receivable balances.
          </p>
        </div>
        <button
          onClick={openAddCustomerModal}
          className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Customers</p>
            <p className="text-2xl font-bold font-heading text-white mt-1">{metrics.totalCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
            <UserRound className="w-5 h-5 text-brand-primary" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Active Customers</p>
            <p className="text-2xl font-bold font-heading text-emerald-400 mt-1">{metrics.activeCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">With Credit Due</p>
            <p className="text-2xl font-bold font-heading text-amber-400 mt-1">{metrics.dueCustomersCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-glass border border-amber-500/25 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">Total Receivable Due</p>
            <p className="text-2xl font-bold font-heading text-amber-400 mt-1">
              {formatCurrency(metrics.totalReceivable)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-glass border border-dark-border rounded-2xl p-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer name, phone, or address..."
            className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-3 py-2 text-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All (${customers.length})` },
            { id: 'DUE', label: `Balance Due (${metrics.dueCustomersCount})` },
            { id: 'SETTLED', label: `Settled (${customers.length - metrics.dueCustomersCount})` },
          ].map(pill => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilterMode(pill.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filterMode === pill.id
                  ? 'bg-brand-primary/20 text-brand-primary border border-brand-primary/30'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Cards Grid */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-glass border border-dark-border rounded-2xl p-12 text-center">
          <UserRound className="w-10 h-10 text-gray-500 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-white font-heading">No customers found</h3>
          <p className="text-xs text-gray-400 mt-1">
            {customers.length === 0
              ? 'Add your first credit customer to start tracking purchases, partial payments, and dues.'
              : 'Try adjusting your search query or filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCustomers.map(customer => {
            const balance = Number(customer.remaining_balance || 0);
            const totalPurchased = Number(customer.total_purchased || 0);
            const totalPaid = Number(customer.total_paid || 0);
            const hasDue = balance > 0;

            return (
              <div
                key={customer.id}
                onClick={() => navigate(`/customers/${customer.id}`)}
                className="bg-glass border border-dark-border hover:border-brand-primary/40 rounded-2xl p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold font-heading text-white truncate group-hover:text-brand-primary transition-colors">
                          {customer.name}
                        </h3>
                        {!customer.is_active && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-gray-500/20 text-gray-400">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-1">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                        <span>{customer.phone}</span>
                      </div>
                      {customer.address && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                          <span className="truncate">{customer.address}</span>
                        </div>
                      )}
                    </div>

                    {isOwner && (
                      <button
                        type="button"
                        onClick={(e) => openEditCustomerModal(e, customer)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                        title="Edit Customer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Financial Summary */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-dark-border text-xs">
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-semibold">Total Purchased</p>
                      <p className="font-bold text-gray-200 mt-0.5">{formatCurrency(totalPurchased)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-semibold">Total Paid</p>
                      <p className="font-bold text-emerald-400 mt-0.5">{formatCurrency(totalPaid)}</p>
                    </div>
                  </div>

                  {/* Balance Highlight */}
                  <div
                    className={`mt-3 rounded-xl px-3 py-2.5 border flex items-center justify-between ${
                      hasDue
                        ? 'bg-amber-500/10 border-amber-500/25'
                        : 'bg-emerald-500/10 border-emerald-500/20'
                    }`}
                  >
                    <span className={`text-[10px] uppercase font-bold tracking-wider ${hasDue ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {hasDue ? 'Credit Balance Due' : 'Account Settled'}
                    </span>
                    <span className={`text-sm font-bold font-heading ${hasDue ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {formatCurrency(balance)}
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 pt-3 border-t border-dark-border flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => openQuickSaleModal(e, customer)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 border border-dark-border text-[11px] font-bold transition-colors"
                    >
                      <ShoppingBag className="w-3 h-3 text-brand-primary" />
                      <span>+ Sale</span>
                    </button>
                    {hasDue && (
                      <button
                        type="button"
                        onClick={(e) => openQuickPayModal(e, customer)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-primary/15 hover:bg-brand-primary/25 text-brand-primary border border-brand-primary/30 text-[11px] font-bold transition-colors"
                      >
                        <IndianRupee className="w-3 h-3" />
                        <span>Receive</span>
                      </button>
                    )}
                  </div>

                  <span className="flex items-center gap-1 text-xs font-semibold text-gray-400 group-hover:text-white transition-colors">
                    <span>Ledger</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      <EntryFormModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        title={editingCustomer ? `Edit Customer — ${editingCustomer.name}` : 'Add New Customer'}
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Customer Name *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Nair"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${nameError ? 'border border-rose-500/60' : ''}`}
              />
              {nameError && <p className="text-[10px] text-rose-400 mt-1">{nameError}</p>}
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
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                placeholder="9876543210"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${phoneError ? 'border border-rose-500/60' : ''}`}
              />
              {phoneError && <p className="text-[10px] text-rose-400 mt-1">{phoneError}</p>}
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Address (Optional)
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / street / locality"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Credit limit reminders, settlement preference, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isCustomerFormValid || isSavingCustomer}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingCustomer ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Quick Record Purchase Modal */}
      <EntryFormModal
        isOpen={!!saleTargetCustomer}
        onClose={() => setSaleTargetCustomer(null)}
        title={saleTargetCustomer ? `Record Purchase — ${saleTargetCustomer.name}` : 'Record Purchase'}
      >
        {saleTargetCustomer && (
          <form onSubmit={handleSaleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  max={todayStr}
                  value={sDate}
                  onChange={(e) => setSDate(e.target.value)}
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
                  value={sAmount}
                  onChange={(e) => setSAmount(e.target.value)}
                  placeholder="e.g. 1250"
                  className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${sAmountError ? 'border border-rose-500/60' : ''}`}
                />
                {sAmountError && <p className="text-[10px] text-rose-400 mt-1">{sAmountError}</p>}
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Items / Purchase Details *
              </label>
              <input
                type="text"
                required
                value={sDescription}
                onChange={(e) => setSDescription(e.target.value)}
                placeholder="e.g. 5kg rice, 2L cooking oil, groceries"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${sDescError ? 'border border-rose-500/60' : ''}`}
              />
              {sDescError && <p className="text-[10px] text-rose-400 mt-1">{sDescError}</p>}
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Payment Option *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { value: 'CREDIT', label: 'Full Credit' },
                  { value: 'PARTIAL', label: 'Partial Paid' },
                  { value: 'FULL', label: 'Full Paid' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSPayOption(opt.value);
                      if (opt.value !== 'PARTIAL') setSPartialAmount('');
                      if (opt.value === 'CREDIT') setSMode('');
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      sPayOption === opt.value
                        ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                        : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {sPayOption === 'PARTIAL' && (
              <div>
                <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                  Amount Paid Now (₹) *
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  max={parsedSAmount > 0 ? parsedSAmount - 0.01 : undefined}
                  value={sPartialAmount}
                  onChange={(e) => setSPartialAmount(e.target.value)}
                  placeholder="Enter upfront paid amount"
                  className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
                />
                {parsedSAmount > 0 && parsedSPartial > 0 && parsedSPartial < parsedSAmount && (
                  <p className="text-[11px] text-amber-400 mt-1">
                    Remaining added to customer credit: {formatCurrency(parsedSAmount - parsedSPartial)}
                  </p>
                )}
                {parsedSAmount > 0 && parsedSPartial >= parsedSAmount && (
                  <p className="text-[11px] text-rose-400 mt-1">
                    For full payment, choose &quot;Full Paid&quot; instead.
                  </p>
                )}
              </div>
            )}

            {(sPayOption === 'FULL' || sPayOption === 'PARTIAL') && (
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
                        onClick={() => setSMode(mode.value)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                          sMode === mode.value
                            ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/35'
                            : 'bg-white/3 border-dark-border text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/3 border border-dark-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sIncludeLedger}
                    onChange={(e) => setSIncludeLedger(e.target.checked)}
                    className="mt-0.5 rounded border-gray-600 text-brand-primary focus:ring-brand-primary"
                  />
                  <span className="text-[11px] text-gray-300 leading-snug">
                    Also add upfront payment to Cash Flow Ledger
                    <span className="block text-[10px] text-gray-500 mt-0.5">
                      Leave unchecked if today&apos;s counter cash/GPay is already counted in Daily Billing.
                    </span>
                  </span>
                </label>
              </>
            )}

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Notes (Optional)
              </label>
              <textarea
                value={sNotes}
                onChange={(e) => setSNotes(e.target.value)}
                placeholder="Bill reference, promised payment date..."
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
              <button
                type="button"
                onClick={() => setSaleTargetCustomer(null)}
                className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isSaleFormValid || isSavingSale}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {isSavingSale ? 'Saving...' : 'Save Purchase'}
              </button>
            </div>
          </form>
        )}
      </EntryFormModal>

      {/* Quick Receive Payment Modal */}
      <EntryFormModal
        isOpen={!!payTargetCustomer}
        onClose={() => setPayTargetCustomer(null)}
        title={payTargetCustomer ? `Receive Payment — ${payTargetCustomer.name}` : 'Receive Payment'}
      >
        {payTargetCustomer && (
          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
              <span className="text-xs text-amber-300 font-semibold">Current Credit Balance Due</span>
              <span className="text-base font-bold font-heading text-amber-400">
                {formatCurrency(payTargetCustomer.remaining_balance)}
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
                    Amount Received (₹) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(payMax.toFixed(2)))}
                    className="text-[10px] font-bold text-brand-primary hover:underline"
                  >
                    Full Due
                  </button>
                </div>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  max={payMax}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`Max ${payMax.toFixed(2)}`}
                  className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${payAmountError ? 'border border-rose-500/60' : ''}`}
                />
              </div>
            </div>

            {payAmountError && <p className="text-[11px] text-rose-400">{payAmountError}</p>}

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
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all border ${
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
                Notes (Optional)
              </label>
              <textarea
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g. Partial credit settlement, UPI ref"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
              />
            </div>

            <p className="text-[10px] text-emerald-400/90 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
              This credit recovery payment will automatically be added to the Cash Flow Ledger under Customer Receipts (+).
            </p>

            <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
              <button
                type="button"
                onClick={() => setPayTargetCustomer(null)}
                className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isPayFormValid || isSavingPay}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {isSavingPay ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </form>
        )}
      </EntryFormModal>
    </div>
  );
};

export default Customers;
