import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import { EntryFormModal } from '../components/EntryFormModal';
import { StatCard } from '../components/StatCard';
import { LandmarkIcon, Coins, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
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

export const Salary = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, salaries, attendance, generateSalariesForMonth, disburseSalary } = useStaffStore();
  const navigate = useNavigate();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr);
  const [activeSalaryId, setActiveSalaryId] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const hasAutoComputedRef = useRef(false);

  // Automatically compute the current month's salary sheet once when opening Salary Processing
  useEffect(() => {
    if (hasAutoComputedRef.current) return;
    hasAutoComputedRef.current = true;
    generateSalariesForMonth(getCurrentMonthStr());
  }, [generateSalariesForMonth]);

  // Disbursement Form states
  const [paymentMode, setPaymentMode] = useState(''); // CASH / BANK_TRANSFER
  const [payAmount, setPayAmount] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');

  // Load / Generate salaries for the selected month
  const handleLoadSalaries = () => {
    generateSalariesForMonth(selectedMonth);
  };

  // Filter salaries for selected YYYY-MM
  const monthSalaries = useMemo(() => {
    return salaries.filter(s => s.month === selectedMonth);
  }, [salaries, selectedMonth]);

  const activeSalary = useMemo(
    () => salaries.find(s => s.id === activeSalaryId) || null,
    [salaries, activeSalaryId]
  );

  // Warn if there are unapproved attendance entries in the selected month
  const pendingMonthApprovals = useMemo(() => {
    return attendance.filter(
      a => a.date.startsWith(selectedMonth) && (a.approval_status === 'PENDING' || a.approval_status === 'PENDING_EDIT')
    ).length;
  }, [attendance, selectedMonth]);

  // Totals calculations (supports partial payments)
  const totals = useMemo(() => {
    let totalHours = 0;
    let gross = 0;
    let ded = 0;
    let net = 0;
    let paid = 0;
    let pending = 0;

    monthSalaries.forEach(s => {
      const hrs = Number(s.total_hours || 0);
      const g = Number(s.gross || 0);
      const adv = Number(s.advance_deduction || 0);
      const oth = Number(s.other_deduction || 0);
      const n = Number(s.net || 0);
      const paidAmt = Number(s.amount_paid ?? (s.is_paid ? n : 0));
      const remAmt = Number(s.remaining_amount ?? Math.max(0, n - paidAmt));

      totalHours += hrs;
      gross += g;
      ded += adv + oth;
      net += n;
      paid += paidAmt;
      pending += remAmt;
    });

    return { totalHours, gross, ded, net, paid, pending };
  }, [monthSalaries]);

  // Open disburse popup (prefill with remaining balance, user can edit to partial amount)
  const handleOpenPayout = (sal) => {
    const netVal = Number(sal.net || 0);
    const paidVal = Number(sal.amount_paid || 0);
    const remVal = Number(sal.remaining_amount ?? Math.max(0, netVal - paidVal));
    setActiveSalaryId(sal.id);
    setPayAmount(String(remVal));
    setPaymentMode('');
    setPayoutNotes('');
    setIsOpen(true);
  };

  const activeRemaining = activeSalary
    ? Number(activeSalary.remaining_amount ?? Math.max(0, Number(activeSalary.net || 0) - Number(activeSalary.amount_paid || 0)))
    : 0;

  const parsedPayAmount = Number(payAmount);
  const isDisburseValid = Boolean(
    activeSalary &&
    paymentMode &&
    String(payAmount).trim() !== '' &&
    !Number.isNaN(parsedPayAmount) &&
    parsedPayAmount > 0 &&
    parsedPayAmount <= activeRemaining
  );

  const handleDisburseSubmit = async (e) => {
    e.preventDefault();
    if (!isDisburseValid) return;
    const res = await disburseSalary(
      activeSalaryId,
      paymentMode,
      payoutNotes,
      parsedPayAmount,
      currentUser
    );
    if (res) {
      setIsOpen(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Hourly Payroll & Salaries</h1>
          <p className="text-xs text-gray-400 mt-1">
            Compute monthly salary sheets from approved hours worked × hourly rate, minus advance deductions.
          </p>
        </div>

        {/* Month Selector & Trigger */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="flex-1 sm:flex-none text-xs bg-glass-input rounded-xl px-3 py-2 text-white font-bold"
          />
          <button
            onClick={handleLoadSalaries}
            className="flex-1 sm:flex-none bg-brand-primary hover:bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-semibold font-heading shadow transition-colors whitespace-nowrap"
          >
            Compute Sheets
          </button>
        </div>
      </div>

      {/* Warning banner if selected month has unapproved manager attendance */}
      {pendingMonthApprovals > 0 && (
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-xs text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-brand-warning" />
            <span>
              <strong>{pendingMonthApprovals}</strong> attendance record(s) in {selectedMonth} are awaiting Admin approval and are excluded from payroll until approved.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/attendance')}
            className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-bold text-[11px] transition-colors shrink-0"
          >
            Review Approvals
          </button>
        </div>
      )}

      {/* Summary Stats widgets */}
      {monthSalaries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Hours Billed"
            value={`${formatHours(totals.totalHours)} hrs`}
            icon={Clock}
            color="emerald"
            description={`Across ${monthSalaries.length} active staff`}
          />
          <StatCard
            title="Gross Hourly Payroll"
            value={`₹${totals.gross.toLocaleString()}`}
            icon={Coins}
            color="violet"
            description="Total approved hours × hourly rate"
          />
          <StatCard
            title="Total Deductions"
            value={`₹${totals.ded.toLocaleString()}`}
            icon={Coins}
            color="rose"
            description="Advance repayments & other deductions"
          />
          <div className="bg-glass border border-dark-border rounded-2xl p-5 flex flex-col justify-between shadow-lg">
            <div>
              <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Net Payable ({`₹${totals.net.toLocaleString()}`})</span>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-xl font-bold text-brand-success">₹{totals.paid.toLocaleString()} Paid</span>
              </div>
            </div>
            <span className="text-xs text-rose-400 font-semibold mt-2">
              ₹{totals.pending.toLocaleString()} Pending
            </span>
          </div>
        </div>
      )}

      {/* Salary sheet log list */}
      <div className="bg-glass border border-dark-border rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4">
        <h3 className="text-sm font-bold font-heading text-white border-b border-dark-border pb-2">
          Monthly Hourly Payout Sheet: {selectedMonth}
        </h3>

        <div className="border border-white/5 rounded-2xl overflow-x-auto bg-white/2">
          <table className="w-full min-w-[760px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-dark-border bg-white/3 whitespace-nowrap">
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Staff Name</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Hourly Rate</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Total Hours</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Gross Computed</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Advances</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Other Ded.</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Net Payable</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase text-center">Disburse Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border text-gray-300">
              {monthSalaries.length > 0 ? (
                monthSalaries.map(sal => {
                  const member = staff.find(st => st.id === sal.staff_id);
                  const staffName = member?.name || 'Unknown';
                  const rateVal = Number(sal.hourly_rate_snapshot || member?.hourly_rate || 0);

                  return (
                    <tr key={sal.id} className="hover:bg-white/1">
                      <td className="px-5 py-4">
                        <span className="font-semibold text-white">{staffName}</span>
                      </td>
                      <td className="px-5 py-4">₹{rateVal.toLocaleString()} / hr</td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-white">{formatHours(sal.total_hours)} hrs</div>
                        <div className="text-[10px] text-gray-500">~{Number(sal.present_days || 0)} equiv. days</div>
                      </td>
                      <td className="px-5 py-4">₹{Number(sal.gross || 0).toLocaleString()}</td>
                      <td className="px-5 py-4 text-rose-400">
                        ₹{Number(sal.advance_deduction || 0).toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-rose-400">
                        {Number(sal.other_deduction || 0) > 0 ? `₹${Number(sal.other_deduction).toLocaleString()}` : '—'}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-bold text-white">₹{Number(sal.net || 0).toLocaleString()}</div>
                        {Number(sal.amount_paid || 0) > 0 && !sal.is_paid && (
                          <div className="text-[10px] text-amber-400 font-semibold mt-0.5">
                            Paid ₹{Number(sal.amount_paid).toLocaleString()} • Bal ₹{Number(sal.remaining_amount || 0).toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-center">
                        {sal.is_paid ? (
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold text-brand-success uppercase bg-brand-success/10 border border-brand-success/20 py-1 px-3 rounded-full whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Paid ({formatModeLabel(sal.mode)})</span>
                            </span>
                            {sal.payments?.length > 1 && (
                              <span className="text-[9px] text-gray-400">{sal.payments.length} installments</span>
                            )}
                          </div>
                        ) : Number(sal.amount_paid || 0) > 0 ? (
                          <div className="inline-flex flex-col items-center gap-1.5">
                            <span className="text-[9px] font-bold uppercase text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                              Partial ({formatModeLabel(sal.mode)})
                            </span>
                            <button
                              onClick={() => handleOpenPayout(sal)}
                              className="bg-brand-primary hover:bg-green-600 text-white py-1 px-3 rounded-lg text-[10px] font-bold tracking-wide transition-colors whitespace-nowrap"
                            >
                              Pay Balance
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleOpenPayout(sal)}
                            className="bg-brand-primary hover:bg-green-600 text-white py-1.5 px-4 rounded-xl text-[10px] font-bold tracking-wide transition-colors w-28"
                          >
                            Pay Salary
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="text-center py-10 text-gray-500 text-xs">
                    Select a month and click "Compute Sheets" to calculate hourly salary sheets.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Disburse Modal (Supports Partial & Full Payouts) */}
      {isOpen && activeSalary && (
        <EntryFormModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          title={Number(activeSalary.amount_paid || 0) > 0 ? 'Record Balance / Partial Payout' : 'Disburse Salary Payout'}
        >
          <form onSubmit={handleDisburseSubmit} className="space-y-4">
            {/* Balance Summary Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white/3 border border-white/10 rounded-xl text-center">
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Net Payable</span>
                <span className="text-xs font-bold text-white">₹{Number(activeSalary.net || 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Paid So Far</span>
                <span className="text-xs font-bold text-brand-success">₹{Number(activeSalary.amount_paid || 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-400">Remaining</span>
                <span className="text-xs font-bold text-amber-400">₹{activeRemaining.toLocaleString()}</span>
              </div>
            </div>

            {/* Prior Installments History */}
            {activeSalary.payments?.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[10px] uppercase font-semibold text-gray-400">Previous Installments</span>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {activeSalary.payments.map(p => (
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
                  onClick={() => setPaymentMode('BANK_TRANSFER')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    paymentMode === 'BANK_TRANSFER'
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-dark-border bg-white/3 text-gray-400'
                  }`}
                >
                  <LandmarkIcon className="w-4 h-4" />
                  <span>Bank Payout</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('CASH')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    paymentMode === 'CASH'
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-dark-border bg-white/3 text-gray-400'
                  }`}
                >
                  <Coins className="w-4 h-4" />
                  <span>Cash Drawer</span>
                </button>
              </div>
              {paymentMode && (
                <span className="text-[9px] text-gray-400 mt-1 block">
                  {paymentMode === 'BANK_TRANSFER'
                    ? 'Recorded in Cash Flow Ledger only (not added to daily Expenses).'
                    : "Recorded in today's Expenses & Cash Flow Ledger."}
                </span>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                <label className="block text-[10px] uppercase font-semibold text-gray-400">Amount Paying Now (₹)</label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(activeRemaining))}
                  className="text-[10px] font-bold text-brand-primary hover:underline"
                >
                  Full Balance (₹{activeRemaining.toLocaleString()})
                </button>
              </div>
              <input
                type="number"
                required
                min="0.01"
                max={activeRemaining}
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Enter full or partial amount"
                className="w-full text-xs bg-glass-input rounded-xl px-3 py-2.5 text-white font-bold"
              />
              {String(payAmount).trim() !== '' && !Number.isNaN(parsedPayAmount) && (
                <span className={`text-[10px] mt-1 block font-semibold ${
                  parsedPayAmount > activeRemaining
                    ? 'text-rose-400'
                    : parsedPayAmount < activeRemaining && parsedPayAmount > 0
                      ? 'text-amber-400'
                      : 'text-brand-success'
                }`}>
                  {parsedPayAmount > activeRemaining
                    ? `Cannot exceed remaining balance of ₹${activeRemaining.toLocaleString()}`
                    : parsedPayAmount < activeRemaining && parsedPayAmount > 0
                      ? `Partial payment — ₹${(activeRemaining - parsedPayAmount).toLocaleString()} will remain pending.`
                      : parsedPayAmount === activeRemaining
                        ? 'Final payment — settles salary in full.'
                        : 'Enter an amount greater than 0.'}
                </span>
              )}
            </div>

            <div>
              <label className="block text-[10px] uppercase font-semibold text-gray-400 mb-1">Disbursement Notes</label>
              <textarea
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                placeholder="Installment note, UPI/bank ref, etc."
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
                disabled={!isDisburseValid}
                className="px-5 py-2 bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white rounded-xl text-xs font-bold font-heading shadow-md transition-colors"
              >
                {parsedPayAmount < activeRemaining && parsedPayAmount > 0 ? 'Record Partial Payout' : 'Confirm Full Payout'}
              </button>
            </div>
          </form>
        </EntryFormModal>
      )}
    </div>
  );
};
export default Salary;
