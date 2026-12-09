import { create } from 'zustand';
import client from '../api/client';
import { useFinanceStore } from './financeStore';

export const useStaffStore = create((set, get) => {
  return {
    staff: [],
    designations: [],
    advances: [],
    attendance: [],
    salaries: [],

    // 0. FETCH ACTIONS
    fetchDesignations: async () => {
      try {
        const response = await client.get('designations/');
        set({ designations: response.data });
      } catch (err) {
        console.error('Failed to fetch designations:', err);
      }
    },

    fetchStaff: async () => {
      try {
        const response = await client.get('staff/');
        set({ staff: response.data });
      } catch (err) {
        console.error('Failed to fetch staff profiles:', err);
      }
    },

    fetchAdvances: async () => {
      try {
        const response = await client.get('advances/');
        set({ advances: response.data });
      } catch (err) {
        console.error('Failed to fetch advance loans:', err);
      }
    },

    fetchAttendance: async () => {
      try {
        const response = await client.get('attendance/');
        set({ attendance: response.data });
      } catch (err) {
        console.error('Failed to fetch attendance records:', err);
      }
    },

    fetchSalaries: async () => {
      try {
        const response = await client.get('salary/');
        set({ salaries: response.data });
      } catch (err) {
        console.error('Failed to fetch salary slips:', err);
      }
    },

    // 1. STAFF PROFILE ACTIONS
    addStaff: async (staffData, user) => {
      try {
        const response = await client.post('staff/', {
          name: staffData.name,
          phone: staffData.phone,
          designation: staffData.designation,
          join_date: staffData.join_date,
          hourly_rate: Number(staffData.hourly_rate),
          full_day_hours: Number(staffData.full_day_hours || 12),
          half_day_hours: Number(staffData.half_day_hours || 6),
          is_active: true
        });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Added staff profile: ${response.data.name} (₹${response.data.hourly_rate}/hr)`, 'Staff', response.data.id);
        
        await get().fetchStaff();
        const usernameHint = response.data.user_username ? ` (Login: @${response.data.user_username})` : '';
        financeStore.setToast({ type: 'success', message: `Staff profile for ${response.data.name} created${usernameHint}` });
        return response.data;
      } catch (err) {
        console.error('Failed to add staff:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to create staff profile';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    updateStaff: async (staffId, updatedData, user) => {
      try {
        const payload = { ...updatedData };
        if (payload.hourly_rate !== undefined && payload.hourly_rate !== '') {
          payload.hourly_rate = Number(payload.hourly_rate);
        }
        if (payload.full_day_hours !== undefined && payload.full_day_hours !== '') {
          payload.full_day_hours = Number(payload.full_day_hours);
        }
        if (payload.half_day_hours !== undefined && payload.half_day_hours !== '') {
          payload.half_day_hours = Number(payload.half_day_hours);
        }

        const response = await client.patch(`staff/${staffId}/`, payload);

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Updated staff profile: ${response.data.name} (₹${response.data.hourly_rate}/hr)`, 'Staff', staffId);

        await get().fetchStaff();
        financeStore.setToast({ type: 'success', message: `Staff profile for ${response.data.name} updated` });
        return response.data;
      } catch (err) {
        console.error('Failed to update staff:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to update staff profile';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    deactivateStaff: async (staffId, user) => {
      try {
        const response = await client.patch(`staff/${staffId}/`, { is_active: false });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Deactivated staff profile: ${response.data.name}`, 'Staff', staffId);

        await get().fetchStaff();
        financeStore.setToast({ type: 'warning', message: `Staff profile for ${response.data.name} deactivated` });
      } catch (err) {
        console.error('Failed to deactivate staff:', err);
      }
    },

    activateStaff: async (staffId, user) => {
      try {
        const response = await client.patch(`staff/${staffId}/`, { is_active: true });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Reactivated staff profile: ${response.data.name}`, 'Staff', staffId);

        await get().fetchStaff();
        financeStore.setToast({ type: 'success', message: `Staff profile for ${response.data.name} reactivated` });
      } catch (err) {
        console.error('Failed to activate staff:', err);
      }
    },

    // 2. ATTENDANCE ACTIONS
    saveBulkAttendance: async (dateStr, gridRecords, user) => {
      try {
        const response = await client.post('attendance/bulk-save/', {
          dateStr,
          gridRecords: gridRecords.map(r => ({
            staff_id: r.staff_id,
            status: r.status,
            hours_worked: Number(r.hours_worked || 0),
          }))
        });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        const isPending = response.data?.approval_status === 'PENDING';
        financeStore.logAudit(
          user,
          isPending
            ? `Submitted attendance for Admin approval (${dateStr})`
            : `Saved & approved attendance for date: ${dateStr}`,
          'Attendance',
          dateStr
        );

        await get().fetchAttendance();
        financeStore.setToast({
          type: isPending ? 'warning' : 'success',
          message: response.data?.detail || `Attendance saved for ${dateStr}`
        });
        return response.data;
      } catch (err) {
        console.error('Failed to save bulk attendance:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to save attendance';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    approveAttendance: async (dateStr, user, staffId = null) => {
      try {
        const payload = { dateStr };
        if (staffId) payload.staff_id = staffId;
        const response = await client.post('attendance/approve/', payload);

        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Approved attendance for date: ${dateStr}`, 'Attendance', dateStr);

        await get().fetchAttendance();
        financeStore.setToast({ type: 'success', message: response.data?.detail || `Attendance approved for ${dateStr}` });
        return response.data;
      } catch (err) {
        console.error('Failed to approve attendance:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to approve attendance';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    rejectAttendance: async (dateStr, user, staffId = null) => {
      try {
        const payload = { dateStr };
        if (staffId) payload.staff_id = staffId;
        const response = await client.post('attendance/reject/', payload);

        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Rejected pending attendance for date: ${dateStr}`, 'Attendance', dateStr);

        await get().fetchAttendance();
        financeStore.setToast({ type: 'warning', message: response.data?.detail || `Attendance request rejected for ${dateStr}` });
        return response.data;
      } catch (err) {
        console.error('Failed to reject attendance:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to reject attendance';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    // 3. ADVANCE ACTIONS
    giveAdvance: async (staffId, amount, reason, dateStr, monthlyDeduction, user, paymentMode = 'CASH') => {
      try {
        const response = await client.post('advances/', {
          staff_id: staffId,
          amount: Number(amount),
          payment_mode: paymentMode,
          reason,
          given_on: dateStr,
          monthly_deduction: Number(monthlyDeduction)
        });

        // Audit Log and reload ledger
        const target = get().staff.find(s => s.id === staffId);
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Disbursed salary advance of ₹${amount} to ${target?.name}`, 'Advance', response.data.id);
        
        await get().fetchAdvances();
        await financeStore.fetchExpenses();
        await financeStore.fetchLedger();
        
        financeStore.setToast({ type: 'success', message: `Disbursed ₹${amount} advance to ${target?.name}` });
      } catch (err) {
        console.error('Failed to give advance:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to disburse advance';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
      }
    },

    // 4. SALARY PROCESSING ACTIONS
    generateSalariesForMonth: async (monthStr) => {
      try {
        const response = await client.post('salary/generate/', {
          month: monthStr
        });
        
        await get().fetchSalaries();
        return response.data;
      } catch (err) {
        console.error('Failed to generate salaries:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to generate salaries';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return [];
      }
    },

    disburseSalary: async (salaryId, paymentMode, notes, payAmount, user) => {
      const payload = {
        payment_mode: paymentMode,
        notes
      };
      if (payAmount !== undefined && payAmount !== '') {
        payload.amount = Number(payAmount);
      }

      try {
        const response = await client.post(`salary/${salaryId}/disburse/`, payload);
        
        const targetSalary = get().salaries.find(s => s.id === salaryId);
        const staffName = get().staff.find(st => st.id === targetSalary?.staff_id)?.name || 'Staff Member';
        const paidNow = Number(payAmount || response.data.amount_paid || 0);
        const isPartial = !response.data.is_paid;
        
        // Audit log & reload
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(
          user,
          `${isPartial ? 'Recorded partial salary payout' : 'Disbursed salary'} of ₹${paidNow} (${paymentMode}) to ${staffName} for ${response.data.month}`,
          'SalaryRecord',
          salaryId
        );
        
        await get().fetchSalaries();
        await get().fetchAdvances();
        await financeStore.fetchExpenses();
        await financeStore.fetchLedger();
        
        financeStore.setToast({
          type: 'success',
          message: isPartial
            ? `Recorded partial payout of ₹${paidNow.toLocaleString()} to ${staffName} (Bal: ₹${Number(response.data.remaining_amount || 0).toLocaleString()})`
            : `Settled salary for ${staffName}`
        });
        return response.data;
      } catch (err) {
        console.error('Failed to disburse salary:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to disburse salary';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
        return null;
      }
    }
  };
});
