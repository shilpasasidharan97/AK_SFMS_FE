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
  getOptionalMinTextError,
  isValidOptionalMinText,
  getAmountError,
} from '../utils/validators';
import {
  Plus,
  Search,
  Truck,
  Phone,
  Building2,
  Edit3,
  IndianRupee,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Wallet,
} from 'lucide-react';

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash Drawer' },
  { value: 'GPAY', label: 'GPay / UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout' },
];

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const Vendors = () => {
  const navigate = useNavigate();
  const currentUser = useAuthStore(state => state.currentUser);
  const { vendors, vendorTypes, addVendor, updateVendor, addVendorPayment } = usePartiesStore();

  const isOwner = currentUser?.role === 'OWNER';
  const todayStr = getTodayLocalStr();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // ALL, DUE, SETTLED

  // Add / Edit Vendor Modal state
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [vendorType, setVendorType] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isSavingVendor, setIsSavingVendor] = useState(false);

  // Quick Pay Modal state
  const [payTargetVendor, setPayTargetVendor] = useState(null);
  const [payDate, setPayDate] = useState(todayStr);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payAddToExpense, setPayAddToExpense] = useState(''); // 'YES' | 'NO' | ''
  const [payNotes, setPayNotes] = useState('');
  const [isPaying, setIsPaying] = useState(false);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalCount = vendors.length;
    const activeCount = vendors.filter(v => v.is_active).length;
    const dueVendorsCount = vendors.filter(v => Number(v.remaining_balance || 0) > 0).length;
    const totalPayable = vendors.reduce((acc, v) => acc + Number(v.remaining_balance || 0), 0);
    return { totalCount, activeCount, dueVendorsCount, totalPayable };
  }, [vendors]);

  // Filtered vendors list
  const filteredVendors = useMemo(() => {
    return vendors.filter(v => {
      const balance = Number(v.remaining_balance || 0);
      if (filterMode === 'DUE' && balance <= 0) return false;
      if (filterMode === 'SETTLED' && balance > 0) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (v.name || '').toLowerCase().includes(q) ||
        (v.company_name || '').toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q) ||
        (v.vendor_type_name || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, filterMode, searchQuery]);

  // Form validation
  const nameError = getNameError(name, 'Vendor name');
  const duplicateVendorPhone = useMemo(() => {
    const cleaned = phone.trim();
    if (!isValidPhone(cleaned)) return false;
    return vendors.some(
      v => v.phone === cleaned && (!editingVendor || String(v.id) !== String(editingVendor.id))
    );
  }, [vendors, phone, editingVendor]);
  const phoneError =
    getPhoneError(phone) ||
    (duplicateVendorPhone ? 'A vendor with this phone number already exists.' : '');
  const companyError = getOptionalMinTextError(companyName, 2, 'Company name');

  const isVendorFormValid = Boolean(
    isValidName(name) &&
    isValidPhone(phone) &&
    !duplicateVendorPhone &&
    isValidOptionalMinText(companyName, 2) &&
    vendorType
  );

  const payMax = Number(payTargetVendor?.remaining_balance || 0);
  const parsedPayAmount = Number(payAmount);
  const payAmountError = getAmountError(payAmount, {
    max: payMax,
    maxMessage: `Amount cannot exceed remaining payable (${formatCurrency(payMax)}).`,
  });
  const isPayFormValid = Boolean(
    payTargetVendor &&
    payDate &&
    payDate <= todayStr &&
    String(payAmount).trim() !== '' &&
    parsedPayAmount > 0 &&
    parsedPayAmount <= payMax &&
    payMode &&
    (payAddToExpense === 'YES' || payAddToExpense === 'NO')
  );

  const openAddVendorModal = () => {
    setEditingVendor(null);
    setName('');
    setPhone('');
    setCompanyName('');
    setVendorType('');
    setAddress('');
    setNotes('');
    setIsVendorModalOpen(true);
  };

  const openEditVendorModal = (e, vendor) => {
    e.stopPropagation();
    setEditingVendor(vendor);
    setName(vendor.name || '');
    setPhone(sanitizePhoneInput(vendor.phone || ''));
    setCompanyName(vendor.company_name || '');
    setVendorType(vendor.vendor_type || '');
    setAddress(vendor.address || '');
    setNotes(vendor.notes || '');
    setIsVendorModalOpen(true);
  };

  const handleSaveVendor = async (e) => {
    e.preventDefault();
    if (!isVendorFormValid || isSavingVendor) return;
    setIsSavingVendor(true);
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      company_name: companyName.trim(),
      vendor_type: vendorType,
      address: address.trim(),
      notes: notes.trim(),
    };
    const res = editingVendor
      ? await updateVendor(editingVendor.id, payload, currentUser)
      : await addVendor(payload, currentUser);
    setIsSavingVendor(false);
    if (res) {
      setIsVendorModalOpen(false);
    }
  };

  const openQuickPayModal = (e, vendor) => {
    e.stopPropagation();
    setPayTargetVendor(vendor);
    setPayDate(todayStr);
    setPayAmount('');
    setPayMode('');
    setPayAddToExpense('');
    setPayNotes('');
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!isPayFormValid || isPaying) return;
    setIsPaying(true);
    const res = await addVendorPayment(
      {
        vendor: payTargetVendor.id,
        date: payDate,
        amount: Number(payAmount).toFixed(2),
        payment_mode: payMode,
        add_to_expense: payAddToExpense === 'YES',
        notes: payNotes.trim(),
      },
      currentUser
    );
    setIsPaying(false);
    if (res) {
      setPayTargetVendor(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Vendors & Suppliers</h1>
          <p className="text-xs text-gray-400 mt-1">
            Track suppliers, wholesalers, market vendors, credit purchases, and pending payables.
          </p>
        </div>
        <button
          onClick={openAddVendorModal}
          className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Vendor</span>
        </button>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Total Vendors</p>
            <p className="text-2xl font-bold font-heading text-white mt-1">{metrics.totalCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
            <Truck className="w-5 h-5 text-brand-primary" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Active Vendors</p>
            <p className="text-2xl font-bold font-heading text-emerald-400 mt-1">{metrics.activeCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
        </div>

        <div className="bg-glass border border-dark-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Vendors With Due</p>
            <p className="text-2xl font-bold font-heading text-amber-400 mt-1">{metrics.dueVendorsCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-glass border border-rose-500/25 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-rose-300">Total Payable Due</p>
            <p className="text-2xl font-bold font-heading text-rose-400 mt-1">
              {formatCurrency(metrics.totalPayable)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-rose-400" />
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-glass border border-dark-border rounded-2xl p-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by vendor name, company, phone, or type..."
            className="w-full text-xs bg-glass-input rounded-xl pl-9 pr-3 py-2 text-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `All (${vendors.length})` },
            { id: 'DUE', label: `Payable Due (${metrics.dueVendorsCount})` },
            { id: 'SETTLED', label: `Settled (${vendors.length - metrics.dueVendorsCount})` },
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

      {/* Vendor Cards Grid */}
      {filteredVendors.length === 0 ? (
        <div className="bg-glass border border-dark-border rounded-2xl p-12 text-center">
          <Truck className="w-10 h-10 text-gray-500 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-white font-heading">No vendors found</h3>
          <p className="text-xs text-gray-400 mt-1">
            {vendors.length === 0
              ? 'Add your first supplier, wholesaler, or market vendor to start tracking purchases and payables.'
              : 'Try adjusting your search query or filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVendors.map(vendor => {
            const balance = Number(vendor.remaining_balance || 0);
            const totalPurchased = Number(vendor.total_purchased || 0);
            const totalPaid = Number(vendor.total_paid || 0);
            const hasDue = balance > 0;

            return (
              <div
                key={vendor.id}
                onClick={() => navigate(`/vendors/${vendor.id}`)}
                className="bg-glass border border-dark-border hover:border-brand-primary/40 rounded-2xl p-5 cursor-pointer transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold font-heading text-white truncate group-hover:text-brand-primary transition-colors">
                          {vendor.name}
                        </h3>
                        {!vendor.is_active && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-gray-500/20 text-gray-400">
                            Inactive
                          </span>
                        )}
                      </div>
                      {vendor.company_name && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-1">
                          <Building2 className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                          <span className="truncate">{vendor.company_name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-1">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-gray-500" />
                        <span>{vendor.phone}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {vendor.vendor_type_name || 'Vendor'}
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={(e) => openEditVendorModal(e, vendor)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                          title="Edit Vendor"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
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

                  {/* Payable Due Highlight */}
                  <div
                    className={`mt-3 rounded-xl px-3 py-2.5 border flex items-center justify-between ${
                      hasDue
                        ? 'bg-rose-500/10 border-rose-500/25'
                        : 'bg-emerald-500/10 border-emerald-500/20'
                    }`}
                  >
                    <span className={`text-[10px] uppercase font-bold tracking-wider ${hasDue ? 'text-rose-300' : 'text-emerald-300'}`}>
                      {hasDue ? 'Payable Due' : 'Account Settled'}
                    </span>
                    <span className={`text-sm font-bold font-heading ${hasDue ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {formatCurrency(balance)}
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 pt-3 border-t border-dark-border flex flex-wrap items-center justify-between gap-2">
                  {hasDue ? (
                    <button
                      type="button"
                      onClick={(e) => openQuickPayModal(e, vendor)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-primary/15 hover:bg-brand-primary/25 text-brand-primary border border-brand-primary/30 text-xs font-bold transition-colors"
                    >
                      <IndianRupee className="w-3.5 h-3.5" />
                      <span>Pay Vendor</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-gray-500">
                      {vendor.purchases_count || 0} purchase{vendor.purchases_count === 1 ? '' : 's'}
                    </span>
                  )}

                  <span className="flex items-center gap-1 text-xs font-semibold text-gray-400 group-hover:text-white transition-colors">
                    <span>View Ledger</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Vendor Modal */}
      <EntryFormModal
        isOpen={isVendorModalOpen}
        onClose={() => setIsVendorModalOpen(false)}
        title={editingVendor ? `Edit Vendor — ${editingVendor.name}` : 'Add New Vendor'}
      >
        <form onSubmit={handleSaveVendor} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Vendor Name *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fresh Dairy Wholesale"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">
                Vendor Type *
              </label>
              <select
                required
                value={vendorType}
                onChange={(e) => setVendorType(e.target.value)}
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
                Company / Shop Name (Optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Malabar Agro Pvt Ltd"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white ${companyError ? 'border border-rose-500/60' : ''}`}
              />
              {companyError && <p className="text-[10px] text-rose-400 mt-1">{companyError}</p>}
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
              placeholder="Market road, city"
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
              placeholder="Delivery schedule, payment terms, GST info, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-4">
            <button
              type="button"
              onClick={() => setIsVendorModalOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isVendorFormValid || isSavingVendor}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSavingVendor ? 'Saving...' : editingVendor ? 'Save Changes' : 'Add Vendor'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Quick Pay Vendor Modal */}
      <EntryFormModal
        isOpen={!!payTargetVendor}
        onClose={() => setPayTargetVendor(null)}
        title={payTargetVendor ? `Pay Vendor — ${payTargetVendor.name}` : 'Pay Vendor'}
      >
        {payTargetVendor && (
          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between">
              <span className="text-xs text-rose-300 font-semibold">Current Payable Balance</span>
              <span className="text-base font-bold font-heading text-rose-400">
                {formatCurrency(payTargetVendor.remaining_balance)}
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
                    onClick={() => setPayAmount(String(payMax.toFixed(2)))}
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
                  max={payMax}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`Max ${payMax.toFixed(2)}`}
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
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all border ${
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
                onClick={() => setPayTargetVendor(null)}
                className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isPayFormValid || isPaying}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {isPaying ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </form>
        )}
      </EntryFormModal>
    </div>
  );
};

export default Vendors;
