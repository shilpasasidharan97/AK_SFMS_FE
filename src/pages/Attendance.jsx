import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useStaffStore } from '../store/staffStore';
import { Calendar, UserCheck, CheckCircle2, Save } from 'lucide-react';

export const Attendance = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const { staff, attendance, saveBulkAttendance } = useStaffStore();

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [gridData, setGridData] = useState([]);

  const activeStaff = staff.filter(s => s.is_active);

  // Load attendance records when date changes
  useEffect(() => {
    // For the selected date, find matching attendance records
    const dayRecords = attendance.filter(a => a.date === date);

    // Build the grid list
    const grid = activeStaff.map(member => {
      const rec = dayRecords.find(r => r.staff_id === member.id);
      return {
        staff_id: member.id,
        name: member.name,
        designation: member.designation,
        status: rec ? rec.status : 'PRESENT', // default to PRESENT for unmarked
        leave_type: rec ? rec.leave_type : 'PAID'
      };
    });

    setGridData(grid);
  }, [date, attendance, staff]);

  const isAlreadyMarked = attendance.some(a => a.date === date);

  // Update status for a specific staff member in grid
  const handleStatusChange = (staffId, status) => {
    if (isAlreadyMarked) return;
    setGridData(prev => prev.map(item => {
      if (item.staff_id === staffId) {
        return { ...item, status };
      }
      return item;
    }));
  };

  // Update leave type for a specific staff member
  const handleLeaveTypeChange = (staffId, leaveType) => {
    if (isAlreadyMarked) return;
    setGridData(prev => prev.map(item => {
      if (item.staff_id === staffId) {
        return { ...item, leave_type: leaveType };
      }
      return item;
    }));
  };

  const handleSave = () => {
    saveBulkAttendance(date, gridData, currentUser);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Daily Attendance Entry</h1>
          <p className="text-xs text-gray-400 mt-1">Submit bulk checklist registers for active staff members.</p>
        </div>

        {/* Date Selector */}
        <div className="flex items-center gap-2.5 bg-glass border border-dark-border px-3 py-1.5 rounded-xl text-xs">
          <Calendar className="w-4 h-4 text-brand-primary" />
          <input 
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-transparent border-0 text-white font-semibold font-sans focus:outline-none"
          />
        </div>
      </div>

      {/* Main checklist table */}
      <div className="bg-glass border border-dark-border rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6">
        <div className="border border-white/5 rounded-2xl overflow-hidden bg-white/2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-dark-border bg-white/3">
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Staff Name</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase">Role</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase text-center">Check-in Status</th>
                <th className="px-5 py-4 text-gray-400 font-bold uppercase text-center">Leave Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {gridData.map(row => (
                <tr key={row.staff_id} className="hover:bg-white/1 transition-colors">
                  <td className="px-5 py-4">
                    <span className="font-semibold text-white">{row.name}</span>
                  </td>
                  <td className="px-5 py-4 text-gray-400">
                    {row.designation}
                  </td>
                  
                  {/* Status Toggle Buttons */}
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-center gap-1.5 max-w-sm mx-auto">
                      {[
                        { status: 'PRESENT', label: 'Present' },
                        { status: 'HALF', label: 'Half-Day' },
                        { status: 'ABSENT', label: 'Absent' },
                        { status: 'LEAVE', label: 'Leave' }
                      ].map(btn => (
                        <button
                          key={btn.status}
                          type="button"
                          disabled={isAlreadyMarked}
                          onClick={() => handleStatusChange(row.staff_id, btn.status)}
                          className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-all ${
                            isAlreadyMarked ? 'cursor-not-allowed opacity-60' : ''
                          } ${
                            row.status === btn.status 
                              ? `${btn.status === 'PRESENT' ? 'bg-brand-success text-white border-brand-success' : 
                                   btn.status === 'HALF' ? 'bg-brand-warning text-white border-brand-warning' : 
                                   btn.status === 'ABSENT' ? 'bg-brand-danger text-white border-brand-danger' : 
                                   'bg-blue-500 text-white border-blue-500'}`
                              : `border-dark-border bg-white/3 text-gray-400 hover:text-white`
                          }`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </td>

                  {/* Leave Details Column */}
                  <td className="px-5 py-3 text-center">
                    {row.status === 'LEAVE' ? (
                      <select
                        value={row.leave_type}
                        disabled={isAlreadyMarked}
                        onChange={(e) => handleLeaveTypeChange(row.staff_id, e.target.value)}
                        className={`text-xs bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none ${
                          isAlreadyMarked ? 'opacity-60 cursor-not-allowed' : ''
                        }`}
                      >
                        <option value="PAID">Paid Leave</option>
                        <option value="UNPAID">Unpaid Leave</option>
                      </select>
                    ) : (
                      <span className="text-gray-500 text-[10px] italic">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Submit checklist action */}
        <div className="flex items-center justify-between border-t border-dark-border pt-4 mt-6">
          <div className="flex items-center gap-2 text-[10px] text-gray-400 font-medium">
            {isAlreadyMarked ? (
              <span className="text-brand-success font-semibold text-xs flex items-center gap-1.5 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-brand-success/20">
                <CheckCircle2 className="w-4 h-4 text-brand-success" />
                <span>Attendance Registered & Locked</span>
              </span>
            ) : (
              <>
                <UserCheck className="w-4 h-4 text-brand-success" />
                <span>Updates payroll deductions automatically</span>
              </>
            )}
          </div>
          
          <button 
            onClick={handleSave}
            disabled={isAlreadyMarked}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold font-heading shadow-md transition-all duration-200 ${
              isAlreadyMarked 
                ? 'bg-white/5 border border-dark-border text-gray-500 cursor-not-allowed shadow-none' 
                : 'bg-brand-primary hover:bg-green-600 text-white shadow-green-500/10'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isAlreadyMarked ? 'Attendance Saved' : 'Save Attendance Register'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
export default Attendance;
