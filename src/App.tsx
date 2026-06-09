import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUtensils, faChartLine, faChartBar, faSignOutAlt, faUserShield, faUsers, faCog, faLock } from '@fortawesome/free-solid-svg-icons';
import './App.css';
import Login from './pages/Login';
import AdminDashboard from './components/AdminDashboard';
import POSSystem from './components/POSSystem';
import KitchenTerminal from './pages/terminals/KitchenTerminal';
import RegularTerminal from './pages/terminals/RegularTerminal';
import VIPTerminal from './pages/terminals/VIPTerminal';
import TerminalRegistrationScreen from './components/TerminalRegistrationScreen';
import EmergencyLockManager from './pages/admin/EmergencyLockManager';
import Lock from './pages/Lock';
import OwnerControl from './pages/OwnerControl';
import { getTerminalType, isTerminalRegistered } from './utils/terminalRegistration';
import { Waiter } from './services/dataService';
import { API_ENDPOINTS } from './config/api';

type AdminView = 'dashboard' | 'analytics' | 'waiters' | 'crud' | 'settings' | 'predictions' | 'system_lock';

function App() {
  const [currentUser, setCurrentUser] = useState<Waiter | null>(null);
  const [currentView, setCurrentView] = useState<AdminView>('dashboard');
  const [terminalRole, setTerminalRole] = useState<string>('ADMIN');
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [isEmergencyLock, setIsEmergencyLock] = useState(false);
  const [isSystemLocked, setIsSystemLocked] = useState(false);

  const isMobile = () => {
    try {
      const ua = (navigator.userAgent || '').toLowerCase();
      return ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod') || ua.includes('android');
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const portal = (search.get('portal') || '').toLowerCase();
    const register = (search.get('register') || '').toLowerCase();
    const tempRoleRaw = (search.get('role') || '').trim().toUpperCase();
    const tempRole = tempRoleRaw === 'KITCHEN' || tempRoleRaw === 'REGULAR' || tempRoleRaw === 'VIP' ? tempRoleRaw : '';
    const registered = isTerminalRegistered();
    if (portal === 'cashier') {
      window.location.replace('/cashier/login');
      return;
    }
    if (portal === 'admin') {
      window.location.replace('/xyz-portal/login');
      return;
    }
    if (portal === 'emergency-lock') {
      setIsEmergencyLock(true);
      return;
    }
    if (portal === 'lock') {
      setIsSystemLocked(true);
      return;
    }
    if (portal === 'owner') {
      // Handled via isOwnerPortal state - set below
      return;
    }
    if (!registered && (portal === 'terminal' || register === 'terminal')) {
      setNeedsRegistration(true);
      return;
    }

    if (!registered && tempRole) {
      setTerminalRole(tempRole);
      setNeedsRegistration(false);
      return;
    }

    const mobile = isMobile();
    if (!registered && !mobile) {
      setNeedsRegistration(true);
      return;
    }

    // Get registered terminal type
    const role = registered ? getTerminalType() : 'ADMIN';
    setTerminalRole(role);

    // Check for existing session
    const token = localStorage.getItem('auth_token');
    const waiterData = localStorage.getItem('waiter');

    if (token && waiterData) {
      try {
        const waiter: Waiter = JSON.parse(waiterData);
        setCurrentUser(waiter);
      } catch (error) {
        console.error('Session restore failed:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('waiter');
      }
    }
  }, []);

  // Poll for system lock status
  useEffect(() => {
    const checkLockStatus = async () => {
      // Don't lock out admins who are logged in
      if (currentUser?.role === 'ADMIN') {
        setIsSystemLocked(false);
        return;
      }

      // Determine which role to check for
      // If logged in, check user role. If not, check terminal role.
      const roleToCheck = currentUser?.role || terminalRole;
      if (!roleToCheck) return;

      try {
        const response = await fetch(`${API_ENDPOINTS.v2}/system/master-lock`);
        const data = await response.json();
        if (data.success) {
          setIsSystemLocked(data.is_locked);
        }
      } catch (error) {
        console.error('Failed to check master lock status:', error);
      }
    };

    // Check immediately and then every 5 seconds
    checkLockStatus();
    const interval = setInterval(checkLockStatus, 5000);

    return () => clearInterval(interval);
  }, [currentUser, terminalRole]);

  const handleLogin = (waiter: Waiter) => {
    setCurrentUser(waiter);
    // Explicitly set view based on role
    if (waiter.role === 'ADMIN' || waiter.role === 'CASHIER') {
      setCurrentView('dashboard');
    } else {
      // For waiters, POS is the only view. We don't use 'pos' in AdminView type
      // but POSSystem is rendered instead of AdminDashboard when role isn't Admin/Cashier.
    }
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('waiter');
    setCurrentUser(null);
    setCurrentView('dashboard');
  };

  const handleSessionExpired = () => {
    logout();
  };

  // Show emergency lock manager if requested via URL
  if (isEmergencyLock) {
    return <EmergencyLockManager />;
  }

  // Owner control toggle page
  const searchParams = new URLSearchParams(window.location.search);
  const portalParam = searchParams.get('portal');
  if (portalParam === 'owner') {
    return <OwnerControl />;
  }

  // Show system lock page ONLY when system is locked and no one is logged in
  if ((isSystemLocked && !currentUser) || portalParam === 'lock') {
    return <Lock />;
  }

  // Show terminal registration screen if not registered
  if (needsRegistration) {
    return (
      <TerminalRegistrationScreen
        onComplete={() => {
          setNeedsRegistration(false);
          const role = getTerminalType();
          setTerminalRole(role);
          window.history.replaceState({}, '', '/');
          window.location.reload(); // Reload to apply registration
        }}
      />
    );
  }

  // If not logged in, show login screen
  if (!currentUser) {
    if (!isTerminalRegistered() && isMobile()) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-gray-900">Triple Nine POS</h1>
              <p className="text-sm text-gray-600 mt-1">Choose a portal</p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => (window.location.href = '/?role=REGULAR')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 transition-all"
              >
                Regular Terminal (Temporary)
              </button>
              <button
                onClick={() => (window.location.href = '/?role=VIP')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 transition-all"
              >
                VIP Terminal (Temporary)
              </button>
              <button
                onClick={() => (window.location.href = '/?role=KITCHEN')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 transition-all"
              >
                Kitchen Terminal (Temporary)
              </button>
              <button
                onClick={() => (window.location.href = '/cashier/login')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 transition-all"
              >
                Cashier Portal
              </button>
              <button
                onClick={() => (window.location.href = '/xyz-portal/login')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 transition-all"
              >
                Admin Portal
              </button>
              <button
                onClick={() => (window.location.href = '/?portal=terminal')}
                className="w-full py-4 rounded-xl font-bold text-white bg-gradient-to-r from-slate-700 to-gray-900 hover:from-slate-800 hover:to-black transition-all"
              >
                Register Terminal
              </button>
            </div>

            <div className="mt-6 text-xs text-gray-600">
              <div className="font-semibold">Home Screen shortcuts</div>
              <div className="mt-1">Cashier: open <span className="font-mono">/?portal=cashier</span> then “Add to Home Screen”</div>
              <div>Admin: open <span className="font-mono">/?portal=admin</span> then “Add to Home Screen”</div>
              <div>Terminal: open <span className="font-mono">/?portal=terminal</span> then register KITCHEN/REGULAR/VIP and install</div>
            </div>
          </div>
        </div>
      );
    }
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="App bg-gray-100 min-h-screen">
      {/* Top Navigation Bar - Only show for Admin/Cashier, NOT for terminals */}
      {terminalRole !== 'KITCHEN' && terminalRole !== 'REGULAR' && terminalRole !== 'VIP' && (
        <nav className="bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 text-white shadow-lg">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <FontAwesomeIcon icon={faUtensils} className="text-3xl" />
                <div>
                  <h1 className="text-2xl font-bold">Triple Nine Vibe Lounge</h1>
                  <p className="text-sm opacity-90">{currentUser.name} • {currentUser.role}</p>
                </div>
              </div>

              {/* Navigation Tabs - Only show for Admin/Cashier */}
              {(currentUser.role === 'ADMIN' || currentUser.role === 'CASHIER' as any) && (
                <div className="flex space-x-2">
                  <button
                    onClick={() => setCurrentView('dashboard')}
                    className={`px-6 py-2 rounded-lg transition-all ${currentView === 'dashboard'
                      ? 'bg-white text-purple-600 font-semibold shadow-md'
                      : 'hover:bg-white/20'
                      }`}
                  >
                    <FontAwesomeIcon icon={faChartLine} className="mr-2" />
                    Dashboard
                  </button>
                  <button
                    onClick={() => setCurrentView('analytics')}
                    className={`px-6 py-2 rounded-lg transition-all ${currentView === 'analytics'
                      ? 'bg-white text-purple-600 font-semibold shadow-md'
                      : 'hover:bg-white/20'
                      }`}
                  >
                    <FontAwesomeIcon icon={faChartBar} className="mr-2" />
                    Analytics
                  </button>
                  <button
                    onClick={() => setCurrentView('waiters')}
                    className={`px-6 py-2 rounded-lg transition-all ${currentView === 'waiters'
                      ? 'bg-white text-purple-600 font-semibold shadow-md'
                      : 'hover:bg-white/20'
                      }`}
                  >
                    <FontAwesomeIcon icon={faUsers} className="mr-2" />
                    Staff
                  </button>
                  <button
                    onClick={() => setCurrentView('crud')}
                    className={`px-6 py-2 rounded-lg transition-all ${currentView === 'crud'
                      ? 'bg-white text-purple-600 font-semibold shadow-md'
                      : 'hover:bg-white/20'
                      }`}
                  >
                    <FontAwesomeIcon icon={faCog} className="mr-2" />
                    Manage
                  </button>
                  {currentUser.role === 'ADMIN' && (
                    <button
                      onClick={() => setCurrentView('system_lock')}
                      className={`px-6 py-2 rounded-lg transition-all ${currentView === 'system_lock'
                        ? 'bg-white text-purple-600 font-semibold shadow-md'
                        : 'hover:bg-white/20'
                        }`}
                    >
                      <FontAwesomeIcon icon={faLock} className="mr-2" />
                      Locks
                    </button>
                  )}
                </div>
              )}

              {/* Logout Button */}
              <button
                onClick={logout}
                className="px-6 py-2 bg-red-500 hover:bg-red-600 rounded-lg transition-all font-semibold shadow-md"
              >
                <FontAwesomeIcon icon={faSignOutAlt} className="mr-2" />
                Logout
              </button>
            </div>
          </div>
        </nav>
      )}

      {/* Main Content Area */}
      {terminalRole === 'KITCHEN' ? (
        <KitchenTerminal />
      ) : terminalRole === 'REGULAR' ? (
        <RegularTerminal />
      ) : terminalRole === 'VIP' ? (
        <VIPTerminal />
      ) : terminalRole === 'REGULAR_BEER' || terminalRole === 'VIP_BEER' ? (
        <POSSystem
          currentUser={{
            id: currentUser.id,
            name: currentUser.name,
            email: currentUser.email
          }}
          onSessionExpired={handleSessionExpired}
        />
      ) : currentUser.role === 'ADMIN' || currentUser.role === 'CASHIER' ? (
        <AdminDashboard activeView={currentView} />
      ) : (
        <POSSystem
          currentUser={{
            id: currentUser.id,
            name: currentUser.name,
            email: currentUser.email
          }}
          onSessionExpired={handleSessionExpired}
        />
      )}
    </div>
  );
}

export default App;