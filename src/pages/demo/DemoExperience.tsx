import React, { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import RegularTerminal from '../terminals/RegularTerminal';
import VIPTerminal from '../terminals/VIPTerminal';
import KitchenTerminal from '../terminals/KitchenTerminal';
import CashierDailySheet from '../cashier/CashierDailySheet';
import CashierStockSummary from '../cashier/CashierStockSummary';
import CashierDashboard from '../cashier/CashierDashboard';
import ProductSalesAnalytics from '../analytics/ProductSalesAnalytics';
import AdminDashboard from '../admin/AdminDashboard';
import StoreManagement from '../admin/StoreManagement';
import MockCredentialsPanel from '../../mock/MockCredentialsPanel';

const DEMO_AUTH_KEY = 'demo_authenticated';
const DEMO_PIN = '999999';

const DemoRuntime: React.FC<React.PropsWithChildren> = ({ children }) => {
  useEffect(() => {
    localStorage.setItem('waiter', JSON.stringify({ id: 3, name: 'Brian Okello', role: 'WAITER', is_ghost: 0 }));
    localStorage.setItem('auth_token', 'demo-token');
    localStorage.setItem('cashier_token', 'authenticated');
    localStorage.setItem('cashier_name', 'Asha Kimaro');
    localStorage.setItem('cashier_waiter_id', '2');
    localStorage.setItem('cashier_is_ghost', '0');
    localStorage.setItem('admin_token', 'demo-token');
  }, []);

  return <>{children}</>;
};

const DemoLogin: React.FC = () => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const submit = () => {
    if (pin.trim() !== DEMO_PIN) {
      setError('Wrong demo PIN. Use 999999.');
      setPin('');
      return;
    }
    localStorage.setItem(DEMO_AUTH_KEY, 'true');
    navigate('/demo/terminal', { replace: true });
  };

  return (
    <div className="relative w-full h-screen overflow-hidden">
      <video autoPlay loop muted playsInline className="absolute top-0 left-0 w-full h-full object-cover">
        <source src="/restaurant-seductive.mp4" type="video/mp4" />
      </video>
      <div className="absolute top-0 left-0 w-full h-full bg-black bg-opacity-60" />
      <div className="relative z-10 flex items-center justify-center h-full px-4">
        <div className="text-center w-full max-w-xl">
          <div className="mb-10 animate-fade-in">
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-3 tracking-wider drop-shadow-2xl">TRIPLE NINE</h1>
            <div className="flex items-center justify-center gap-4">
              <div className="h-px w-16 bg-gradient-to-r from-transparent via-white to-transparent" />
              <h2 className="text-2xl md:text-4xl font-light text-white tracking-[0.3em]">DEMO</h2>
              <div className="h-px w-16 bg-gradient-to-r from-transparent via-white to-transparent" />
            </div>
          </div>

          <div className="bg-black bg-opacity-40 backdrop-blur-md rounded-3xl p-8 shadow-2xl border border-white border-opacity-20">
            <p className="text-white text-lg font-light mb-6 tracking-wide">Enter Demo Passcode</p>
            <input
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit();
              }}
              type="password"
              inputMode="numeric"
              autoFocus
              placeholder="999999"
              className="w-full max-w-md h-20 text-center text-3xl font-bold bg-white bg-opacity-20 backdrop-blur-sm border-2 border-white border-opacity-40 rounded-2xl text-white focus:outline-none focus:ring-4 focus:ring-white focus:ring-opacity-50"
            />
            {error && <p className="mt-4 text-red-300 font-bold bg-red-900 bg-opacity-50 py-3 px-4 rounded-xl">{error}</p>}
            <button onClick={submit} className="mt-6 w-full max-w-md py-4 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-all shadow-lg">
              ENTER SIMULATION
            </button>
            <MockCredentialsPanel variant="dark" compact />
            <Link to="/" className="mt-4 inline-block text-white text-sm font-semibold underline underline-offset-4">Back to main app</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const DemoFrame: React.FC<React.PropsWithChildren<{ title: string }>> = ({ title, children }) => (
  <div className="min-h-screen bg-gray-100">
    <div className="bg-white border-b border-gray-200 px-4 sm:px-8 py-3 shadow-sm sticky top-0 z-40">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-purple-700">Demo Mode - Real Page</div>
          <h1 className="text-xl font-bold text-gray-800">{title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold" to="/demo/terminal">Regular</Link>
          <Link className="px-3 py-2 rounded-lg bg-purple-600 text-white text-sm font-bold" to="/demo/vip-terminal">VIP</Link>
          <Link className="px-3 py-2 rounded-lg bg-orange-600 text-white text-sm font-bold" to="/demo/kitchen">Kitchen</Link>
          <Link className="px-3 py-2 rounded-lg bg-teal-600 text-white text-sm font-bold" to="/demo/cashier">Cashier Sheet</Link>
          <Link className="px-3 py-2 rounded-lg bg-cyan-600 text-white text-sm font-bold" to="/demo/cashier-dashboard">Cashier Home</Link>
          <Link className="px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-bold" to="/demo/stock">Stock</Link>
          <Link className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold" to="/demo/store">Store</Link>
          <Link className="px-3 py-2 rounded-lg bg-violet-600 text-white text-sm font-bold" to="/demo/analytics">Analytics</Link>
          <Link className="px-3 py-2 rounded-lg bg-gray-900 text-white text-sm font-bold" to="/demo/owner">Owner</Link>
          <button
            className="px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-bold"
            onClick={() => {
              localStorage.removeItem(DEMO_AUTH_KEY);
              window.location.href = '/demo/login';
            }}
          >
            Lock Demo
          </button>
        </div>
      </div>
    </div>
    {children}
  </div>
);

const ProtectedDemo: React.FC = () => {
  const authed = localStorage.getItem(DEMO_AUTH_KEY) === 'true';
  if (!authed) return <Navigate to="/demo/login" replace />;

  return (
    <DemoRuntime>
      <Routes>
        <Route index element={<Navigate to="terminal" replace />} />
        <Route path="overview" element={<Navigate to="/demo/terminal" replace />} />
        <Route path="terminal" element={<DemoFrame title="Regular Terminal"><RegularTerminal /></DemoFrame>} />
        <Route path="vip-terminal" element={<DemoFrame title="VIP Terminal"><VIPTerminal /></DemoFrame>} />
        <Route path="kitchen" element={<DemoFrame title="Kitchen Terminal"><KitchenTerminal /></DemoFrame>} />
        <Route path="cashier" element={<DemoFrame title="Cashier Daily Sheet"><div className="p-4 sm:p-8"><CashierDailySheet /></div></DemoFrame>} />
        <Route path="cashier-dashboard" element={<DemoFrame title="Cashier Dashboard"><div className="p-4 sm:p-8"><CashierDashboard /></div></DemoFrame>} />
        <Route path="stock" element={<DemoFrame title="Cashier Stock Summary"><div className="p-4 sm:p-8"><CashierStockSummary /></div></DemoFrame>} />
        <Route path="store" element={<DemoFrame title="Store Management"><div className="p-4 sm:p-8"><StoreManagement /></div></DemoFrame>} />
        <Route path="analytics" element={<DemoFrame title="Product Sales Analytics"><div className="p-4 sm:p-8"><ProductSalesAnalytics /></div></DemoFrame>} />
        <Route path="owner" element={<DemoFrame title="Owner Dashboard"><div className="p-4 sm:p-8"><AdminDashboard /></div></DemoFrame>} />
        <Route path="*" element={<Navigate to="terminal" replace />} />
      </Routes>
    </DemoRuntime>
  );
};

const DemoExperience: React.FC = () => {
  return (
    <Routes>
      <Route path="login" element={<DemoLogin />} />
      <Route path="*" element={<ProtectedDemo />} />
    </Routes>
  );
};

export default DemoExperience;
