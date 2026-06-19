import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import App from './App';
import Lock from './pages/Lock';
import { API_ENDPOINTS, MOCK_MODE } from './config/api';
import { installMockApi } from './mock';
import MockModeBanner from './mock/MockModeBanner';
import AdminLogin from './pages/admin/AdminLogin';
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import StoreManagement from './pages/admin/StoreManagement';
import GlobalStock from './pages/admin/GlobalStock';
import CashierLogin from './pages/cashier/CashierLogin';
import CashierLayout from './pages/cashier/CashierLayout';
import CashierDashboard from './pages/cashier/CashierDashboard';
import CashierDailySheet from './pages/cashier/CashierDailySheet';
import CashierCustomStockSummary from './pages/cashier/CashierCustomStockSummary';
import CashierInventory from './pages/cashier/CashierInventory';
import CashierStaffManagement from './pages/cashier/CashierStaffManagement';
import CashierStockSummary from './pages/cashier/CashierStockSummary';
import CashierStockReconciliation from './pages/cashier/CashierStockReconciliation';
import ProductSalesAnalytics from './pages/analytics/ProductSalesAnalytics';
import DemoExperience from './pages/demo/DemoExperience';
import reportWebVitals from './reportWebVitals';

if (MOCK_MODE) {
  installMockApi();
}

const SystemLockGate: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [isLocked, setIsLocked] = React.useState(false);
  const [checked, setChecked] = React.useState(false);

  React.useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const portalParam = (searchParams.get('portal') || '').toLowerCase();
    if (portalParam === 'owner' || portalParam === 'emergency-lock') {
      setChecked(true);
      return;
    }

    let cancelled = false;

    const clearAllSessions = () => {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('waiter');
      localStorage.removeItem('admin_token');
      localStorage.removeItem('cashier_token');
      localStorage.removeItem('cashier_name');
      localStorage.removeItem('cashier_waiter_id');
    };

    const checkLockStatus = async () => {
      try {
        const response = await fetch(`${API_ENDPOINTS.v2}/system/master-lock`);
        const data = await response.json();
        if (cancelled) return;
        if (data.success) {
          const locked = !!data.is_locked;
          setIsLocked(locked);
          if (locked) {
            clearAllSessions();
          }
        }
      } catch {
      } finally {
        if (!cancelled) setChecked(true);
      }
    };

    checkLockStatus();
    const interval = window.setInterval(checkLockStatus, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  if (!checked) return null;
  if (isLocked) return <Lock />;
  return <>{children}</>;
};

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <SystemLockGate>
        <Routes>
          {/* Main POS Application */}
          <Route path="/" element={<App />} />
          <Route path="/demo/*" element={<DemoExperience />} />

          {/* Admin Routes - Store & Stock Summary Only */}
          <Route path="/xyz-portal/login" element={<AdminLogin />} />
          <Route path="/xyz-portal" element={<AdminLayout />}>
            <Route index element={<Navigate to="/xyz-portal/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="store" element={<StoreManagement />} />
            <Route path="stock" element={<GlobalStock />} />
            <Route path="analytics" element={<ProductSalesAnalytics apiBase={API_ENDPOINTS.admin} title="Product Sales Analytics" subtitle="Admin view — sales trends across all terminals" />} />
          </Route>

          {/* Cashier Routes */}
          <Route path="/cashier/login" element={<CashierLogin />} />
          <Route path="/cashier" element={<CashierLayout />}>
            <Route index element={<Navigate to="/cashier/dashboard" replace />} />
            <Route path="dashboard" element={<CashierDashboard />} />
            <Route path="daily-sheet" element={<CashierDailySheet />} />
            <Route path="custom-stock-summary" element={<CashierCustomStockSummary />} />
            <Route path="stock" element={<CashierStockSummary />} />
            <Route path="reconciliation" element={<CashierStockReconciliation />} />
            <Route path="inventory" element={<CashierInventory />} />
            <Route path="store" element={<StoreManagement />} />
            <Route path="collections" element={<Navigate to="/cashier/daily-sheet" replace />} />
            <Route path="staff" element={<CashierStaffManagement />} />
            <Route path="analytics" element={<ProductSalesAnalytics />} />
          </Route>
        </Routes>
        <MockModeBanner />
      </SystemLockGate>
    </BrowserRouter>
  </React.StrictMode>
);

reportWebVitals();
