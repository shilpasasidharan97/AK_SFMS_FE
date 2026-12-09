import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
import {
  ArrowLeft,
  CalendarDays,
  BadgeIndianRupee,
  Phone,
  Calendar,
  Coins,
  UserX,
  UserCheck,
  Plus,
  Clock,
  Pencil
} from 'lucide-react';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatHours = (val) => {
  const num = Number(val || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
};

const formatModeLabel = (mode) => {
  if (mode === 'BANK_TRANSFER') return 'Bank';
  if (mode === 'CASH') return 'Cash';
  if (mode === 'MIXED') return 'Cash + Bank';
  return mode || 'Done';
};

export const StaffDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore(state => state.currentUser);
  const {
    staff,
    designations,
    advances,
    attendance,
    salaries,
    updateStaff,
    deactivateStaff,
    activateStaff,
    giveAdvance,
    disburseSalary
  } = useStaffStore();

  const isOwner = currentUser?.role === 'OWNER';
  const isStaff = currentUser?.role === 'STAFF';

  // All hooks MUST run unconditionally before any early returns
  const [activeTab, setActiveTab] = useState('attendance'); // attendance, salary
  const [isAdvanceOpen, setIsAdvanceOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [payRecord, setPayRecord] = useState(null);

  // Edit Profile Form states
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editJoinDate, setEditJoinDate] = useState('');
  const [editHourlyRate, setEditHourlyRate] = useState('');
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  // Advance Form states
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [advDeduction, setAdvDeduction] = useState('');
  const [advDate, setAdvDate] = useState(getTodayLocalStr);
  const [advPaymentMode, setAdvPaymentMode] = useState('');

  // Payout Modal Form states
  const [payMode, setPayMode] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Calendar Month selection state
  const [calendarMonthStr, setCalendarMonthStr] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });

  // Find staff profile
  const member = useMemo(() => staff.find(s => s.id === id), [staff, id]);

  // Filter attendance, computed/paid salaries, and advances for this staff
  const staffAttendance = useMemo(() => attendance.filter(a => a.staff_id === id), [attendance, id]);
  const staffSalaries = useMemo(
    () => salaries.filter(
      s => s.staff_id === id && (s.is_paid || Number(s.total_hours || 0) > 0 || Number(s.gross || 0) > 0)
    ),
    [salaries, id]
  );
  const staffAdvances = useMemo(() => advances.filter(a => a.staff_id === id), [advances, id]);
  const hasSalaryOrAdvanceHistory = staffSalaries.length > 0 || staffAdvances.length > 0;
  const effectiveActiveTab = activeTab === 'salary' && !hasSalaryOrAdvanceHistory ? 'attendance' : activeTab;

  const salaryHistoryTotals = useMemo(() => {
    return staffSalaries.reduce(
      (acc, sal) => {
        const netVal = Number(sal.net || 0);
        const paidVal = Number(sal.amount_paid ?? (sal.is_paid ? netVal : 0));
        const remVal = Number(sal.remaining_amount ?? Math.max(0, netVal - paidVal));
        acc.totalNet += netVal;
        acc.totalPaid += paidVal;
        acc.totalPending += remVal;
        return acc;
      },
      { totalNet: 0, totalPaid: 0, totalPending: 0 }
    );
  }, [staffSalaries]);

  // Sum outstanding loan balances numerically (DRF DecimalFields arrive as strings)
  const outstandingAdvance = useMemo(() => {
    return staffAdvances.reduce((sum, a) => sum + Number(a.remaining_balance || 0), 0);
  }, [staffAdvances]);

  // Compute monthly attendance counts & total approved hours for selected calendarMonthStr
  const attendanceStats = useMemo(() => {
    let full = 0;
    let half = 0;
    let custom = 0;
    let absent = 0;
    let leave = 0;
    let pendingCount = 0;
    let totalApprovedHours = 0;

    staffAttendance.forEach(a => {
      if (!a.date.startsWith(calendarMonthStr)) return;

      const isApproved = a.approval_status === 'APPROVED' || a.approval_status === 'PENDING_EDIT' || !a.approval_status;
      if (a.approval_status === 'PENDING' || a.approval_status === 'PENDING_EDIT') {
        pendingCount++;
      }

      if (a.approval_status === 'REJECTED') return;

      const st = a.status === 'HALFDAY' ? 'HALF' : a.status;
      const hrs = Number(a.hours_worked || 0);

      if (isApproved) {
        if (st === 'PRESENT') full++;
        else if (st === 'HALF') half++;
        else if (st === 'CUSTOM') custom++;
        else if (st === 'ABSENT') absent++;
        else if (st === 'LEAVE') leave++;

        if (st !== 'ABSENT' && st !== 'LEAVE') {
          totalApprovedHours += hrs;
        }
      }
    });

    const hourlyRate = Number(member?.hourly_rate || 0);
    return {
      full,
      half,
      custom,
      absent,
      leave,
      pendingCount,
      totalApprovedHours,
      estimatedGross: totalApprovedHours * hourlyRate
    };
  }, [staffAttendance, calendarMonthStr, member]);

  // Calendar render logic
  const calendarDays = useMemo(() => {
    const [year, month] = calendarMonthStr.split('-').map(Number);

    const firstDay = new Date(year, month - 1, 1).getDay();
    const totalDays = new Date(year, month, 0).getDate();

    const days = [];
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = 0; i < offset; i++) {
      days.push({ day: '', status: 'NONE', dateStr: '' });
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const record = staffAttendance.find(a => a.date === dateStr);
      const normalizedStatus = record
        ? (record.status === 'HALFDAY' ? 'HALF' : record.status)
        : 'UNMARKED';

      days.push({
        day: d,
        status: normalizedStatus,
        hoursWorked: record ? Number(record.hours_worked || 0) : null,
        approvalStatus: record ? (record.approval_status || 'APPROVED') : null,
        pendingHours: record?.pending_hours_worked != null ? Number(record.pending_hours_worked) : null,
        dateStr
      });
    }

    return days;
  }, [staffAttendance, calendarMonthStr]);

  // Access check (after all hooks)
  if (isStaff && currentUser?.staff_profile_id !== id) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-8 bg-glass rounded-2xl border border-rose-500/20 max-w-md mx-auto mt-16 animate-fade-in">
        <h2 className="text-2xl font-bold font-heading text-rose-400 mb-2">Access Denied</h2>
        <p className="text-gray-400 mb-6">
          You are not permitted to view other staff members' details.
        </p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="text-center p-8 bg-glass rounded-2xl border border-dark-border max-w-sm mx-auto mt-12 animate-fade-in">
        <h3 className="text-lg font-bold text-white mb-2">Profile Not Found</h3>
        <p className="text-xs text-gray-400 mb-4">The staff member profile does not exist or has been removed.</p>
        <button onClick={() => navigate(isStaff ? '/' : '/staff')} className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold">
          {isStaff ? 'Return to Dashboard' : 'Return to Directory'}
        </button>
      </div>
    );
  }

  const todayStr = getTodayLocalStr();
  const editNameError = getNameError(editName, 'Full name');
  const duplicateEditPhone = isValidPhone(editPhone) && staff.some(
    s => s.phone === editPhone.trim() && String(s.id) !== String(member.id)
  );
  const editPhoneError =
    getPhoneError(editPhone) ||
    (duplicateEditPhone ? 'Another staff member already uses this phone number.' : '');
  const editRateError = getAmountError(editHourlyRate, { label: 'Hourly rate' });

  const isEditValid = Boolean(
    isValidName(editName) &&
    isValidPhone(editPhone) &&
    !duplicateEditPhone &&
    String(editHourlyRate).trim() !== '' &&
    Number(editHourlyRate) > 0 &&
    editDesignation &&
    editJoinDate &&
    editJoinDate <= todayStr
  );

  const openEditModal = () => {
    setEditName(member.name || '');
    setEditPhone(sanitizePhoneInput(member.phone || ''));
    setEditDesignation(member.designation || '');
    setEditJoinDate(member.join_date || getTodayLocalStr());
    setEditHourlyRate(String(member.hourly_rate ?? ''));
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!isEditValid || isEditSubmitting) return;
    setIsEditSubmitting(true);
    const res = await updateStaff(
      member.id,
      {
        name: editName.trim(),
        phone: editPhone.trim(),
        designation: editDesignation,
        join_date: editJoinDate,
        hourly_rate: Number(editHourlyRate),
      },
      currentUser
    );
    setIsEditSubmitting(false);
    if (res) {
      setIsEditOpen(false);
    }
  };

  const handleToggleStatus = () => {
    if (member.is_active) {
      deactivateStaff(member.id, currentUser);
    } else {
      activateStaff(member.id, currentUser);
    }
  };

  const isAdvanceValid = Boolean(
    advDate &&
    advPaymentMode &&
    String(advAmount).trim() !== '' &&
    Number(advAmount) >= 500 &&
    String(advDeduction).trim() !== '' &&
    Number(advDeduction) >= 100 &&
    advReason.trim()
  );

  const payRecordRemaining = payRecord
    ? Number(payRecord.remaining_amount ?? Math.max(0, Number(payRecord.net || 0) - Number(payRecord.amount_paid || 0)))
    : 0;

  const parsedPayAmount = Number(payAmount);
  const isPayoutValid = Boolean(
    payRecord &&
    payMode &&
    String(payAmount).trim() !== '' &&
    !Number.isNaN(parsedPayAmount) &&
    parsedPayAmount > 0 &&
    parsedPayAmount <= payRecordRemaining
  );

  const handleAdvanceSubmit = (e) => {
    e.preventDefault();
    giveAdvance(
      member.id,
      Number(advAmount),
      advReason,
      advDate,
      Number(advDeduction),
      currentUser,
      advPaymentMode
    );
    setIsAdvanceOpen(false);
    setAdvAmount('');
    setAdvReason('');
    setAdvDeduction('');
    setAdvPaymentMode('');
  };

  const handlePrevMonth = () => {
    const [y, m] = calendarMonthStr.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    setCalendarMonthStr(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [y, m] = calendarMonthStr.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    setCalendarMonthStr(`${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Back to list */}
      {isStaff ? (
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>
      ) : (
        <button
          onClick={() => navigate('/staff')}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Staff Directory</span>
        </button>
      )}

      {/* Grid container layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left Column: General Cards & Actions */}
        <div className="space-y-6">

          {/* Profile overview */}
          <div className="bg-glass border border-dark-border rounded-3xl p-5 text-center relative overflow-hidden shadow-xl">
            {isOwner && (
              <button
                type="button"
                onClick={openEditModal}
                className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 border border-dark-border text-[10px] font-bold text-gray-300 hover:text-brand-primary hover:border-brand-primary/40 transition-colors"
                title="Edit staff profile"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-primary to-emerald-600 flex items-center justify-center font-bold text-white text-2xl mx-auto shadow-lg shadow-green-500/10 mb-4">
              {member.name?.[0] || '?'}
            </div>

            <h2 className="text-lg font-bold font-heading text-white">{member.name}</h2>
            <span className="text-[10px] text-gray-400 block mt-0.5">{member.designation}</span>

            {/* General metrics */}
            <div className="mt-6 border-t border-dark-border pt-4 text-left space-y-3">
              <div className="flex items-center gap-3 text-xs">
                <Phone className="w-4 h-4 text-brand-primary" />
                <span className="text-gray-300 font-sans">{member.phone}</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <Calendar className="w-4 h-4 text-brand-primary" />
                <span className="text-gray-300">Joined {member.join_date}</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <BadgeIndianRupee className="w-4 h-4 text-brand-primary" />
                <span className="text-white font-bold">₹{Number(member.hourly_rate || 0).toLocaleString()} / Hour</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <Clock className="w-4 h-4 text-brand-primary" />
                <span className="text-gray-300">
                  Full: <strong className="text-white">{formatHours(member.full_day_hours || 12)}h</strong> • Half: <strong className="text-white">{formatHours(member.half_day_hours || 6)}h</strong>
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <Coins className="w-4 h-4 text-brand-primary" />
                <span className="text-gray-300">
                  Outstanding Advance: <span className="text-brand-warning font-semibold">₹{outstandingAdvance.toLocaleString()}</span>
                </span>
              </div>
            </div>

            {/* Toggle Status switch */}
            {isOwner && (
              <div className="mt-6 pt-4 border-t border-dark-border flex items-center justify-between">
                <span className="text-xs text-gray-400 font-medium">Profile Status</span>
                <button
                  onClick={handleToggleStatus}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    member.is_active
                      ? 'bg-rose-500/10 border border-brand-danger/25 text-rose-400 hover:bg-rose-500/20'
                      : 'bg-emerald-500/10 border border-brand-success/25 text-emerald-400 hover:bg-emerald-500/20'
                  }`}
                >
                  {member.is_active ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>Deactivate Staff</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Activate Staff</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Quick Loans Panel */}
          {member.is_active && (
            <div className="bg-glass border border-dark-border rounded-3xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-dark-border pb-2">
                <h3 className="text-xs font-bold font-heading text-white flex items-center gap-2">
                  <Coins className="w-4 h-4 text-brand-warning" />
                  <span>Salary Advances</span>
                </h3>
                {isOwner && (
                  <button
                    onClick={() => setIsAdvanceOpen(true)}
                    className="p-1 text-brand-primary hover:bg-brand-primary/10 rounded"
                    title="Disburse loan"
                  >
                    <Plus className="w-4.5 h-4.5" />
                  </button>
                )}
              </div>

              {/* Outstanding loans logs summary */}
              <div className="space-y-3 max-h-44 overflow-y-auto">
                {staffAdvances.length > 0 ? (
                  staffAdvances.map(adv => (
                    <div key={adv.id} className="p-3 bg-white/2 border border-white/5 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-white">
                        <span>₹{Number(adv.amount || 0).toLocaleString()} Loan</span>
                        <span className="text-[10px] text-brand-warning">Bal: ₹{Number(adv.remaining_balance || 0).toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-gray-500 italic">"{adv.reason}"</p>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 pt-1">
                        <span>Deduction: ₹{Number(adv.monthly_deduction || 0).toLocaleString()}/mo</span>
                        <span>Date: {adv.given_on}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 py-6 text-xs">No active advances registered.</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Tab View boards */}
        <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-4 sm:p-6 shadow-xl flex flex-col justify-between min-h-[50vh] min-w-0">
          <div>
            {/* Tab switchers */}
            <div className="flex border-b border-dark-border gap-4 mb-6 overflow-x-auto whitespace-nowrap">
              <button
                onClick={() => setActiveTab('attendance')}
                className={`shrink-0 pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 flex items-center gap-1.5 ${
                  effectiveActiveTab === 'attendance' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                <span>Attendance & Hours Calendar</span>
              </button>
              {hasSalaryOrAdvanceHistory && (
                <button
                  onClick={() => setActiveTab('salary')}
                  className={`shrink-0 pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 flex items-center gap-1.5 ${
                    effectiveActiveTab === 'salary' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <BadgeIndianRupee className="w-4 h-4" />
                  <span>Salary & Advance History</span>
                </button>
              )}
            </div>

            {/* Attendance Calendar Tab */}
            {effectiveActiveTab === 'attendance' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handlePrevMonth}
                      className="px-2.5 py-1.5 rounded-lg border border-dark-border text-gray-400 hover:text-white bg-white/3 text-xs font-black transition-colors"
                      title="Previous Month"
                    >
                      &lt;
                    </button>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider font-heading px-1 min-w-[110px] sm:min-w-32 text-center">
                      {(() => {
                        const [y, m] = calendarMonthStr.split('-').map(Number);
                        return new Date(y, m - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
                      })()}
                    </h3>
                    <button
                      onClick={handleNextMonth}
                      className="px-2.5 py-1.5 rounded-lg border border-dark-border text-gray-400 hover:text-white bg-white/3 text-xs font-black transition-colors"
                      title="Next Month"
                    >
                      &gt;
                    </button>
                  </div>

                  {/* Indicators legend */}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[9px] font-bold text-gray-400">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-success"></span>Full</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-warning"></span>Half</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-cyan-400"></span>Custom</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-danger"></span>Absent</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-blue-500"></span>Leave</span>
                  </div>
                </div>

                {/* Monthly Hours & Gross Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 p-3.5 bg-white/2 border border-white/5 rounded-2xl text-[10px] text-gray-400 text-center font-bold">
                  <div className="col-span-2 sm:col-span-4 md:col-span-2 bg-brand-primary/10 border border-brand-primary/20 rounded-xl py-2 px-3 text-left flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-[9px] uppercase text-brand-primary">Approved Hours</span>
                      <span className="text-sm font-bold text-white">{formatHours(attendanceStats.totalApprovedHours)} hrs</span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[9px] uppercase text-gray-400">Est. Gross</span>
                      <span className="text-sm font-bold text-brand-success">
                        ₹{attendanceStats.estimatedGross.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5 flex flex-col justify-center">
                    <span className="block text-brand-success">Full Day</span>
                    <span className="text-xs font-bold text-white">{attendanceStats.full}</span>
                  </div>
                  <div className="space-y-0.5 flex flex-col justify-center">
                    <span className="block text-brand-warning">Half Day</span>
                    <span className="text-xs font-bold text-white">{attendanceStats.half}</span>
                  </div>
                  <div className="space-y-0.5 flex flex-col justify-center">
                    <span className="block text-cyan-400">Custom</span>
                    <span className="text-xs font-bold text-white">{attendanceStats.custom}</span>
                  </div>
                  <div className="space-y-0.5 flex flex-col justify-center">
                    <span className="block text-brand-danger">Abs / Lve</span>
                    <span className="text-xs font-bold text-white">{attendanceStats.absent} / {attendanceStats.leave}</span>
                  </div>
                </div>

                {attendanceStats.pendingCount > 0 && (
                  <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                    {attendanceStats.pendingCount} day(s) this month are pending Admin approval and are highlighted with dashed borders.
                  </div>
                )}

                {/* Calendar grid (Mon - Sun headers) */}
                <div className="overflow-x-auto pb-1">
                <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center mt-2 min-w-[290px]">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                    <div key={day} className="text-[10px] font-bold text-gray-500 py-1">{day}</div>
                  ))}

                  {calendarDays.map((cell, idx) => {
                    let cellClass;
                    if (!cell.day) {
                      cellClass = 'opacity-0 pointer-events-none';
                    } else if (cell.approvalStatus === 'PENDING') {
                      cellClass = 'bg-amber-500/5 border border-dashed border-amber-400/50 text-amber-300';
                    } else if (cell.approvalStatus === 'REJECTED') {
                      cellClass = 'bg-rose-500/5 border border-dashed border-rose-500/40 text-rose-400/70';
                    } else if (cell.status === 'PRESENT') {
                      cellClass = 'bg-emerald-500/10 border border-brand-success/30 text-brand-success';
                    } else if (cell.status === 'HALF') {
                      cellClass = 'bg-amber-500/10 border border-brand-warning/30 text-brand-warning';
                    } else if (cell.status === 'CUSTOM') {
                      cellClass = 'bg-cyan-500/10 border border-cyan-500/35 text-cyan-300';
                    } else if (cell.status === 'ABSENT') {
                      cellClass = 'bg-rose-500/10 border border-brand-danger/30 text-rose-400';
                    } else if (cell.status === 'LEAVE') {
                      cellClass = 'bg-blue-500/10 border border-blue-500/30 text-blue-400';
                    } else {
                      cellClass = 'bg-white/4 border border-white/5 text-gray-300';
                    }

                    const tooltipText = cell.day
                      ? cell.status === 'UNMARKED'
                        ? `${cell.dateStr} • Unmarked`
                        : `${cell.dateStr} • ${cell.status} (${formatHours(cell.hoursWorked)}h)${
                            cell.approvalStatus === 'PENDING'
                              ? ' • Pending Admin Approval'
                              : cell.approvalStatus === 'PENDING_EDIT'
                                ? ` • Pending Edit → ${formatHours(cell.pendingHours)}h`
                                : cell.approvalStatus === 'REJECTED'
                                  ? ' • Rejected'
                                  : ''
                          }`
                      : '';

                    return (
                      <div
                        key={idx}
                        className={`h-11 sm:h-14 rounded-xl flex flex-col items-center justify-center font-sans relative select-none px-0.5 sm:px-1 ${cellClass}`}
                        title={tooltipText}
                      >
                        <span className="text-[11px] sm:text-xs font-bold leading-none">{cell.day}</span>
                        {cell.day && cell.status !== 'UNMARKED' && (
                          <span className="text-[8px] sm:text-[9px] font-bold mt-1 opacity-90 leading-none">
                            {cell.approvalStatus === 'PENDING'
                              ? `~${formatHours(cell.hoursWorked)}h`
                              : cell.approvalStatus === 'REJECTED'
                                ? 'Rej'
                                : cell.status === 'ABSENT'
                                  ? 'Abs'
                                  : cell.status === 'LEAVE'
                                    ? 'Lve'
                                    : `${formatHours(cell.hoursWorked)}h`}
                          </span>
                        )}
                        {cell.day && cell.approvalStatus === 'PENDING_EDIT' && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                        )}
                      </div>
                    );
                  })}
                </div>
                </div>
              </div>
            )}

            {/* Salary & Advance History Tab (shown only when computed salary slips or advances exist) */}
            {effectiveActiveTab === 'salary' && hasSalaryOrAdvanceHistory && (
              <div className="space-y-6">
                {staffSalaries.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Computed Salary Slips</h4>
                    <div className="border border-dark-border rounded-2xl overflow-x-auto bg-white/1">
                      <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-dark-border bg-white/2 whitespace-nowrap">
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Month</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Rate</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Total Hours</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Net Payable</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Paid / Balance</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Last Paid</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase text-center">Status / Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-dark-border text-gray-300">
                          {staffSalaries.map(sal => {
                            const netVal = Number(sal.net || 0);
                            const paidVal = Number(sal.amount_paid ?? (sal.is_paid ? netVal : 0));
                            const remVal = Number(sal.remaining_amount ?? Math.max(0, netVal - paidVal));
                            return (
                              <tr key={sal.id} className="hover:bg-white/1">
                                <td className="px-4 py-3 font-semibold text-white">{sal.month}</td>
                                <td className="px-4 py-3">₹{Number(sal.hourly_rate_snapshot || member.hourly_rate || 0).toLocaleString()}/hr</td>
                                <td className="px-4 py-3 font-semibold text-white">{formatHours(sal.total_hours)} hrs</td>
                                <td className="px-4 py-3 font-bold text-white">₹{netVal.toLocaleString()}</td>
                                <td className="px-4 py-3">
                                  <div className="text-brand-success font-bold">₹{paidVal.toLocaleString()}</div>
                                  {remVal > 0 && (
                                    <div className="text-[10px] text-amber-400">Bal: ₹{remVal.toLocaleString()}</div>
                                  )}
                                  {sal.payments?.length > 1 && (
                                    <div className="text-[9px] text-gray-500 mt-0.5">
                                      {sal.payments.map(p => `₹${Number(p.amount).toLocaleString()} ${formatModeLabel(p.payment_mode)}`).join(' + ')}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3 font-sans text-gray-400">
                                  {sal.paid_on ? new Date(sal.paid_on).toLocaleDateString() : 'Pending'}
                                </td>
                                <td className="px-4 py-3 text-center">
                                  {sal.is_paid ? (
                                    <span className="text-[10px] text-brand-success bg-brand-success/10 px-2 py-1 rounded-full font-bold uppercase whitespace-nowrap">
                                      Paid ({formatModeLabel(sal.mode)})
                                    </span>
                                  ) : (
                                    isOwner ? (
                                      <div className="inline-flex flex-col items-center gap-1">
                                        {paidVal > 0 && (
                                          <span className="text-[9px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full font-bold uppercase">
                                            Partial ({formatModeLabel(sal.mode)})
                                          </span>
                                        )}
                                        <button
                                          onClick={() => {
                                            setPayRecord(sal);
                                            setPayAmount(String(remVal));
                                            setPayMode('');
                                            setPayNotes('');
                                          }}
                                          className="bg-brand-primary hover:bg-green-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap"
                                        >
                                          {paidVal > 0 ? 'Pay Balance' : 'Pay Salary'}
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[10px] text-brand-warning bg-brand-warning/10 px-2 py-1 rounded-full font-bold uppercase">
                                        {paidVal > 0 ? 'Partially Paid' : 'Pending Payout'}
                                      </span>
                                    )
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="border-t-2 border-white/15 bg-white/3">
                          <tr>
                            <td colSpan="3" className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-gray-300">
                              Total Pending Salary
                            </td>
                            <td className="px-4 py-3.5 text-xs font-bold text-white">
                              ₹{salaryHistoryTotals.totalNet.toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5 text-xs">
                              <div className="text-brand-success font-bold">₹{salaryHistoryTotals.totalPaid.toLocaleString()} Paid</div>
                            </td>
                            <td colSpan="2" className="px-4 py-3.5 text-right">
                              <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${
                                salaryHistoryTotals.totalPending > 0
                                  ? 'text-amber-400 bg-amber-500/15 border border-amber-500/30'
                                  : 'text-brand-success bg-brand-success/10 border border-brand-success/20'
                              }`}>
                                {salaryHistoryTotals.totalPending > 0
                                  ? `Pending: ₹${salaryHistoryTotals.totalPending.toLocaleString()}`
                                  : '₹0 (All Settled)'}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {staffAdvances.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Advance Payments History</h4>
                    <div className="border border-dark-border rounded-2xl overflow-x-auto bg-white/1">
                      <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-dark-border bg-white/2 whitespace-nowrap">
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Date</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Amount</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Repaid</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Remaining</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Monthly Ded.</th>
                            <th className="px-4 py-3 text-gray-400 font-bold uppercase">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-dark-border text-gray-300">
                          {staffAdvances.map(adv => (
                            <tr key={adv.id} className="hover:bg-white/1">
                              <td className="px-4 py-3 font-semibold text-white">{adv.given_on}</td>
                              <td className="px-4 py-3 font-bold text-white">₹{Number(adv.amount || 0).toLocaleString()}</td>
                              <td className="px-4 py-3 text-brand-success">₹{Number(adv.total_repaid || 0).toLocaleString()}</td>
                              <td className="px-4 py-3 text-brand-warning font-semibold">₹{Number(adv.remaining_balance || 0).toLocaleString()}</td>
                              <td className="px-4 py-3">₹{Number(adv.monthly_deduction || 0).toLocaleString()}/mo</td>
                              <td className="px-4 py-3 text-gray-400">{adv.reason || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Staff Profile Modal (Admin / Owner Only) */}
      <EntryFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Edit Staff Profile — ${member.name}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              maxLength={150}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${editNameError ? 'border border-rose-500/60' : ''}`}
            />
            {editNameError && <p className="text-[10px] text-rose-400 mt-1">{editNameError}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Phone Number (10 digits)</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={editPhone}
                onChange={(e) => setEditPhone(sanitizePhoneInput(e.target.value))}
                placeholder="9876543210"
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${editPhoneError ? 'border border-rose-500/60' : ''}`}
              />
              {editPhoneError && <p className="text-[10px] text-rose-400 mt-1">{editPhoneError}</p>}
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Hourly Rate (₹ / hr)</label>
              <input
                type="number"
                required
                min="0.5"
                step="0.5"
                value={editHourlyRate}
                onChange={(e) => setEditHourlyRate(e.target.value)}
                className={`w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 ${editRateError ? 'border border-rose-500/60' : ''}`}
              />
              {editRateError && <p className="text-[10px] text-rose-400 mt-1">{editRateError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Designation</label>
              <select
                required
                value={editDesignation}
                onChange={(e) => setEditDesignation(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white"
              >
                <option value="" disabled>
                  {designations.length === 0 ? 'No designations (add in Super Admin)' : 'Select designation...'}
                </option>
                {editDesignation && !designations.some(d => d.name === editDesignation) && (
                  <option value={editDesignation}>{editDesignation}</option>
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
                value={editJoinDate}
                onChange={(e) => setEditJoinDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isEditValid || isEditSubmitting}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              {isEditSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Advance Modal */}
      <EntryFormModal
        isOpen={isAdvanceOpen}
        onClose={() => setIsAdvanceOpen(false)}
        title={`Disburse Advance Salary Loan to ${member.name}`}
      >
        <form onSubmit={handleAdvanceSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Payment Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdvPaymentMode('BANK_TRANSFER')}
                className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                  advPaymentMode === 'BANK_TRANSFER'
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                <span>Bank Payout</span>
              </button>
              <button
                type="button"
                onClick={() => setAdvPaymentMode('CASH')}
                className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                  advPaymentMode === 'CASH'
                    ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                    : 'border-dark-border bg-white/3 text-gray-400'
                }`}
              >
                <span>Cash Drawer</span>
              </button>
            </div>
            {advPaymentMode && (
              <span className="text-[9px] text-gray-400 mt-1 block">
                {advPaymentMode === 'BANK_TRANSFER'
                  ? 'Recorded in Cash Flow Ledger only (not added to daily Expenses).'
                  : "Recorded in that day's Expenses & Cash Flow Ledger."}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Date Disbursed</label>
              <input
                type="date"
                required
                value={advDate}
                onChange={(e) => setAdvDate(e.target.value)}
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Loan Amount (₹)</label>
              <input
                type="number"
                required
                min="500"
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                placeholder="5000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Monthly Repayment Deduction (₹/Month)</label>
            <input
              type="number"
              required
              min="100"
              value={advDeduction}
              onChange={(e) => setAdvDeduction(e.target.value)}
              placeholder="1000"
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5"
            />
            <span className="text-[9px] text-gray-500 mt-1 block">Subtracted automatically from monthly calculated payroll.</span>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1.5">Reason for Loan</label>
            <textarea
              required
              value={advReason}
              onChange={(e) => setAdvReason(e.target.value)}
              placeholder="Emergency medical expenses, house deposit, etc."
              className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-16 resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
            <button
              type="button"
              onClick={() => setIsAdvanceOpen(false)}
              className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isAdvanceValid}
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Disburse & Log Outflow
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Payout Modal Form (Supports Partial & Full Payouts) */}
      {payRecord && (
        <EntryFormModal
          isOpen={!!payRecord}
          onClose={() => setPayRecord(null)}
          title={`Disburse Payout for ${payRecord.month} (${member.name})`}
        >
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (!isPayoutValid) return;
            const res = await disburseSalary(payRecord.id, payMode, payNotes, parsedPayAmount, currentUser);
            if (res) {
              setPayRecord(null);
            }
          }} className="space-y-4 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white/3 border border-white/10 rounded-xl text-center">
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Net Payable</span>
                <span className="text-xs font-bold text-white">₹{Number(payRecord.net || 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Paid So Far</span>
                <span className="text-xs font-bold text-brand-success">₹{Number(payRecord.amount_paid || 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Remaining</span>
                <span className="text-xs font-bold text-amber-400">₹{payRecordRemaining.toLocaleString()}</span>
              </div>
            </div>

            {payRecord.payments?.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[10px] uppercase font-semibold text-gray-400">Previous Installments</span>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {payRecord.payments.map(p => (
                    <div key={p.id} className="flex items-center justify-between text-[11px] bg-white/2 border border-white/5 px-3 py-1.5 rounded-lg">
                      <span className="text-gray-400">{new Date(p.payment_date).toLocaleDateString()}</span>
                      <span className="font-bold text-brand-success">₹{Number(p.amount).toLocaleString()} ({formatModeLabel(p.payment_mode)})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Payment Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMode('BANK_TRANSFER')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    payMode === 'BANK_TRANSFER'
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-dark-border bg-white/3 text-gray-400'
                  }`}
                >
                  <span>Bank Payout</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode('CASH')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    payMode === 'CASH'
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-dark-border bg-white/3 text-gray-400'
                  }`}
                >
                  <span>Cash Drawer</span>
                </button>
              </div>
              {payMode && (
                <span className="text-[9px] text-gray-400 mt-1 block">
                  {payMode === 'BANK_TRANSFER'
                    ? 'Recorded in Cash Flow Ledger only (not added to daily Expenses).'
                    : "Recorded in today's Expenses & Cash Flow Ledger."}
                </span>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] uppercase font-semibold text-gray-400">Amount Paying Now (₹)</label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(payRecordRemaining))}
                  className="text-[10px] font-bold text-brand-primary hover:underline"
                >
                  Full Balance (₹{payRecordRemaining.toLocaleString()})
                </button>
              </div>
              <input
                type="number"
                required
                min="0.01"
                max={payRecordRemaining}
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Enter full or partial amount"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white font-bold"
              />
              {String(payAmount).trim() !== '' && !Number.isNaN(parsedPayAmount) && (
                <span className={`text-[10px] mt-1 block font-semibold ${
                  parsedPayAmount > payRecordRemaining
                    ? 'text-rose-400'
                    : parsedPayAmount < payRecordRemaining && parsedPayAmount > 0
                      ? 'text-amber-400'
                      : 'text-brand-success'
                }`}>
                  {parsedPayAmount > payRecordRemaining
                    ? `Cannot exceed remaining balance of ₹${payRecordRemaining.toLocaleString()}`
                    : parsedPayAmount < payRecordRemaining && parsedPayAmount > 0
                      ? `Partial payment — ₹${(payRecordRemaining - parsedPayAmount).toLocaleString()} will remain pending.`
                      : parsedPayAmount === payRecordRemaining
                        ? 'Final payment — settles salary in full.'
                        : 'Enter an amount greater than 0.'}
                </span>
              )}
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Disbursement Notes</label>
              <textarea
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Installment note, UPI/bank ref, etc."
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 h-20 resize-none font-sans"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-dark-border mt-5">
              <button
                type="button"
                onClick={() => setPayRecord(null)}
                className="px-4 py-2 border border-dark-border text-xs text-gray-400 hover:text-white rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isPayoutValid}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {parsedPayAmount < payRecordRemaining && parsedPayAmount > 0 ? 'Record Partial Payout' : 'Confirm Full Payout'}
              </button>
            </div>
          </form>
        </EntryFormModal>
      )}
    </div>
  );
};
export default StaffDetail;
