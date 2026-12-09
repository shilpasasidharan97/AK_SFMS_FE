import { Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import { RoleGuard } from './RoleGuard';
import { Layout } from '../components/Layout';

// Pages
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import DailyBilling from '../pages/DailyBilling';
import Customers from '../pages/Customers';
import CustomerDetail from '../pages/CustomerDetail';
import Purchases from '../pages/Purchases';
import Vendors from '../pages/Vendors';
import VendorDetail from '../pages/VendorDetail';
import Expenses from '../pages/Expenses';
import CashFlow from '../pages/CashFlow';
import StaffList from '../pages/StaffList';
import StaffDetail from '../pages/StaffDetail';
import Attendance from '../pages/Attendance';
import Salary from '../pages/Salary';
import Notes from '../pages/Notes';
import Reports from '../pages/Reports';
import Settings from '../pages/Settings';

export const AppRouter = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login />} />

      {/* Secure Authenticated Private Routes */}
      <Route element={<PrivateRoute />}>
        {/* All layout pages wrap inside the sidebar shell */}
        <Route 
          path="/" 
          element={
            <Layout>
              <Dashboard />
            </Layout>
          } 
        />
        <Route 
          path="/billing" 
          element={
            <Layout>
              <DailyBilling />
            </Layout>
          } 
        />

        {/* Manager & Owner routes */}
        <Route 
          path="/customers" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Customers />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/customers/:id" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <CustomerDetail />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/purchases" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Purchases />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/vendors" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Vendors />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/vendors/:id" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <VendorDetail />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/expenses" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Expenses />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/attendance" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Attendance />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/notes" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'MANAGER']}>
                <Notes />
              </RoleGuard>
            </Layout>
          } 
        />

        {/* Owner-Only Routes */}
        <Route 
          path="/cashflow" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER']}>
                <CashFlow />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/staff" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER']}>
                <StaffList />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/staff/:id" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER', 'STAFF']}>
                <StaffDetail />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/salary" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER']}>
                <Salary />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/reports" 
          element={
            <Layout>
              <RoleGuard allowedRoles={['OWNER']}>
                <Reports />
              </RoleGuard>
            </Layout>
          } 
        />
        <Route 
          path="/settings" 
          element={
            <Layout>
              <Settings />
            </Layout>
          } 
        />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
export default AppRouter;
