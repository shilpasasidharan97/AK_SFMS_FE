import { create } from 'zustand';
import client from '../api/client';

export const useFinanceStore = create((set, get) => {
  return {
    billing: [],
    purchases: [],
    expenses: [],
    ledger: [],
    adjustments: [],
    categories: [],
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

    // 1. BILLING ACTIONS
    upsertBilling: async (dateStr, totalBills, cashAmount, gpayAmount, note, user) => {
      const grandTotal = cashAmount + gpayAmount;
      const existingBilling = get().billing;
      const existing = existingBilling.find(b => b.date === dateStr);
      
      try {
        if (existing) {
          await client.patch(`billing/${dateStr}/`, {
            total_bills: totalBills,
            cash_amount: cashAmount,
            gpay_amount: gpayAmount,
            note
          });
        } else {
          await client.post('billing/', {
            date: dateStr,
            total_bills: totalBills,
            cash_amount: cashAmount,
            gpay_amount: gpayAmount,
            note
          });
        }

        // Audit Log
        const auditMsg = `${existing ? 'Updated' : 'Created'} billing entry for ${dateStr} (Total: ₹${grandTotal})`;
        get().logAudit(user, auditMsg, 'DailyBilling', dateStr);

        // Reload data
        await get().fetchBilling();
        await get().fetchLedger();
        get().setToast({ type: 'success', message: `Billing saved for ${dateStr}` });
      } catch (err) {
        console.error('Failed to save billing:', err);
        let errorMsg = `Failed to save billing for ${dateStr}`;
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        get().setToast({ type: 'error', message: errorMsg });
      }
    },

    deleteBilling: async (dateStr, user) => {
      try {
        await client.delete(`billing/${dateStr}/`);
        get().logAudit(user, `Deleted billing entry for ${dateStr}`, 'DailyBilling', dateStr);

        // Reload data
        await get().fetchBilling();
        await get().fetchLedger();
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
        return;
      }

      const payload = {
        ...expenseData,
        category: categoryObj.id
      };

      try {
        const response = await client.post('expenses/', payload);
        get().logAudit(user, `Added expense category ${expenseData.category} (₹${expenseData.amount})`, 'Expense', response.data.id);

        // Reload data
        await get().fetchExpenses();
        await get().fetchLedger();
        get().setToast({ type: 'success', message: 'Expense added successfully' });
        return response.data;
      } catch (err) {
        console.error('Failed to add expense:', err);
        let errorMsg = 'Failed to add expense';
        if (err.response && err.response.data) {
          errorMsg = err.response.data.detail || JSON.stringify(err.response.data);
        }
        get().setToast({ type: 'error', message: errorMsg });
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

    // Audit logs proxy
    logAudit: (user, action, modelName, objectId) => {
      const auditLogs = JSON.parse(localStorage.getItem('sfms_audit_logs') || '[]');
      const newLog = {
        id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        user_name: user ? user.name : 'Unknown',
        user_role: user ? user.role : 'STAFF',
        action,
        model_name: modelName,
        object_id: String(objectId),
        timestamp: new Date().toISOString()
      };
      localStorage.setItem('sfms_audit_logs', JSON.stringify([newLog, ...auditLogs].slice(0, 200)));
    }
  };
});
