import { create } from 'zustand';
import client from '../api/client';
import { useFinanceStore } from './financeStore';

const extractErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val) && val.length > 0) return `${firstKey}: ${val[0]}`;
    if (typeof val === 'string') return val;
  }
  return fallback;
};

export const usePartiesStore = create((set, get) => ({
  vendors: [],
  vendorTypes: [],
  vendorPayments: [],

  fetchVendorTypes: async () => {
    try {
      const response = await client.get('vendor-types/');
      set({ vendorTypes: response.data });
    } catch (err) {
      console.error('Failed to fetch vendor types:', err);
    }
  },

  fetchVendors: async () => {
    try {
      const response = await client.get('vendors/');
      set({ vendors: response.data });
    } catch (err) {
      console.error('Failed to fetch vendors:', err);
    }
  },

  fetchVendorPayments: async () => {
    try {
      const response = await client.get('vendor-payments/');
      set({ vendorPayments: response.data });
    } catch (err) {
      console.error('Failed to fetch vendor payments:', err);
    }
  },

  addVendor: async (vendorData, user) => {
    const financeStore = useFinanceStore.getState();
    try {
      const response = await client.post('vendors/', vendorData);
      financeStore.logAudit(user, `Added vendor: ${vendorData.name}`, 'Vendor', response.data.id);
      await get().fetchVendors();
      financeStore.setToast({ type: 'success', message: `Vendor "${vendorData.name}" added successfully` });
      return response.data;
    } catch (err) {
      console.error('Failed to add vendor:', err);
      financeStore.setToast({ type: 'error', message: extractErrorMessage(err, 'Failed to add vendor') });
      return null;
    }
  },

  updateVendor: async (vendorId, vendorData, user) => {
    const financeStore = useFinanceStore.getState();
    try {
      const response = await client.patch(`vendors/${vendorId}/`, vendorData);
      financeStore.logAudit(user, `Updated vendor: ${response.data.name}`, 'Vendor', vendorId);
      await get().fetchVendors();
      financeStore.setToast({ type: 'success', message: `Vendor "${response.data.name}" updated` });
      return response.data;
    } catch (err) {
      console.error('Failed to update vendor:', err);
      financeStore.setToast({ type: 'error', message: extractErrorMessage(err, 'Failed to update vendor') });
      return null;
    }
  },

  setVendorActive: async (vendorId, isActive, user) => {
    const financeStore = useFinanceStore.getState();
    try {
      const response = await client.patch(`vendors/${vendorId}/`, { is_active: isActive });
      financeStore.logAudit(
        user,
        `${isActive ? 'Activated' : 'Deactivated'} vendor: ${response.data.name}`,
        'Vendor',
        vendorId
      );
      await get().fetchVendors();
      financeStore.setToast({
        type: isActive ? 'success' : 'warning',
        message: `Vendor "${response.data.name}" ${isActive ? 'activated' : 'deactivated'}`,
      });
      return response.data;
    } catch (err) {
      console.error('Failed to toggle vendor status:', err);
      financeStore.setToast({ type: 'error', message: extractErrorMessage(err, 'Failed to update vendor status') });
      return null;
    }
  },

  addVendorPayment: async (paymentData, user) => {
    const financeStore = useFinanceStore.getState();
    try {
      const response = await client.post('vendor-payments/', paymentData);
      financeStore.logAudit(
        user,
        `Paid ₹${paymentData.amount} to vendor ${response.data.vendor_name || ''} (${paymentData.payment_mode})`,
        'VendorPayment',
        response.data.id
      );

      await Promise.all([
        get().fetchVendors(),
        get().fetchVendorPayments(),
        financeStore.fetchPurchases(),
        financeStore.fetchExpenses(),
        financeStore.fetchCategories(),
        user?.role === 'OWNER' ? financeStore.fetchLedger() : Promise.resolve(),
      ]);

      financeStore.setToast({
        type: 'success',
        message: `Recorded ₹${Number(paymentData.amount).toLocaleString()} vendor payment`,
      });
      return response.data;
    } catch (err) {
      console.error('Failed to record vendor payment:', err);
      financeStore.setToast({ type: 'error', message: extractErrorMessage(err, 'Failed to record vendor payment') });
      return null;
    }
  },

  deleteVendorPayment: async (paymentId, user) => {
    const financeStore = useFinanceStore.getState();
    const target = get().vendorPayments.find(p => p.id === paymentId);
    try {
      await client.delete(`vendor-payments/${paymentId}/`);
      financeStore.logAudit(
        user,
        `Deleted vendor payment of ₹${target?.amount || 0} for ${target?.vendor_name || ''}`,
        'VendorPayment',
        paymentId
      );

      await Promise.all([
        get().fetchVendors(),
        get().fetchVendorPayments(),
        financeStore.fetchPurchases(),
        financeStore.fetchExpenses(),
        financeStore.fetchCategories(),
        user?.role === 'OWNER' ? financeStore.fetchLedger() : Promise.resolve(),
      ]);

      financeStore.setToast({ type: 'warning', message: 'Vendor payment deleted' });
      return true;
    } catch (err) {
      console.error('Failed to delete vendor payment:', err);
      financeStore.setToast({ type: 'error', message: extractErrorMessage(err, 'Failed to delete vendor payment') });
      return false;
    }
  },
}));
