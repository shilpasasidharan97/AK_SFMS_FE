import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import { EntryFormModal } from '../components/EntryFormModal';
import {
  sanitizePhoneInput,
  getPhoneError,
  isValidPhone,
  getNameError,
  isValidName,
  getAmountError,
} from '../utils/validators';
import { Users, UserPlus, Phone, Briefcase, Calendar, BadgeIndianRupee, ChevronRight, Clock, Pencil, Wallet } from 'lucide-react';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const StaffList = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, designations, salaries, addStaff, updateStaff } = useStaffStore();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [joinDate, setJoinDate] = useState(getTodayLocalStr);
  const [hourlyRate, setHourlyRate] = useState('');

  const activeStaff = staff.filter(s => s.is_active);
  const inactiveStaff = staff.filter(s => !s.is_active);
  const isOwner = currentUser?.role === 'OWNER';

  // Compute cumulative unpaid / partially-paid salary balance per staff across all months
  const pendingSalaryByStaff = useMemo(() => {
    const map = {};
    salaries.forEach(sal => {
      if (sal.is_paid) return;
      const rem = sal.remaining_amount !== undefined
        ? Number(sal.remaining_amount)
        : Math.max(0, Number(sal.net || 0) - Number(sal.amount_paid || 0));
      if (rem <= 0) return;
      if (!map[sal.staff_id]) {
        map[sal.staff_id] = { totalDue: 0, monthsCount: 0 };
      }
      map[sal.staff_id].totalDue += rem;
      map[sal.staff_id].monthsCount += 1;
    });
    return map;
  }, [salaries]);

  const totalSalaryDueAll = useMemo(
    () => Object.values(pendingSalaryByStaff).reduce((sum, item) => sum + item.totalDue, 0),
    [pendingSalaryByStaff]
  );

  const todayStr = getTodayLocalStr();
  const nameError = getNameError(name, 'Full name');
  const duplicateStaffPhone = useMemo(() => {
    const cleaned = phone.trim();
    if (!isValidPhone(cleaned)) return false;
    return staff.some(
      s => s.phone === cleaned && (!editingMember || String(s.id) !== String(editingMember.id))
    );
  }, [staff, phone, editingMember]);
  const phoneError =
    getPhoneError(phone) ||
    (duplicateStaffPhone ? 'A staff member with this phone number already exists.' : '');
  const hourlyRateError = getAmountError(hourlyRate, { label: 'Hourly rate' });

  const isFormValid = Boolean(
    isValidName(name) &&
    isValidPhone(phone) &&
    !duplicateStaffPhone &&
    String(hourlyRate).trim() !== '' &&
    Number(hourlyRate) > 0 &&
    designation &&
    joinDate &&
    joinDate <= todayStr
  );

  const openAddModal = () => {
    setEditingMember(null);
    setName('');
    setPhone('');
    setDesignation('');
    setJoinDate(getTodayLocalStr());
    setHourlyRate('');
    setIsOpen(true);
  };

  const openEditModal = (member, e) => {
    e.stopPropagation();
    setEditingMember(member);
    setName(member.name || '');
    setPhone(sanitizePhoneInput(member.phone || ''));
    setDesignation(member.designation || '');
    setJoinDate(member.join_date || getTodayLocalStr());
    setHourlyRate(String(member.hourly_rate ?? ''));
    setIsOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;
    setIsSubmitting(true);
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      designation,
      join_date: joinDate,
      hourly_rate: Number(hourlyRate),
    };

    const result = editingMember
      ? await updateStaff(editingMember.id, payload, currentUser)
      : await addStaff(payload, currentUser);

    setIsSubmitting(false);
    if (result) {
      setIsOpen(false);
      setEditingMember(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Staff Management</h1>
          <p className="text-xs text-gray-400 mt-1">Manage employee profiles, hourly wage rates, shift hours, and attendance directories.</p>
        </div>
        {isOwner && (
          <button 
            onClick={openAddModal}
            className="w-full sm:w-auto justify-center shrink-0 flex items-center gap-2 bg-brand-primary hover:bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-semibold font-heading shadow-lg shadow-green-500/20 transition-all duration-200"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff Profile</span>
          </button>
        )}
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Total Registers</span>
            <h3 className="text-2xl font-bold font-heading text-white mt-1.5">{staff.length}</h3>
          </div>
          <div className="p-3 bg-green-500/10 rounded-2xl text-brand-primary">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Active Staff</span>
            <h3 className="text-2xl font-bold font-heading text-brand-success mt-1.5">{activeStaff.length}</h3>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-2xl text-brand-success">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-glass border border-dark-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Inactive / Suspended</span>
            <h3 className="text-2xl font-bold font-heading text-rose-400 mt-1.5">{inactiveStaff.length}</h3>
          </div>
          <div className="p-3 bg-rose-500/10 rounded-2xl text-brand-danger">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-glass border border-amber-500/20 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Total Salary Payable</span>
            <h3 className={`text-2xl font-bold font-heading mt-1.5 ${totalSalaryDueAll > 0 ? 'text-amber-400' : 'text-brand-success'}`}>
              ₹{totalSalaryDueAll.toLocaleString()}
            </h3>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-400">
            <Wallet className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Staff Directory Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {staff.map(member => {
          const dueInfo = pendingSalaryByStaff[member.id] || { totalDue: 0, monthsCount: 0 };
          return (
          <div 
            key={member.id}
            onClick={() => navigate(`/staff/${member.id}`)}
            className={`bg-glass border rounded-2xl p-5 hover:border-brand-primary/30 hover:bg-slate-900/60 cursor-pointer transition-all duration-300 relative group overflow-hidden ${
              member.is_active ? 'border-dark-border' : 'border-rose-500/15 opacity-60'
            }`}
          >
            <div className="absolute right-4 top-4 flex items-center gap-1.5">
              {isOwner && (
                <button
                  type="button"
                  onClick={(e) => openEditModal(member, e)}
                  className="p-1.5 rounded-lg bg-white/5 border border-dark-border text-gray-400 hover:text-brand-primary hover:border-brand-primary/40 transition-colors"
                  title="Edit staff profile"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </div>

            <div className="flex gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white text-lg shrink-0 ${
                member.is_active 
                  ? 'bg-gradient-to-tr from-brand-primary to-emerald-600 shadow-md shadow-green-500/10' 
                  : 'bg-slate-800'
              }`}>
                {member.name?.[0] || '?'}
              </div>

              <div className="space-y-1 pr-14 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-white leading-none">{member.name}</h3>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                    member.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                  }`}>
                    {member.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1.5 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{member.designation}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{member.phone}</span>
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Joined {member.join_date}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <BadgeIndianRupee className="w-3.5 h-3.5 text-brand-primary" />
                    <span className="text-white font-semibold">₹{Number(member.hourly_rate || 0).toLocaleString()} / hr</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{Number(member.full_day_hours || 12)}h Full / {Number(member.half_day_hours || 6)}h Half</span>
                  </span>
                </div>

                <div className="pt-2 mt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-gray-400 flex items-center gap-1.5">
                    <Wallet className={`w-3.5 h-3.5 ${dueInfo.totalDue > 0 ? 'text-amber-400' : 'text-brand-success'}`} />
                    <span>Total Salary Due</span>
                  </span>
                  {dueInfo.totalDue > 0 ? (
                    <span className="font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full text-[11px]">
                      ₹{dueInfo.totalDue.toLocaleString()}
                      <span className="font-normal text-[10px] text-amber-300/80 ml-1">
                        ({dueInfo.monthsCount} {dueInfo.monthsCount === 1 ? 'month' : 'months'})
                      </span>
                    </span>
                  ) : (
                    <span className="font-semibold text-brand-success text-[11px]">₹0 (Settled)</span>
                  )}
                </div>
              </div>
            </div>
          </div>
          );
        })}
      </div>

      {/* Add / Edit Staff Modal */}
      <EntryFormModal 
        isOpen={isOpen}
        onClose={() => { setIsOpen(false); setEditingMember(null); }}
        title={editingMember ? `Edit Staff Profile — ${editingMember.name}` : 'Add Staff Profile'}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Full Name</label>
            <input 
              type="text" 
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter full name"
              className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${nameError ? 'border border-rose-500/60' : ''}`}
            />
            {nameError && <p className="text-[10px] text-rose-400 mt-1">{nameError}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Phone Number (10 digits)</label>
              <input 
                type="tel" 
                inputMode="numeric"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                placeholder="9876543210"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${phoneError ? 'border border-rose-500/60' : ''}`}
              />
              {phoneError && <p className="text-[10px] text-rose-400 mt-1">{phoneError}</p>}
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Hourly Rate (₹ / hr)</label>
              <input 
                type="number" 
                required
                min="0.5"
                step="0.5"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="50"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${hourlyRateError ? 'border border-rose-500/60' : ''}`}
              />
              {hourlyRateError && <p className="text-[10px] text-rose-400 mt-1">{hourlyRateError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Designation</label>
              <select 
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  {designations.length === 0 ? 'No designations (add in Super Admin)' : 'Select designation...'}
                </option>
                {designation && !designations.some(d => d.name === designation) && (
                  <option value={designation}>{designation}</option>
                )}
                {designations.map(d => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Join Date</label>
              <input 
                type="date" 
                required
                max={todayStr}
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button 
              type="button"
              onClick={() => { setIsOpen(false); setEditingMember(null); }}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isSubmitting ? 'Saving...' : editingMember ? 'Save Changes' : 'Create Profile'}
            </button>
          </div>
        </form>
      </EntryFormModal>
    </div>
  );
};
export default StaffList;
