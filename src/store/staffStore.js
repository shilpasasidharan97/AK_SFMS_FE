import { create } from 'zustand';
import client from '../api/client';
import { useFinanceStore } from './financeStore';

export const useStaffStore = create((set, get) => {
  return {
    staff: [],
    advances: [],
    attendance: [],
    salaries: [],

    // 0. FETCH ACTIONS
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
          base_salary: Number(staffData.base_salary),
          is_active: true
        });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Added staff profile: ${response.data.name}`, 'Staff', response.data.id);
        
        await get().fetchStaff();
        financeStore.setToast({ type: 'success', message: `Staff profile for ${response.data.name} created` });
        return response.data;
      } catch (err) {
        console.error('Failed to add staff:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to create staff profile';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
      }
    },

    updateStaff: async (staffId, updatedData, user) => {
      try {
        const response = await client.patch(`staff/${staffId}/`, {
          ...updatedData,
          base_salary: updatedData.base_salary ? Number(updatedData.base_salary) : undefined
        });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Updated staff profile: ${response.data.name}`, 'Staff', staffId);

        await get().fetchStaff();
        financeStore.setToast({ type: 'success', message: `Staff profile for ${response.data.name} updated` });
      } catch (err) {
        console.error('Failed to update staff:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to update staff profile';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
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
        await client.post('attendance/bulk-save/', {
          dateStr,
          gridRecords
        });

        // Audit Log
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Marked bulk attendance for date: ${dateStr}`, 'Attendance', dateStr);

        await get().fetchAttendance();
        financeStore.setToast({ type: 'success', message: `Attendance saved for ${dateStr}` });
      } catch (err) {
        console.error('Failed to save bulk attendance:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to save attendance';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
      }
    },

    // 3. ADVANCE ACTIONS
    giveAdvance: async (staffId, amount, reason, dateStr, monthlyDeduction, user) => {
      try {
        const response = await client.post('advances/', {
          staff_id: staffId,
          amount: Number(amount),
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

    disburseSalary: async (salaryId, paymentMode, notes, manualOverrideNet, user) => {
      const payload = {
        payment_mode: paymentMode,
        notes
      };
      if (manualOverrideNet !== undefined && manualOverrideNet !== '') {
        payload.net = Number(manualOverrideNet);
      }

      try {
        const response = await client.post(`salary/${salaryId}/disburse/`, payload);
        
        const targetSalary = get().salaries.find(s => s.id === salaryId);
        const staffName = get().staff.find(st => st.id === targetSalary?.staff_id)?.name || 'Staff Member';
        
        // Audit log & reload
        const financeStore = useFinanceStore.getState();
        financeStore.logAudit(user, `Disbursed salary of ₹${response.data.net} to ${staffName} for ${response.data.month}`, 'SalaryRecord', salaryId);
        
        await get().fetchSalaries();
        await get().fetchAdvances();
        await financeStore.fetchExpenses();
        await financeStore.fetchLedger();
        
        financeStore.setToast({ type: 'success', message: `Disbursed salary to ${staffName}` });
      } catch (err) {
        console.error('Failed to disburse salary:', err);
        const financeStore = useFinanceStore.getState();
        let errorMsg = 'Failed to disburse salary';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        financeStore.setToast({ type: 'error', message: errorMsg });
      }
    }
  };
});
