import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faSignOutAlt,
    faBars,
    faTimes,
    faClipboardList,
    faStore,
    faChartLine
} from '@fortawesome/free-solid-svg-icons';

const AdminLayout: React.FC = () => {
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 1024);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        // Check if admin is authenticated
        const token = localStorage.getItem('admin_token');
        if (!token) {
            navigate('/xyz-portal/login');
        }

        // Handle window resize
        const handleResize = () => {
            if (window.innerWidth >= 1024) {
                setMobileMenuOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [navigate]);

    // Close mobile menu when location changes
    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    const handleLogout = () => {
        localStorage.removeItem('admin_token');
        navigate('/xyz-portal/login');
    };

    const menuItems = [
        { path: '/xyz-portal/dashboard', icon: faChartLine, label: 'Dashboard', color: 'emerald' },
        { path: '/xyz-portal/analytics', icon: faChartLine, label: 'Product Analytics', color: 'purple' },
        { path: '/xyz-portal/store', icon: faStore, label: 'Store', color: 'blue' },
        { path: '/xyz-portal/stock', icon: faClipboardList, label: 'Stock Summary', color: 'indigo' }
    ];

    const isActive = (path: string) => location.pathname === path;

    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
    const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen);

    return (
        <div className="min-h-screen bg-gray-50 flex overflow-hidden">
            {/* Mobile Overlay */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`
                ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} 
                lg:translate-x-0 
                ${sidebarOpen ? 'w-64' : 'lg:w-20'} 
                fixed lg:relative z-50 h-full
                bg-gradient-to-b from-gray-900 to-gray-800 text-white transition-all duration-300 flex flex-col shadow-2xl
            `}>
                {/* Sidebar Header */}
                <div className="p-6 border-b border-gray-700">
                    <div className="flex items-center justify-between">
                        {sidebarOpen && (
                            <div>
                                <h1 className="text-xl font-bold">Admin Portal</h1>
                                <p className="text-xs text-gray-400 mt-1">Triple Nine POS</p>
                            </div>
                        )}
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="p-2 rounded-lg hover:bg-gray-700 transition-colors"
                        >
                            <FontAwesomeIcon icon={sidebarOpen ? faTimes : faBars} />
                        </button>
                    </div>
                </div>

                {/* Navigation Menu */}
                <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                    {menuItems.map((item) => (
                        <button
                            key={item.path}
                            onClick={() => navigate(item.path)}
                            className={`w-full flex items-center ${sidebarOpen ? 'px-4' : 'px-0 justify-center'} py-3 rounded-xl transition-all ${isActive(item.path)
                                ? 'bg-white text-gray-900 shadow-lg'
                                : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                                }`}
                        >
                            <FontAwesomeIcon
                                icon={item.icon}
                                className={`${sidebarOpen ? 'mr-3' : ''} text-lg`}
                            />
                            {sidebarOpen && (
                                <span className="font-semibold">{item.label}</span>
                            )}
                        </button>
                    ))}
                </nav>

                {/* Logout Button */}
                <div className="p-4 border-t border-gray-700">
                    <button
                        onClick={handleLogout}
                        className={`w-full flex items-center ${sidebarOpen ? 'lg:px-4' : 'lg:px-0 lg:justify-center'} px-4 py-3 rounded-xl text-red-400 hover:bg-red-900 hover:text-white transition-all`}
                    >
                        <FontAwesomeIcon icon={faSignOutAlt} className={`${sidebarOpen ? 'lg:mr-3' : 'lg:mr-0'} mr-3 text-lg`} />
                        {(sidebarOpen || (mobileMenuOpen)) && <span className="font-semibold">Logout</span>}
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* Top Bar */}
                <header className="bg-white shadow-sm border-b border-gray-200 px-4 lg:px-8 py-4 sticky top-0 z-30">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <button
                                onClick={() => setMobileMenuOpen(true)}
                                className="lg:hidden p-2 -ml-2 mr-3 text-gray-600 hover:bg-gray-100 rounded-lg"
                            >
                                <FontAwesomeIcon icon={faBars} />
                            </button>
                            <div>
                                <h2 className="text-xl lg:text-2xl font-bold text-gray-800 truncate max-w-[150px] lg:max-w-none">
                                    {menuItems.find(item => isActive(item.path))?.label || 'Store'}
                                </h2>
                                <p className="hidden md:block text-sm text-gray-600 mt-1">
                                    {new Date().toLocaleDateString('en-US', {
                                        weekday: 'long',
                                        year: 'numeric',
                                        month: 'long',
                                        day: 'numeric'
                                    })}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2 lg:space-x-4">
                            <div className="hidden sm:block text-right">
                                <p className="text-sm font-semibold text-gray-800">System Admin</p>
                                <p className="text-xs text-gray-500">Administrator</p>
                            </div>
                            <div className="w-8 h-8 lg:w-10 lg:h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm lg:text-base font-bold shadow-lg">
                                A
                            </div>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-4 lg:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AdminLayout;
