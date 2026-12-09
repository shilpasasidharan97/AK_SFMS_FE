import { useState, useMemo, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import {
  Calendar,
  UserCheck,
  CheckCircle2,
  Save,
  Clock,
  ShieldAlert,
  Check,
  X,
  Plus,
  Minus,
  Eye
} from 'lucide-react';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatHours = (val) => {
  const num = Number(val || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
};

export const Attendance = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, attendance, saveBulkAttendance, approveAttendance, rejectAttendance } = useStaffStore();

  const todayStr = getTodayLocalStr();
  const [date, setDate] = useState(todayStr);
  const dateInputRef = useRef(null);
  // Draft overrides keyed by `${date}:${staff_id}` -> { status, hours_worked }
  const [draftEdits, setDraftEdits] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const isOwner = currentUser?.role === 'OWNER';
  const activeStaff = useMemo(() => staff.filter(s => s.is_active), [staff]);

  // All pending approval dates (for Admin review queue)
  const pendingApprovalGroups = useMemo(() => {
    const groups = {};
    attendance
      .filter(a => a.approval_status === 'PENDING' || a.approval_status === 'PENDING_EDIT')
      .forEach(rec => {
        if (!groups[rec.date]) {
          groups[rec.date] = {
            date: rec.date,
            submittedBy: rec.submitted_by_name || 'Manager',
            hasEdit: false,
            records: []
          };
        }
        if (rec.approval_status === 'PENDING_EDIT') {
          groups[rec.date].hasEdit = true;
        }
        groups[rec.date].records.push(rec);
      });

    return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance]);

  const dayRecords = useMemo(() => attendance.filter(a => a.date === date), [attendance, date]);

  const dayApprovalSummary = useMemo(() => {
    if (dayRecords.length === 0) return 'UNMARKED';
    if (dayRecords.some(r => r.approval_status === 'PENDING_EDIT')) return 'PENDING_EDIT';
    if (dayRecords.some(r => r.approval_status === 'PENDING')) return 'PENDING';
    if (dayRecords.some(r => r.approval_status === 'REJECTED')) return 'REJECTED';
    return 'APPROVED';
  }, [dayRecords]);

  // Build derived grid rows combining saved records + unsaved local edits
  const gridData = useMemo(() => {
    return activeStaff.map(member => {
      const rec = dayRecords.find(r => r.staff_id === member.id);
      const fullHrs = Number(member.full_day_hours || 12);
      const halfHrs = Number(member.half_day_hours || 6);
      const key = `${date}:${member.id}`;
      const draft = draftEdits[key];

      // Determine base status & hours from DB record (leave unselected for unmarked rows)
      let baseStatus = '';
      let baseHours = '';
      if (rec) {
        if (rec.approval_status === 'PENDING_EDIT' && rec.pending_status) {
          baseStatus = rec.pending_status;
          baseHours = Number(rec.pending_hours_worked ?? 0);
        } else {
          baseStatus = rec.status === 'HALFDAY' ? 'HALF' : rec.status;
          baseHours = Number(rec.hours_worked ?? (baseStatus === 'PRESENT' ? fullHrs : baseStatus === 'HALF' ? halfHrs : 0));
        }
      }

      const status = draft ? draft.status : baseStatus;
      const hoursWorked = draft ? draft.hours_worked : baseHours;

      return {
        staff_id: member.id,
        name: member.name,
        designation: member.designation,
        hourly_rate: Number(member.hourly_rate || 0),
        full_day_hours: fullHrs,
        half_day_hours: halfHrs,
        status,
        hours_worked: hoursWorked,
        approval_status: rec ? rec.approval_status : 'UNMARKED',
        approved_status: rec ? rec.status : null,
        approved_hours: rec ? Number(rec.hours_worked || 0) : null,
        isModified: !!draft
      };
    });
  }, [activeStaff, dayRecords, date, draftEdits]);

  const setRowDraft = (staffId, status, hoursWorked) => {
    const key = `${date}:${staffId}`;
    setDraftEdits(prev => ({
      ...prev,
      [key]: { status, hours_worked: hoursWorked }
    }));
  };

  const handleStatusPreset = (row, nextStatus) => {
    let nextHours = '';
    if (nextStatus === 'PRESENT') {
      nextHours = row.full_day_hours;
    } else if (nextStatus === 'HALF') {
      nextHours = row.half_day_hours;
    } else if (nextStatus === 'ABSENT' || nextStatus === 'LEAVE') {
      nextHours = 0;
    } else if (nextStatus === 'CUSTOM') {
      // Do not prefill a default value; user must enter custom hours explicitly
      nextHours = '';
    }
    setRowDraft(row.staff_id, nextStatus, nextHours);
  };

  const handleHoursChange = (row, rawVal) => {
    if (rawVal === '') {
      setRowDraft(row.staff_id, row.status === 'CUSTOM' ? 'CUSTOM' : '', '');
      return;
    }
    let val = Number(rawVal);
    if (Number.isNaN(val)) return;
    if (val < 0) val = 0;
    if (val > 24) val = 24;

    let derivedStatus = 'CUSTOM';
    if (val === 0) {
      derivedStatus = row.status === 'LEAVE' ? 'LEAVE' : 'ABSENT';
    } else if (val === row.full_day_hours && row.status !== 'CUSTOM') {
      derivedStatus = 'PRESENT';
    } else if (val === row.half_day_hours && row.status !== 'CUSTOM') {
      derivedStatus = 'HALF';
    }

    setRowDraft(row.staff_id, derivedStatus, val);
  };

  const handleStepHours = (row, delta) => {
    if (row.hours_worked === '' && delta < 0) return;
    const current = Number(row.hours_worked || 0);
    const next = Math.min(24, Math.max(0, Math.round((current + delta) * 2) / 2));
    handleHoursChange(row, next);
  };

  const isRowValid = (row) => {
    if (!row.status) return false;
    if (row.status === 'ABSENT' || row.status === 'LEAVE') return true;
    return row.hours_worked !== '' && !Number.isNaN(Number(row.hours_worked)) && Number(row.hours_worked) > 0 && Number(row.hours_worked) <= 24;
  };

  const incompleteCount = useMemo(
    () => gridData.filter(r => !isRowValid(r)).length,
    [gridData]
  );

  const isAllRowsValid = gridData.length > 0 && incompleteCount === 0;

  const clearDateDrafts = (targetDate) => {
    setDraftEdits(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        if (k.startsWith(`${targetDate}:`)) delete next[k];
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!isAllRowsValid || isSaving) return;
    setIsSaving(true);
    const payload = gridData.map(r => ({
      staff_id: r.staff_id,
      status: r.status,
      hours_worked: r.status === 'ABSENT' || r.status === 'LEAVE' ? 0 : Number(r.hours_worked || 0)
    }));
    const res = await saveBulkAttendance(date, payload, currentUser);
    if (res) {
      clearDateDrafts(date);
    }
    setIsSaving(false);
  };

  const handleApproveDate = async (targetDate) => {
    await approveAttendance(targetDate, currentUser);
    clearDateDrafts(targetDate);
  };

  const handleRejectDate = async (targetDate) => {
    await rejectAttendance(targetDate, currentUser);
    clearDateDrafts(targetDate);
  };

  const totalDayHours = useMemo(
    () => gridData.reduce((sum, r) => sum + Number(r.hours_worked || 0), 0),
    [gridData]
  );

  const totalDayWages = useMemo(
    () => gridData.reduce((sum, r) => sum + Number(r.hours_worked || 0) * r.hourly_rate, 0),
    [gridData]
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Daily Attendance & Hours Entry</h1>
          <p className="text-xs text-gray-400 mt-1">
            Mark Full Day (12h), Half Day (6h), Custom hours (e.g., 13h for +1h extra), Absent, or Leave (unpaid).
          </p>
        </div>

        {/* Date Selector */}
        <div
          onClick={() => {
            dateInputRef.current?.focus();
            dateInputRef.current?.showPicker?.();
          }}
          className="w-full sm:w-auto flex items-center justify-center sm:justify-start gap-2.5 bg-glass border border-dark-border hover:border-brand-primary/40 px-3 py-1.5 rounded-xl text-xs cursor-pointer transition-colors"
        >
          <Calendar className="w-4 h-4 text-brand-primary pointer-events-none" />
          <input
            ref={dateInputRef}
            type="date"
            value={date}
            max={todayStr}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.showPicker?.();
            }}
            onChange={(e) => {
              const val = e.target.value;
              if (val && val <= todayStr) {
                setDate(val);
              }
            }}
            className="bg-transparent border-0 text-white font-semibold font-sans focus:outline-none cursor-pointer"
          />
        </div>
      </div>

      {/* Admin Pending Approval Queue */}
      {isOwner && pendingApprovalGroups.length > 0 && (
        <div className="bg-amber-950/25 border border-amber-500/30 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <ShieldAlert className="w-5 h-5 text-brand-warning" />
              <div>
                <h2 className="text-sm font-bold font-heading text-white">
                  Pending Attendance Approvals ({pendingApprovalGroups.length})
                </h2>
                <p className="text-[11px] text-amber-200/75">
                  Review manager-submitted entries or edit requests before they apply to hourly payroll.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {pendingApprovalGroups.map(group => (
              <div
                key={group.date}
                className="p-4 bg-slate-900/70 border border-white/10 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-white">{group.date}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                      {group.hasEdit ? 'Edit Request' : 'New Entry'}
                    </span>
                    <span className="text-[11px] text-gray-400">
                      Submitted by <strong className="text-gray-200">{group.submittedBy}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {group.records.map(rec => (
                      <span
                        key={rec.id}
                        className="text-[10px] bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg text-gray-300"
                      >
                        <strong className="text-white">{rec.staff_name || 'Staff'}:</strong>{' '}
                        {rec.approval_status === 'PENDING_EDIT' ? (
                          <span>
                            {formatHours(rec.hours_worked)}h →{' '}
                            <strong className="text-amber-400">{formatHours(rec.pending_hours_worked)}h</strong>
                          </span>
                        ) : (
                          <strong className="text-brand-primary">{formatHours(rec.hours_worked)}h ({rec.status})</strong>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDate(group.date)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 border border-dark-border text-gray-300 hover:text-white transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectDate(group.date)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveDate(group.date)}
                    className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-brand-success hover:bg-emerald-600 text-white transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Role & Approval Status Banner */}
      {!isOwner && (
        <div className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
          dayApprovalSummary === 'PENDING' || dayApprovalSummary === 'PENDING_EDIT'
            ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
            : dayApprovalSummary === 'REJECTED'
              ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
              : 'bg-brand-primary/10 border-brand-primary/20 text-brand-primary'
        }`}>
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            {dayApprovalSummary === 'PENDING' && `Your attendance entry for ${date} is awaiting Admin approval before counting toward payroll.`}
            {dayApprovalSummary === 'PENDING_EDIT' && `Your edit request for ${date} is pending Admin approval. Previously approved hours stay active until approved.`}
            {dayApprovalSummary === 'REJECTED' && `Your previous submission for ${date} was rejected by Admin. You can revise and resubmit below.`}
            {dayApprovalSummary === 'APPROVED' && `Attendance for ${date} is approved. Any changes you make will be sent as an edit request for Admin approval.`}
            {dayApprovalSummary === 'UNMARKED' && `New attendance entries submitted by non-admin roles require Admin approval.`}
          </span>
        </div>
      )}

      {/* Main checklist table */}
      <div className="bg-glass border border-dark-border rounded-3xl overflow-hidden shadow-2xl p-3 sm:p-6 space-y-6">
        <div className="border border-white/5 rounded-2xl overflow-x-auto bg-white/2">
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-dark-border bg-white/3 whitespace-nowrap">
                <th className="px-4 py-4 text-gray-400 font-bold uppercase">Staff Member</th>
                <th className="px-4 py-4 text-gray-400 font-bold uppercase text-center">Shift Preset</th>
                <th className="px-4 py-4 text-gray-400 font-bold uppercase text-center">Hours Worked</th>
                <th className="px-4 py-4 text-gray-400 font-bold uppercase text-right">Day Pay Est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {gridData.map(row => {
                const estPay = Number(row.hours_worked || 0) * row.hourly_rate;
                const isZeroStatus = row.status === 'ABSENT' || row.status === 'LEAVE';

                return (
                  <tr key={row.staff_id} className="hover:bg-white/1 transition-colors">
                    <td className="px-4 py-4">
                      <div className="font-semibold text-white">{row.name}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{row.designation}</span>
                        <span>•</span>
                        <span className="text-brand-primary font-semibold">₹{row.hourly_rate.toLocaleString()}/hr</span>
                        {row.approval_status === 'PENDING' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[9px] font-bold uppercase">Pending</span>
                        )}
                        {row.approval_status === 'PENDING_EDIT' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[9px] font-bold uppercase">
                            Edit: {formatHours(row.approved_hours)}h → {formatHours(row.hours_worked)}h
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status Toggle Buttons (No Paid Leave) */}
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {[
                          { status: 'PRESENT', label: `Full (${formatHours(row.full_day_hours)}h)`, activeCls: 'bg-brand-success text-white border-brand-success' },
                          { status: 'HALF', label: `Half (${formatHours(row.half_day_hours)}h)`, activeCls: 'bg-brand-warning text-white border-brand-warning' },
                          { status: 'CUSTOM', label: 'Custom', activeCls: 'bg-cyan-600 text-white border-cyan-500' },
                          { status: 'ABSENT', label: 'Absent', activeCls: 'bg-brand-danger text-white border-brand-danger' },
                          { status: 'LEAVE', label: 'Leave (0h)', activeCls: 'bg-blue-500 text-white border-blue-500' }
                        ].map(btn => (
                          <button
                            key={btn.status}
                            type="button"
                            onClick={() => handleStatusPreset(row, btn.status)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold transition-all ${
                              row.status === btn.status
                                ? btn.activeCls
                                : 'border-dark-border bg-white/3 text-gray-400 hover:text-white'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </td>

                    {/* Hours Worked Input with -1h / +1h quick steppers */}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStepHours(row, -1)}
                          className="p-1.5 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                          title="Subtract 1 hour"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <div className="relative w-20">
                          <input
                            type="number"
                            min="0"
                            max="24"
                            step="0.5"
                            placeholder={row.status === 'CUSTOM' ? 'Hrs' : '—'}
                            value={isZeroStatus ? 0 : row.hours_worked}
                            onChange={(e) => handleHoursChange(row, e.target.value)}
                            className={`w-full text-center text-xs font-bold bg-glass-input rounded-lg px-2 py-1.5 text-white ${
                              row.status === 'CUSTOM' && row.hours_worked === ''
                                ? 'border-cyan-500/70 ring-1 ring-cyan-500/40'
                                : ''
                            }`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleStepHours(row, 1)}
                          className="p-1.5 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                          title="Add 1 hour (e.g. Full Day + 1h = 13h)"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="text-[10px] text-gray-400 font-semibold w-5">hr</span>
                      </div>
                    </td>

                    {/* Estimated Pay */}
                    <td className="px-4 py-4 text-right font-bold text-white whitespace-nowrap">
                      {row.status ? `₹${estPay.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : <span className="text-gray-500 font-normal">—</span>}
                    </td>
                  </tr>
                );
              })}
              {gridData.length === 0 && (
                <tr>
                  <td colSpan="4" className="text-center py-10 text-gray-500 text-xs">
                    No active staff profiles found. Add staff in Staff Profiles first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Totals & Submit Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-dark-border pt-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 bg-white/5 border border-dark-border px-3 py-1.5 rounded-xl">
              <Clock className="w-4 h-4 text-brand-primary" />
              <span className="text-gray-400">Total Hours:</span>
              <span className="font-bold text-white">{formatHours(totalDayHours)} hrs</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/5 border border-dark-border px-3 py-1.5 rounded-xl">
              <UserCheck className="w-4 h-4 text-brand-success" />
              <span className="text-gray-400">Day Wage Est.:</span>
              <span className="font-bold text-brand-success">₹{totalDayWages.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </div>
            {incompleteCount > 0 && (
              <span className="text-amber-400 font-semibold text-[11px]">
                Select status &amp; hours for {incompleteCount} remaining staff member{incompleteCount > 1 ? 's' : ''}
              </span>
            )}
            {isOwner && dayApprovalSummary === 'APPROVED' && incompleteCount === 0 && (
              <span className="text-brand-success font-semibold text-[11px] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approved (Admin can edit anytime)</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {isOwner && (dayApprovalSummary === 'PENDING' || dayApprovalSummary === 'PENDING_EDIT') && (
              <button
                type="button"
                onClick={() => handleApproveDate(date)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Approve Pending</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={!isAllRowsValid || isSaving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold font-heading shadow-md bg-brand-primary hover:bg-green-600 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary text-white transition-all duration-200"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Saving...'
                  : isOwner
                    ? (dayApprovalSummary === 'APPROVED' ? 'Update & Approve Attendance' : 'Save & Approve Attendance')
                    : (dayApprovalSummary === 'APPROVED' || dayApprovalSummary === 'PENDING_EDIT'
                        ? 'Submit Edit for Admin Approval'
                        : 'Submit for Admin Approval')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Attendance;
