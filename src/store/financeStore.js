import { create } from 'zustand';
import client from '../api/client';

export const useFinanceStore = create((set, get) => {
  return {
    billing: [],
    billingAuditLogs: [],
    purchases: [],
    expenses: [],
    ledger: [],
    adjustments: [],
    categories: [],
    dashboardSummary: null,
    auditLogs: [],
    reportData: null,
    toast: null,

    // Trigger toast notification helper
    setToast: (toast) => {
      set({ toast });
      if (toast) {
        setTimeout(() => set({ toast: null }), 4000);
      }
    },

    // 0. FETCH ACTIONS
    fetchCategories: async () => {
      try {
        const response = await client.get('categories/');
        set({ categories: response.data });
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    },

    fetchBilling: async () => {
      try {
        const response = await client.get('billing/');
        set({ billing: response.data });
      } catch (err) {
        console.error('Failed to fetch billing:', err);
      }
    },

    fetchBillingAuditLogs: async (dateStr = '') => {
      try {
        const url = dateStr ? `billing/audit-logs/?date=${encodeURIComponent(dateStr)}` : 'billing/audit-logs/';
        const response = await client.get(url);
        if (!dateStr) {
          set({ billingAuditLogs: response.data });
        }
        return response.data;
      } catch (err) {
        console.error('Failed to fetch billing audit logs:', err);
        return [];
      }
    },

    fetchBillingDaySummary: async (dateStr) => {
      try {
        const response = await client.get(`billing/day-summary/?date=${encodeURIComponent(dateStr)}`);
        return response.data;
      } catch (err) {
        console.error('Failed to fetch billing day summary:', err);
        return null;
      }
    },

    fetchPurchases: async () => {
      try {
        const response = await client.get('purchases/');
        set({ purchases: response.data });
      } catch (err) {
        console.error('Failed to fetch purchases:', err);
      }
    },

    fetchExpenses: async () => {
      try {
        const response = await client.get('expenses/');
        set({ expenses: response.data });
      } catch (err) {
        console.error('Failed to fetch expenses:', err);
      }
    },

    fetchLedger: async () => {
      try {
        const response = await client.get('ledger/');
        set({ ledger: response.data });
      } catch (err) {
        console.error('Failed to fetch ledger:', err);
      }
    },

    fetchAdjustments: async () => {
      try {
        const response = await client.get('adjustments/');
        set({ adjustments: response.data });
      } catch (err) {
        console.error('Failed to fetch adjustments:', err);
      }
    },

    fetchDashboardSummary: async (dateStr = '') => {
      try {
        const url = dateStr
          ? `dashboard/summary/?date=${encodeURIComponent(dateStr)}`
          : 'dashboard/summary/';
        const response = await client.get(url);
        set({ dashboardSummary: response.data });
        return response.data;
      } catch (err) {
        console.error('Failed to fetch dashboard summary:', err);
        return null;
      }
    },

    fetchAuditLogs: async (limit = 200) => {
      try {
        const response = await client.get(`audit-logs/?limit=${encodeURIComponent(limit)}`);
        set({ auditLogs: response.data });
        return response.data;
      } catch (err) {
        console.error('Failed to fetch audit logs:', err);
        return [];
      }
    },

    fetchReportSummary: async ({ mode = 'daily', date = '', month = '' } = {}) => {
      try {
        const params = new URLSearchParams({ mode });
        if (date) params.append('date', date);
        if (month) params.append('month', month);
        const response = await client.get(`reports/summary/?${params.toString()}`);
        set({ reportData: response.data });
        return response.data;
      } catch (err) {
        console.error('Failed to fetch report summary:', err);
        return null;
      }
    },

    exportReportCsv: async ({ mode = 'monthly', date = '', month = '' } = {}) => {
      try {
        const params = new URLSearchParams({ mode });
        if (date) params.append('date', date);
        if (month) params.append('month', month);
        const response = await client.get(`reports/export/?${params.toString()}`, {
          responseType: 'blob',
        });
        const disposition = response.headers?.['content-disposition'] || '';
        const match = disposition.match(/filename="?([^"]+)"?/i);
        const periodLabel = mode === 'monthly' ? month : (date || 'report');
        const filename = match ? match[1] : `financial-report-${mode}-${periodLabel}.csv`;

        const blobUrl = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);

        get().setToast({ type: 'success', message: `Exported ${filename}` });
        return true;
      } catch (err) {
        console.error('Failed to export report CSV:', err);
        get().setToast({ type: 'error', message: 'Failed to export CSV report' });
        return false;
      }
    },

    // 1. BILLING ACTIONS
    upsertBilling: async (payloadOrDate, ...rest) => {
      let payload;
      let user;
      if (typeof payloadOrDate === 'object' && payloadOrDate !== null) {
        payload = payloadOrDate;
        user = rest[0];
      } else {
        const [totalBills, cashAmount, gpayAmount, note, u] = rest;
        payload = {
          date: payloadOrDate,
          total_bills: totalBills,
          grand_total: Number(cashAmount || 0) + Number(gpayAmount || 0),
          gpay_amount: gpayAmount,
          note,
        };
        user = u;
      }

      const dateStr = payload.date;
      const existingBilling = get().billing;
      const existing = existingBilling.find(b => b.date === dateStr);

      try {
        let response;
        if (existing) {
          const patchPayload = { ...payload };
          delete patchPayload.date;
          response = await client.patch(`billing/${dateStr}/`, patchPayload);
        } else {
          response = await client.post('billing/', payload);
        }

        // Audit Log
        const auditMsg = `${existing ? 'Updated' : 'Created'} billing entry for ${dateStr} (Total: ₹${payload.grand_total})`;
        get().logAudit(user, auditMsg, 'DailyBilling', dateStr);

        // Reload data
        await Promise.all([
          get().fetchBilling(),
          get().fetchBillingAuditLogs(),
          user?.role === 'OWNER' ? get().fetchLedger() : Promise.resolve(),
        ]);
        get().setToast({ type: 'success', message: `Billing saved for ${dateStr}` });
        return response.data;
      } catch (err) {
        console.error('Failed to save billing:', err);
        let errorMsg = `Failed to save billing for ${dateStr}`;
        if (err.response && err.response.data) {
          const d = err.response.data;
          if (typeof d === 'string') errorMsg = d;
          else if (d.detail) errorMsg = d.detail;
          else {
            const firstKey = Object.keys(d)[0];
            if (firstKey) {
              const val = d[firstKey];
              errorMsg = Array.isArray(val) ? val[0] : String(val);
            }
          }
        }
        get().setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    deleteBilling: async (dateStr, user) => {
      try {
        await client.delete(`billing/${dateStr}/`);
        get().logAudit(user, `Deleted billing entry for ${dateStr}`, 'DailyBilling', dateStr);

        // Reload data
        await Promise.all([
          get().fetchBilling(),
          get().fetchBillingAuditLogs(),
          user?.role === 'OWNER' ? get().fetchLedger() : Promise.resolve(),
        ]);
        get().setToast({ type: 'warning', message: `Billing deleted for ${dateStr}` });
      } catch (err) {
        console.error('Failed to delete billing:', err);
        let errorMsg = 'Failed to delete billing';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || errorMsg;
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    // 2. PURCHASE ACTIONS
    addPurchase: async (purchaseData, user) => {
      try {
        const response = await client.post('purchases/', purchaseData);
        const name = response.data.vendor_name || (purchaseData.type === 'Supplier' ? purchaseData.supplier_name : purchaseData.purchased_from);
        
        get().logAudit(user, `Added ${purchaseData.type} purchase from ${name} (₹${purchaseData.amount})`, 'PurchaseEntry', response.data.id);

        // Reload data
        await Promise.all([
          get().fetchPurchases(),
          get().fetchExpenses(),
          get().fetchCategories(),
          user?.role === 'OWNER' ? get().fetchLedger() : Promise.resolve(),
        ]);
        if (purchaseData.vendor || response.data.vendor) {
          const { usePartiesStore } = await import('./partiesStore');
          await Promise.all([
            usePartiesStore.getState().fetchVendors(),
            usePartiesStore.getState().fetchVendorPayments(),
          ]);
        }
        get().setToast({ type: 'success', message: 'Purchase logged successfully' });
        return response.data;
      } catch (err) {
        console.error('Failed to add purchase:', err);
        let errorMsg = 'Failed to log purchase';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        get().setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    deletePurchase: async (purchaseId, user) => {
      const target = get().purchases.find(p => p.id === purchaseId);
      try {
        await client.delete(`purchases/${purchaseId}/`);
        get().logAudit(user, `Deleted purchase entry: ${target?.description} (₹${target?.amount})`, 'PurchaseEntry', purchaseId);

        // Reload data
        await Promise.all([
          get().fetchPurchases(),
          get().fetchExpenses(),
          user?.role === 'OWNER' ? get().fetchLedger() : Promise.resolve(),
        ]);
        if (target?.vendor) {
          const { usePartiesStore } = await import('./partiesStore');
          await Promise.all([
            usePartiesStore.getState().fetchVendors(),
            usePartiesStore.getState().fetchVendorPayments(),
          ]);
        }
        get().setToast({ type: 'warning', message: 'Purchase record deleted' });
      } catch (err) {
        console.error('Failed to delete purchase:', err);
        let errorMsg = 'Failed to delete purchase';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || errorMsg;
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    // 3. EXPENSE ACTIONS
    addExpense: async (expenseData, user) => {
      // Map string category name to category UUID
      const categoryObj = get().categories.find(c => c.name === expenseData.category);
      if (!categoryObj) {
        get().setToast({ type: 'error', message: `Unknown expense category: ${expenseData.category}` });
        return null;
      }

      const hasFileReceipt = typeof File !== 'undefined' && expenseData.receipt instanceof File;
      let requestBody;
      let requestConfig;

      if (hasFileReceipt) {
        const formData = new FormData();
        formData.append('date', expenseData.date);
        formData.append('category', categoryObj.id);
        formData.append('amount', String(expenseData.amount));
        formData.append('paid_to', expenseData.paid_to || '');
        if (expenseData.description) formData.append('description', expenseData.description);
        if (expenseData.note) formData.append('note', expenseData.note);
        formData.append('receipt', expenseData.receipt);
        requestBody = formData;
        requestConfig = { headers: { 'Content-Type': undefined } };
      } else {
        requestBody = {
          date: expenseData.date,
          category: categoryObj.id,
          amount: expenseData.amount,
          paid_to: expenseData.paid_to,
          description: expenseData.description || '',
          note: expenseData.note || '',
        };
      }

      try {
        const response = await client.post('expenses/', requestBody, requestConfig);

        // Reload data
        await Promise.all([
          get().fetchExpenses(),
          user?.role === 'OWNER' ? get().fetchLedger() : Promise.resolve(),
        ]);
        get().setToast({ type: 'success', message: 'Expense added successfully' });
        return response.data;
      } catch (err) {
        console.error('Failed to add expense:', err);
        let errorMsg = 'Failed to add expense';
        if (err.response && err.response.data) {
          const d = err.response.data;
          if (typeof d === 'string') errorMsg = d;
          else if (d.detail) errorMsg = d.detail;
          else {
            const firstKey = Object.keys(d)[0];
            if (firstKey) {
              const val = d[firstKey];
              errorMsg = Array.isArray(val) ? val[0] : String(val);
            }
          }
        }
        get().setToast({ type: 'error', message: errorMsg });
        return null;
      }
    },

    deleteExpense: async (expenseId, user) => {
      const target = get().expenses.find(e => e.id === expenseId);
      try {
        await client.delete(`expenses/${expenseId}/`);
        get().logAudit(user, `Deleted expense category ${target?.category_name} (₹${target?.amount})`, 'Expense', expenseId);

        // Reload data
        await get().fetchExpenses();
        await get().fetchLedger();
        get().setToast({ type: 'warning', message: 'Expense record deleted' });
      } catch (err) {
        console.error('Failed to delete expense:', err);
        let errorMsg = 'Failed to delete expense';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || errorMsg;
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    // Settings category configurations
    addCategory: async (name, isFixed, amount, user) => {
      try {
        const response = await client.post('categories/', {
          name,
          is_fixed: isFixed,
          fixed_amount: isFixed ? amount : 0
        });

        get().logAudit(user, `Added expense category: ${name}`, 'ExpenseCategory', response.data.id);

        // Reload data
        await get().fetchCategories();
        get().setToast({ type: 'success', message: `Added category ${name}` });
      } catch (err) {
        console.error('Failed to add category:', err);
        let errorMsg = 'Failed to add category';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    deleteCategory: async (catId, user) => {
      const target = get().categories.find(c => c.id === catId);
      try {
        await client.delete(`categories/${catId}/`);
        get().logAudit(user, `Deleted expense category: ${target?.name}`, 'ExpenseCategory', catId);

        // Reload data
        await get().fetchCategories();
        get().setToast({ type: 'warning', message: `Deleted category ${target?.name}` });
      } catch (err) {
        console.error('Failed to delete category:', err);
        let errorMsg = 'Failed to delete category';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || errorMsg;
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    // 4. CASH ADJUSTMENT ACTIONS
    addAdjustment: async (dateStr, amount, reason, user) => {
      try {
        const response = await client.post('adjustments/', {
          date: dateStr,
          amount,
          reason
        });

        get().logAudit(user, `Made cash adjustment on ${dateStr}: ₹${amount} (${reason})`, 'CashAdjustment', response.data.id);

        // Reload data
        await get().fetchAdjustments();
        await get().fetchLedger();
        get().setToast({ type: 'success', message: 'Manual adjustment ledger entry saved' });
      } catch (err) {
        console.error('Failed to add adjustment:', err);
        let errorMsg = 'Failed to add adjustment';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    // 5. RECOMPUTE LEDGER
    recomputeLedger: async () => {
      // The backend cascades ledger balances automatically on daily billing, purchases, expenses or adjustments modifications.
      // Therefore, we simply reload the ledger state from the backend.
      await get().fetchLedger();
    },

    // Audit logs are now persisted server-side in PostgreSQL (GET /api/v1/audit-logs/).
    // Kept as a no-op helper for backwards compatibility with existing store callers.
    logAudit: () => {}
  };
});
