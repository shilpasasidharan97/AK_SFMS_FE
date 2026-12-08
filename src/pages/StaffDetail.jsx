import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { 
  ArrowLeft, 
  CalendarDays, 
  BadgeIndianRupee, 
  Phone, 
  Briefcase, 
  Calendar, 
  Coins, 
  UserX, 
  UserCheck,
  Plus,
  HelpCircle
} from 'lucide-react';

export const StaffDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, advances, attendance, salaries, updateStaff, deactivateStaff, activateStaff, giveAdvance, disburseSalary } = useStaffStore();

  const isOwner = currentUser?.role === 'OWNER';
  const isStaff = currentUser?.role === 'STAFF';

  // Access check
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

  const [activeTab, setActiveTab] = useState('attendance'); // attendance, salary, advances
  const [isAdvanceOpen, setIsAdvanceOpen] = useState(false);
  const [payRecord, setPayRecord] = useState(null);

  // Advance Form states
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [advDeduction, setAdvDeduction] = useState('');
  const [advDate, setAdvDate] = useState(new Date().toISOString().split('T')[0]);

  // Late Payout Modal Form states
  const [payMode, setPayMode] = useState('BANK_TRANSFER');
  const [payNetOverride, setPayNetOverride] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Calendar Month selection state
  const [calendarMonthStr, setCalendarMonthStr] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });

  // Find staff profile
  const member = useMemo(() => staff.find(s => s.id === id), [staff, id]);

  if (!member) {
    return (
      <div className="text-center p-8 bg-glass rounded-2xl border border-dark-border max-w-sm mx-auto mt-12 animate-fade-in">
        <h3 className="text-lg font-bold text-white mb-2">Profile Not Found</h3>
        <p className="text-xs text-gray-400 mb-4">The staff member profile does not exist or has been removed.</p>
        <button onClick={() => navigate('/staff')} className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold">
          Return to Directory
        </button>
      </div>
    );
  }

  // Filter attendance, salaries, advances for this staff
  const staffAttendance = useMemo(() => attendance.filter(a => a.staff_id === id), [attendance, id]);
  const staffSalaries = useMemo(() => salaries.filter(s => s.staff_id === id), [salaries, id]);
  const staffAdvances = useMemo(() => advances.filter(a => a.staff_id === id), [advances, id]);

  // Sum outstanding loan balances
  const outstandingAdvance = useMemo(() => {
    return staffAdvances.reduce((sum, a) => sum + a.remaining_balance, 0);
  }, [staffAdvances]);

  const handleToggleStatus = () => {
    if (member.is_active) {
      deactivateStaff(member.id, currentUser);
    } else {
      activateStaff(member.id, currentUser);
    }
  };

  const handleAdvanceSubmit = (e) => {
    e.preventDefault();
    giveAdvance(
      member.id,
      Number(advAmount),
      advReason,
      advDate,
      Number(advDeduction),
      currentUser
    );
    setIsAdvanceOpen(false);
    setAdvAmount('');
    setAdvReason('');
    setAdvDeduction('');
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

  // Compute attendance counts for the selected calendarMonthStr
  const attendanceCounts = useMemo(() => {
    let present = 0;
    let half = 0;
    let absent = 0;
    let leave = 0;

    staffAttendance.forEach(a => {
      if (a.date.startsWith(calendarMonthStr)) {
        if (a.status === 'PRESENT') present++;
        else if (a.status === 'HALF') half++;
        else if (a.status === 'ABSENT') absent++;
        else if (a.status === 'LEAVE') leave++;
      }
    });

    return { present, half, absent, leave };
  }, [staffAttendance, calendarMonthStr]);

  // Calendar render logic
  const calendarDays = useMemo(() => {
    const [year, month] = calendarMonthStr.split('-').map(Number);
    
    // First day of selected month (0 = Sun, 1 = Mon)
    const firstDay = new Date(year, month - 1, 1).getDay();
    // Total days in selected month
    const totalDays = new Date(year, month, 0).getDate();

    const days = [];
    
    // Empty padding slots
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = 0; i < offset; i++) {
      days.push({ day: '', status: 'NONE', dateStr: '' });
    }

    // Days slots
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const record = staffAttendance.find(a => a.date === dateStr);
      days.push({
        day: d,
        status: record ? record.status : 'UNMARKED',
        leaveType: record ? record.leave_type : '',
        dateStr
      });
    }

    return days;
  }, [staffAttendance, calendarMonthStr]);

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
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-primary to-emerald-600 flex items-center justify-center font-bold text-white text-2xl mx-auto shadow-lg shadow-green-500/10 mb-4">
              {member.name[0]}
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
                <span className="text-white font-bold">₹{member.base_salary.toLocaleString()} / Month</span>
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
                        <span>₹{adv.amount.toLocaleString()} Loan</span>
                        <span className="text-[10px] text-brand-warning">Bal: ₹{adv.remaining_balance.toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-gray-500 italic">"{adv.reason}"</p>
                      <div className="flex items-center justify-between text-[9px] text-gray-400 pt-1">
                        <span>Deduction: ₹{adv.monthly_deduction}/mo</span>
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
        <div className="lg:col-span-2 bg-glass border border-dark-border rounded-3xl p-6 shadow-xl flex flex-col justify-between min-h-[50vh]">
          <div>
            {/* Tab switchers */}
            <div className="flex border-b border-dark-border gap-4 mb-6">
              <button 
                onClick={() => setActiveTab('attendance')}
                className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 flex items-center gap-1.5 ${
                  activeTab === 'attendance' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                <span>Attendance Calendar</span>
              </button>
              <button 
                onClick={() => setActiveTab('salary')}
                className={`pb-2.5 text-xs font-bold font-heading transition-colors border-b-2 px-1 flex items-center gap-1.5 ${
                  activeTab === 'salary' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                <BadgeIndianRupee className="w-4 h-4" />
                <span>Salary History</span>
              </button>
            </div>

            {/* Attendance Calendar Tab */}
            {activeTab === 'attendance' && (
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
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider font-heading px-1 min-w-32 text-center">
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
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-success"></span>Present</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-warning"></span>Half-Day</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-brand-danger"></span>Absent</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-blue-500"></span>Leave</span>
                  </div>
                </div>

                {/* Counts display panel */}
                <div className="grid grid-cols-4 gap-2.5 p-3 bg-white/2 border border-white/5 rounded-2xl text-[10px] text-gray-400 text-center font-bold">
                  <div className="space-y-0.5">
                    <span className="block text-brand-success">Present</span>
                    <span className="text-xs font-bold text-white">{attendanceCounts.present} Days</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-brand-warning">Half-Day</span>
                    <span className="text-xs font-bold text-white">{attendanceCounts.half} Days</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-brand-danger">Absent</span>
                    <span className="text-xs font-bold text-white">{attendanceCounts.absent} Days</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-blue-400">Leave</span>
                    <span className="text-xs font-bold text-white">{attendanceCounts.leave} Days</span>
                  </div>
                </div>

                {/* Calendar calendar grid (Mon - Sun headers) */}
                <div className="grid grid-cols-7 gap-1.5 text-center mt-4">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                    <div key={day} className="text-[10px] font-bold text-gray-500 py-1">{day}</div>
                  ))}
                  
                  {calendarDays.map((cell, idx) => {
                    let cellClass = 'bg-white/2 text-gray-500 border border-transparent';
                    if (cell.day) {
                      if (cell.status === 'PRESENT') cellClass = 'bg-emerald-500/10 border border-brand-success/30 text-brand-success';
                      else if (cell.status === 'HALF') cellClass = 'bg-amber-500/10 border border-brand-warning/30 text-brand-warning';
                      else if (cell.status === 'ABSENT') cellClass = 'bg-rose-500/10 border border-brand-danger/30 text-rose-400';
                      else if (cell.status === 'LEAVE') cellClass = 'bg-blue-500/10 border border-blue-500/30 text-blue-400';
                      else cellClass = 'bg-white/4 border border-white/5 text-gray-300';
                    } else {
                      cellClass = 'opacity-0 pointer-events-none';
                    }

                    return (
                      <div 
                        key={idx}
                        className={`h-10 rounded-xl flex items-center justify-center text-xs font-semibold font-sans relative group select-none ${cellClass}`}
                        title={cell.dateStr}
                      >
                        {cell.day}
                        {cell.day && cell.status !== 'UNMARKED' && (
                          <span className="absolute bottom-1 w-1 h-1 rounded-full bg-current opacity-70"></span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Salary History Tab */}
            {activeTab === 'salary' && (
              <div className="space-y-4">
                <div className="border border-dark-border rounded-2xl overflow-hidden bg-white/1">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-dark-border bg-white/2">
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Month</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Days Present</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Gross Salary</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Deductions</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Net Paid</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase">Paid Date</th>
                        <th className="px-4 py-3 text-gray-400 font-bold uppercase text-center">Status / Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-border text-gray-300">
                      {staffSalaries.length > 0 ? (
                        staffSalaries.map(sal => (
                          <tr key={sal.id} className="hover:bg-white/1">
                            <td className="px-4 py-3 font-semibold text-white">{sal.month}</td>
                            <td className="px-4 py-3">{Number(sal.present_days)} / {sal.working_days}</td>
                            <td className="px-4 py-3">₹{Number(sal.gross).toLocaleString()}</td>
                            <td className="px-4 py-3 text-rose-400">
                              ₹{(Number(sal.advance_deduction) + Number(sal.other_deduction)).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-brand-success font-bold">
                              ₹{Number(sal.net).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 font-sans text-gray-400">{sal.paid_on || 'Pending'}</td>
                            <td className="px-4 py-3 text-center">
                              {sal.is_paid ? (
                                <span className="text-[10px] text-brand-success bg-brand-success/10 px-2 py-1 rounded-full font-bold uppercase">
                                  Paid ({sal.mode === 'BANK_TRANSFER' ? 'Bank' : 'Cash'})
                                </span>
                              ) : (
                                isOwner ? (
                                  <button
                                    onClick={() => {
                                      setPayRecord(sal);
                                      setPayNetOverride(sal.net);
                                      setPayMode('BANK_TRANSFER');
                                      setPayNotes('');
                                    }}
                                    className="bg-brand-primary hover:bg-green-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold"
                                  >
                                    Pay Salary
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-brand-warning bg-brand-warning/10 px-2 py-1 rounded-full font-bold uppercase">
                                    Pending Payout
                                  </span>
                                )
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="text-center py-8 text-gray-500">No salary payment records found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Advance Modal */}
      <EntryFormModal 
        isOpen={isAdvanceOpen}
        onClose={() => setIsAdvanceOpen(false)}
        title={`Disburse Advance Salary Loan to ${member.name}`}
      >
        <form onSubmit={handleAdvanceSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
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
              className="px-5 py-2 bg-brand-primary hover:bg-green-600 text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
            >
              Disburse & Log Outflow
            </button>
          </div>
        </form>
      </EntryFormModal>

      {/* Late Payout Modal Form */}
      {payRecord && (
        <EntryFormModal
          isOpen={!!payRecord}
          onClose={() => setPayRecord(null)}
          title={`Disburse Late Payout for ${payRecord.month} (${member.name})`}
        >
          <form onSubmit={(e) => {
            e.preventDefault();
            disburseSalary(payRecord.id, payMode, payNotes, Number(payNetOverride), currentUser);
            setPayRecord(null);
          }} className="space-y-4 text-left">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Payment Mode</label>
              <div className="grid grid-cols-2 gap-2">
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
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Net Payout Override (₹)</label>
              <input 
                type="number"
                required
                value={payNetOverride}
                onChange={(e) => setPayNetOverride(e.target.value)}
                placeholder="10000"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Disbursement Notes</label>
              <textarea 
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Late disbursement details..."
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
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                Confirm Payout
              </button>
            </div>
          </form>
        </EntryFormModal>
      )}
    </div>
  );
};
export default StaffDetail;
