import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faHome,
    faClipboardList,
    faBoxes,
    faSignOutAlt,
    faBars,
    faTimes,
    faClock,
    faMoneyBillWave,
    faChartLine,
    faStore,
    faUsers
} from '@fortawesome/free-solid-svg-icons';

import { API_ENDPOINTS } from '../../config/api';

const CashierLayout: React.FC = () => {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [todayStats, setTodayStats] = useState<any>(null);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        // Check if cashier is authenticated
        const cashierToken = localStorage.getItem('cashier_token');
        if (!cashierToken) {
            navigate('/cashier/login');
        }

        fetchTodayStats();
    }, [navigate]);

    const fetchTodayStats = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/stats/today`);
            const data = await response.json();
            if (data.success) {
                setTodayStats(data.stats);
            }
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('cashier_token');
        localStorage.removeItem('cashier_name');
        localStorage.removeItem('cashier_waiter_id');
        localStorage.removeItem('cashier_is_ghost');
        navigate('/cashier/login');
    };

    const cashierName = localStorage.getItem('cashier_name') || 'Cashier';

    const menuItems: Array<{ path: string; icon: any; label: string; color: string; onClick?: () => void }> = [
        { path: '/cashier/dashboard', icon: faHome, label: 'Dashboard', color: 'teal' },
        { path: '/cashier/daily-sheet', icon: faClipboardList, label: 'Daily Sheet', color: 'cyan' },
       {
            path: '/cashier/custom-stock-summary',
            icon: faChartLine,
            label: 'Custom Stock Summary',
            color: 'green',
            onClick: () => navigate('/cashier/custom-stock-summary')
        },
        { path: '/cashier/stock', icon: faMoneyBillWave, label: 'Stock Summary', color: 'orange' },
        { path: '/cashier/reconciliation', icon: faChartLine, label: 'Reconciliation', color: 'cyan' },
        { path: '/cashier/analytics', icon: faChartLine, label: 'Product Analytics', color: 'purple' },
        { path: '/cashier/inventory', icon: faBoxes, label: 'Inventory', color: 'green' },
        { path: '/cashier/store', icon: faStore, label: 'Store', color: 'orange' },
        { path: '/cashier/staff', icon: faUsers, label: 'Staff', color: 'teal' } 
    ];

    const isActive = (path: string) => location.pathname === path;

    const getColorClasses = (color: string, active: boolean) => {
        const colors: Record<string, { bg: string; text: string; activeBg: string }> = {
            teal: { bg: 'bg-teal-100', text: 'text-teal-700', activeBg: 'bg-teal-600' },
            cyan: { bg: 'bg-cyan-100', text: 'text-cyan-700', activeBg: 'bg-cyan-600' },
            green: { bg: 'bg-green-100', text: 'text-green-700', activeBg: 'bg-green-600' },
            blue: { bg: 'bg-blue-100', text: 'text-blue-700', activeBg: 'bg-blue-600' },
            orange: { bg: 'bg-orange-100', text: 'text-orange-700', activeBg: 'bg-orange-600' }
        };

        return active
            ? `${colors[color].activeBg} text-white`
            : `hover:${colors[color].bg} ${colors[color].text}`;
    };

    return (
        <div className="flex h-screen bg-gray-100">
            {mobileSidebarOpen && (
                <button
                    type="button"
                    className="fixed inset-0 z-40 bg-black bg-opacity-50 md:hidden"
                    onClick={() => setMobileSidebarOpen(false)}
                    aria-label="Close sidebar overlay"
                />
            )}
            {/* Sidebar */}
            <div
                className={
                    `fixed z-50 inset-y-0 left-0 md:static ` +
                    `${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 ` +
                    `transform transition-transform duration-300 ` +
                    `${sidebarOpen ? 'w-72 md:w-64' : 'w-72 md:w-20'} ` +
                    `bg-gradient-to-b from-teal-600 to-cyan-700 text-white flex flex-col shadow-2xl`
                }
            >
                {/* Logo/Header */}
                <div className="p-6 flex items-center justify-between border-b border-teal-500">
                    {sidebarOpen && (
                        <div>
                            <h1 className="text-2xl font-bold">Cashier Portal</h1>
                            <p className="text-sm text-teal-100">Triple Nine</p>
                        </div>
                    )}
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setMobileSidebarOpen(false)}
                            className="p-2 hover:bg-teal-500 rounded-lg transition-all md:hidden"
                            aria-label="Close sidebar"
                        >
                            <FontAwesomeIcon icon={faTimes} className="text-xl" />
                        </button>
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="p-2 hover:bg-teal-500 rounded-lg transition-all hidden md:inline-flex"
                            aria-label="Toggle sidebar"
                        >
                            <FontAwesomeIcon icon={sidebarOpen ? faTimes : faBars} className="text-xl" />
                        </button>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 p-4 space-y-2">
                    {menuItems.map((item) => (
                        <button
                            key={item.path}
                            onClick={() => (item.onClick ? item.onClick() : navigate(item.path))}
                            className={`w-full flex items-center ${sidebarOpen ? 'justify-start' : 'justify-center'} px-4 py-3 rounded-xl font-semibold transition-all ${isActive(item.path) ? 'bg-white text-teal-700 shadow-lg' : 'hover:bg-teal-500 hover:shadow-md'
                                }`}
                        >
                            <FontAwesomeIcon icon={item.icon} className={`${sidebarOpen ? 'mr-3' : ''} text-xl`} />
                            {sidebarOpen && <span>{item.label}</span>}
                        </button>
                    ))}
                </nav>

                {/* User Info & Logout */}
                <div className="p-4 border-t border-teal-500">
                    {sidebarOpen && (
                        <div className="mb-3 p-3 bg-teal-500 rounded-xl">
                            <p className="text-xs text-teal-100">Logged in as</p>
                            <p className="font-bold">{cashierName}</p>
                        </div>
                    )}
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center px-4 py-3 bg-red-500 hover:bg-red-600 rounded-xl font-semibold transition-all"
                    >
                        <FontAwesomeIcon icon={faSignOutAlt} className={`${sidebarOpen ? 'mr-3' : ''}`} />
                        {sidebarOpen && <span>Logout</span>}
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Top Bar */}
                <div className="bg-white border-b border-gray-200 px-4 sm:px-8 py-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div className="flex items-start gap-3">
                            <button
                                onClick={() => setMobileSidebarOpen(true)}
                                className="md:hidden mt-1 p-2 rounded-lg border border-gray-200 hover:bg-gray-50"
                                aria-label="Open sidebar"
                            >
                                <FontAwesomeIcon icon={faBars} />
                            </button>
                            <div>
                            <h2 className="text-2xl font-bold text-gray-800">
                                {menuItems.find(item => item.path === location.pathname)?.label || 'Cashier Portal'}
                            </h2>
                            <p className="text-sm text-gray-600">
                                <FontAwesomeIcon icon={faClock} className="mr-2" />
                                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            </p>
                            </div>
                        </div>

                        {/* Quick Stats */}
                        {todayStats && (
                            <div className="hidden sm:flex gap-4">
                                <div className="bg-teal-50 border-2 border-teal-200 rounded-xl px-4 py-2">
                                    <p className="text-xs text-teal-700 font-semibold">Today's Revenue</p>
                                    <p className="text-xl font-bold text-teal-900">Tsh {(todayStats.total_revenue || 0).toLocaleString()}</p>
                                </div>
                                <div className="bg-orange-50 border-2 border-orange-200 rounded-xl px-4 py-2">
                                    <p className="text-xs text-orange-700 font-semibold">Pending</p>
                                    <p className="text-xl font-bold text-orange-900">{todayStats.pending_bills || 0} bills</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-8">
                    <Outlet />
                </div>
            </div>
        </div>
    );
};

export default CashierLayout;
