import React, { useState, useEffect, useCallback } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartLine, faChartBar, faUsers, faCog, faPlus,
  faSearch, faTrash, faEdit, faTimes,
  faUserCircle, faUserGraduate, faUserShield, faUserNinja,
  faUtensils, faDownload, faSave, faCalendarAlt, faChevronLeft, faChevronRight, faArrowUp
} from '@fortawesome/free-solid-svg-icons';
import DataService, { Waiter, MenuItem, Order } from '../services/dataService';
import RestaurantService, { RestaurantSettings } from '../services/restaurantService';
import PredictionDashboard from './PredictionDashboard';
import ForceManagement from '../pages/admin/ForceManagement';
import SystemLockManager from '../pages/admin/SystemLockManager';

interface AdminDashboardProps {
  activeView: 'dashboard' | 'analytics' | 'waiters' | 'crud' | 'settings' | 'predictions' | 'system_lock';
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ activeView }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showAddWaiter, setShowAddWaiter] = useState(false);
  const [showAddMenuItem, setShowAddMenuItem] = useState(false);
  const [newWaiter, setNewWaiter] = useState<Partial<Waiter>>({});
  const [newMenuItem, setNewMenuItem] = useState<Partial<MenuItem>>({});
  const [showEditCredentials, setShowEditCredentials] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState<Waiter | null>(null);
  const [newCredentials, setNewCredentials] = useState({
    email: '',
    password: ''
  });
  const [showRestaurantSettings, setShowRestaurantSettings] = useState(false);
  const [restaurantSettings, setRestaurantSettings] = useState<RestaurantSettings>(RestaurantService.getInstance().getSettings());
  const [analyticsTimePeriod, setAnalyticsTimePeriod] = useState<'hours' | 'days' | 'weeks' | 'months'>('months');
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedWaiter, setSelectedWaiter] = useState<Waiter | null>(null);

  // Real data state
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const dataService = DataService.getInstance();
  const categories = ['All', 'Premium Burgers', 'Italian', 'Seafood', 'French', 'Steaks', 'Sides', 'Desserts', 'Beverages', 'Normal Food'];

  // Helper function to get icon from string
  const getIconFromString = (iconString: string) => {
    switch (iconString) {
      case 'faUserCircle': return faUserCircle;
      case 'faUserGraduate': return faUserGraduate;
      case 'faUserShield': return faUserShield;
      case 'faUserNinja': return faUserNinja;
      default: return faUserCircle;
    }
  };

  const loadData = useCallback(() => {
    try {
      const menuData = dataService.getMenuItems();
      const waiterData = dataService.getWaiters();
      const orderData = dataService.getOrders();
      setMenuItems(menuData);
      setWaiters(waiterData);
      setOrders(orderData);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }, [dataService]);

  // Load real data on component mount
  useEffect(() => {
    loadData();
  }, []);

  const filteredMenuItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const filteredWaiters = waiters.filter(waiter => {
    const matchesSearch = waiter.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      waiter.email.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // CRUD Operations for Menu Items
  const addMenuItem = () => {
    if (newMenuItem.name && newMenuItem.price && newMenuItem.category) {
      try {
        dataService.addMenuItem({
          name: newMenuItem.name!,
          price: newMenuItem.price!,
          category: newMenuItem.category!,
          description: newMenuItem.description || '',
          isAvailable: newMenuItem.isAvailable !== undefined ? newMenuItem.isAvailable : true,
          popularity: newMenuItem.popularity || 50,
          preparationTime: newMenuItem.preparationTime || 15
        });
        setNewMenuItem({});
        setShowAddMenuItem(false);
        loadData();
        alert('Menu item added successfully!');
      } catch (error) {
        console.error('Error adding menu item:', error);
        alert('Error adding menu item. Please try again.');
      }
    }
  };

  const deleteMenuItem = (id: number) => {
    dataService.deleteMenuItem(id);
    loadData();
  };

  // CRUD Operations for Waiters
  const addWaiter = () => {
    if (newWaiter.name && newWaiter.email && newWaiter.password) {
      try {
        dataService.addWaiter({
          name: newWaiter.name!,
          email: newWaiter.email!,
          password: newWaiter.password!,
          avatar: 'faUserCircle',
          isActive: true,
          totalSales: 0,
          ordersCount: 0,
          rating: 5.0,
          role: 'waiter',
          phone: newWaiter.phone || '',
          hireDate: new Date().toISOString().split('T')[0],
          shift: newWaiter.shift || 'morning'
        });
        setNewWaiter({});
        setShowAddWaiter(false);
        loadData();
        alert('Waiter added successfully!');
      } catch (error) {
        console.error('Error adding waiter:', error);
        alert('Error adding waiter. Please try again.');
      }
    }
  };

  const deleteWaiter = (id: string) => {
    dataService.deleteWaiter(id);
    loadData();
  };

  // Credentials editing functions
  const editCredentials = (waiter: Waiter) => {
    setEditingCredentials(waiter);
    setNewCredentials({
      email: waiter.email,
      password: waiter.password
    });
    setShowEditCredentials(true);
  };

  const updateCredentials = () => {
    if (editingCredentials && newCredentials.email && newCredentials.password) {
      try {
        dataService.updateWaiter(editingCredentials.id, {
          email: newCredentials.email,
          password: newCredentials.password
        });
        setShowEditCredentials(false);
        setEditingCredentials(null);
        setNewCredentials({ email: '', password: '' });
        loadData();
        alert('Login credentials updated successfully!');
      } catch (error) {
        console.error('Error updating credentials:', error);
        alert('Error updating credentials. Please try again.');
      }
    }
  };

  // Data export/import functions
  const exportData = () => {
    const data = dataService.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offline-restaurant-data-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Restaurant Settings Functions
  const updateRestaurantSettings = () => {
    RestaurantService.getInstance().updateSettings(restaurantSettings);
    setShowRestaurantSettings(false);
    alert('Restaurant settings updated successfully!');
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setRestaurantSettings({
          ...restaurantSettings,
          logo: e.target?.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // Calendar helper functions
  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  const getOrdersForDate = (date: Date, waiterId?: string) => {
    const dateStr = formatDate(date);
    let filteredOrders = orders.filter(order => order.timestamp.startsWith(dateStr));

    if (waiterId) {
      filteredOrders = filteredOrders.filter(order => order.waiterId === waiterId);
    }

    return filteredOrders;
  };

  const getWaiterActivityForDate = (date: Date, waiterId?: string) => {
    const dateOrders = getOrdersForDate(date, waiterId);

    if (waiterId) {
      // For specific waiter, return simple stats
      const waiter = waiters.find(w => w.id === waiterId);
      return {
        orders: dateOrders.length,
        revenue: dateOrders.reduce((sum, order) => sum + order.total, 0),
        waiter: waiter || null
      };
    }

    // For all waiters, return grouped activity
    const activity: { [waiterId: string]: { orders: number; revenue: number; waiter: Waiter } } = {};

    dateOrders.forEach(order => {
      if (!activity[order.waiterId]) {
        const waiter = waiters.find(w => w.id === order.waiterId);
        if (waiter) {
          activity[order.waiterId] = {
            orders: 0,
            revenue: 0,
            waiter
          };
        }
      }
      if (activity[order.waiterId]) {
        activity[order.waiterId].orders++;
        activity[order.waiterId].revenue += order.total;
      }
    });

    return activity;
  };

  const getWaiterStatsForDate = (date: Date, waiterId: string) => {
    const dateOrders = getOrdersForDate(date, waiterId);
    return {
      orders: dateOrders.length,
      revenue: dateOrders.reduce((sum, order) => sum + order.total, 0)
    };
  };

  const openWaiterCalendar = (waiter: Waiter) => {
    setSelectedWaiter(waiter);
    setShowCalendar(true);
    setSelectedDate(new Date());
  };

  const closeWaiterCalendar = () => {
    setShowCalendar(false);
    setSelectedWaiter(null);
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    if (direction === 'prev') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setSelectedDate(newDate);
  };

  const getSalesTrendData = () => {
    const now = new Date();
    const data = [];

    if (analyticsTimePeriod === 'hours') {
      // All 24 hours
      for (let i = 0; i < 24; i++) {
        const hourOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate.getHours() === i;
        });

        data.push({
          label: `${i}:00`,
          sales: hourOrders.reduce((sum, order) => sum + order.total, 0),
          orders: hourOrders.length
        });
      }
    } else if (analyticsTimePeriod === 'days') {
      // Last 30 days
      for (let i = 29; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);

        const dayOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate >= date && orderDate < nextDate;
        });

        data.push({
          label: date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
          sales: dayOrders.reduce((sum, order) => sum + order.total, 0),
          orders: dayOrders.length
        });
      }
    } else if (analyticsTimePeriod === 'weeks') {
      // Last 12 weeks
      for (let i = 11; i >= 0; i--) {
        const weekStart = new Date(now);
        weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);

        const weekOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate >= weekStart && orderDate < weekEnd;
        });

        data.push({
          label: `Week ${12 - i}`,
          sales: weekOrders.reduce((sum, order) => sum + order.total, 0),
          orders: weekOrders.length
        });
      }
    } else {
      // All 12 months of the year
      for (let i = 0; i < 12; i++) {
        const month = new Date(now.getFullYear(), i, 1);
        const nextMonth = new Date(now.getFullYear(), i + 1, 1);

        const monthOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate >= month && orderDate < nextMonth;
        });

        data.push({
          label: month.toLocaleDateString('en-US', { month: 'short' }),
          sales: monthOrders.reduce((sum, order) => sum + order.total, 0),
          orders: monthOrders.length
        });
      }
    }

    return data;
  };

  const renderDashboard = () => (
    <div className="space-y-8">
      {/* Premium Sales Trend Chart */}
      <div className="bg-gradient-to-br from-white to-gray-50 rounded-3xl shadow-2xl border border-gray-200 overflow-hidden">
        {/* Chart Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mr-4">
                <FontAwesomeIcon icon={faChartLine} className="text-2xl" />
              </div>
              <div>
                <h3 className="text-2xl font-bold">Orders Trend Analysis</h3>
                <p className="text-blue-100 text-sm">Real-time order volume insights</p>
              </div>
            </div>

            {/* Time Period Selector */}
            <div className="flex bg-white/20 rounded-xl p-1 gap-1">
              {[
                { id: 'hours', label: 'Hours' },
                { id: 'days', label: 'Days' },
                { id: 'weeks', label: 'Weeks' },
                { id: 'months', label: 'Months' }
              ].map((period) => (
                <button
                  key={period.id}
                  onClick={() => setAnalyticsTimePeriod(period.id as any)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${analyticsTimePeriod === period.id
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chart Container */}
        <div className="p-6">
          {/* Interactive Chart */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="h-96 relative">
              <svg className="w-full h-full" viewBox="0 0 1000 350">
                <defs>
                  {/* Grid Pattern */}
                  <pattern id="grid" width="50" height="25" patternUnits="userSpaceOnUse">
                    <path d="M 50 0 L 0 0 0 25" fill="none" stroke="#f8fafc" strokeWidth="1" />
                  </pattern>

                  {/* Gradient Definitions */}
                  <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.05" />
                  </linearGradient>

                  <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="50%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>

                  {/* Glow Effect */}
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Background Grid */}
                <rect width="100%" height="100%" fill="url(#grid)" />

                {/* Chart Area */}
                {(() => {
                  const data = getSalesTrendData();
                  const maxValue = Math.max(...data.map(d => d.orders), 1);
                  const width = 900;
                  const height = 280;
                  const xStep = width / (data.length - 1);

                  // Area under the curve
                  const areaPath = data.map((point, i) => {
                    const x = 50 + i * xStep;
                    const y = 320 - (point.orders / maxValue) * height;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }).join(' ') + ` L ${50 + (data.length - 1) * xStep} 320 L 50 320 Z`;

                  return (
                    <>
                      {/* Area under curve */}
                      <path
                        d={areaPath}
                        fill="url(#areaGradient)"
                      />

                      {/* Main line */}
                      <path
                        d={data.map((point, i) => {
                          const x = 50 + i * xStep;
                          const y = 320 - (point.orders / maxValue) * height;
                          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ')}
                        fill="none"
                        stroke="url(#lineGradient)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter="url(#glow)"
                      />

                      {/* Data Points */}
                      {data.map((point, i) => {
                        const x = 50 + i * xStep;
                        const y = 320 - (point.orders / maxValue) * height;
                        return (
                          <g key={i}>
                            {/* Hover circle */}
                            <circle
                              cx={x}
                              cy={y}
                              r="12"
                              fill="transparent"
                              className="hover:fill-blue-500/20 cursor-pointer"
                            />
                            {/* Main point */}
                            <circle
                              cx={x}
                              cy={y}
                              r="6"
                              fill="white"
                              stroke="#3b82f6"
                              strokeWidth="3"
                              className="drop-shadow-lg"
                            />
                            {/* Inner dot */}
                            <circle
                              cx={x}
                              cy={y}
                              r="2"
                              fill="#3b82f6"
                            />
                            {/* Tooltip on hover */}
                            <title>{point.label}: {point.orders} orders</title>
                            {/* Label - only show every few labels to prevent overlap */}
                            {i % 2 === 0 && (
                              <text
                                x={x}
                                y="345"
                                textAnchor="middle"
                                className="text-xs font-medium text-gray-600"
                                fill="currentColor"
                              >
                                {point.label}
                              </text>
                            )}
                            {/* Value label - only show for non-zero values or on hover */}
                            {point.orders > 0 && (
                              <text
                                x={x}
                                y={y - 15}
                                textAnchor="middle"
                                className="text-xs font-bold text-gray-800 bg-white px-2 py-1 rounded shadow-sm"
                                fill="currentColor"
                              >
                                {point.orders} orders
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </>
                  );
                })()}

                {/* Y-axis labels */}
                {(() => {
                  const data = getSalesTrendData();
                  const maxValue = Math.max(...data.map(d => d.orders), 1);
                  const steps = 5;

                  return Array.from({ length: steps + 1 }, (_, i) => {
                    const value = (maxValue / steps) * i;
                    const y = 320 - (i / steps) * 280;
                    return (
                      <g key={i}>
                        <line x1="45" y1={y} x2="50" y2={y} stroke="#e5e7eb" strokeWidth="1" />
                        <text x="40" y={y + 4} textAnchor="end" className="text-xs text-gray-500" fill="currentColor">
                          {value.toFixed(0)}
                        </text>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAnalytics = () => (
    <div className="space-y-8">
      {/* Analytics Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold mb-2">Advanced Analytics</h2>
            <p className="text-indigo-100">Comprehensive business insights and performance metrics</p>
          </div>
          <div className="w-16 h-16 bg-white/20 rounded-xl flex items-center justify-center">
            <FontAwesomeIcon icon={faChartBar} className="text-3xl" />
          </div>
        </div>
      </div>

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Total Orders</p>
              <p className="text-3xl font-bold text-blue-600">{orders.length}</p>
              <p className="text-sm text-gray-500 mt-1">All time</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <FontAwesomeIcon icon={faChartLine} className="text-2xl text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Average Order</p>
              <p className="text-3xl font-bold text-purple-600">TSH {orders.length > 0 ? (orders.reduce((sum, order) => sum + order.total, 0) / orders.length).toFixed(0) : '0'}</p>
              <p className="text-sm text-gray-500 mt-1">Per order</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <FontAwesomeIcon icon={faUtensils} className="text-2xl text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Active Waiters</p>
              <p className="text-3xl font-bold text-orange-600">{waiters.filter(w => w.isActive && w.role === 'waiter').length}</p>
              <p className="text-sm text-gray-500 mt-1">Currently active</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
              <FontAwesomeIcon icon={faUsers} className="text-2xl text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Sales Trend Chart with Time Period Controls */}
      <div className="bg-gradient-to-br from-white to-gray-50 rounded-3xl shadow-2xl border border-gray-200 overflow-hidden">
        {/* Chart Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mr-4">
                <FontAwesomeIcon icon={faChartLine} className="text-2xl" />
              </div>
              <div>
                <h3 className="text-2xl font-bold">Sales Trends - {analyticsTimePeriod.charAt(0).toUpperCase() + analyticsTimePeriod.slice(1)}</h3>
                <p className="text-blue-100 text-sm">Detailed analytics with time period controls</p>
              </div>
            </div>

            {/* Time Period Selector */}
            <div className="flex bg-white/20 rounded-xl p-1 gap-1">
              {[
                { id: 'hours', label: '24 Hours', description: 'Hourly breakdown' },
                { id: 'days', label: '30 Days', description: 'Daily trends' },
                { id: 'weeks', label: '12 Weeks', description: 'Weekly analysis' },
                { id: 'months', label: '12 Months', description: 'Monthly overview' }
              ].map((period) => (
                <button
                  key={period.id}
                  onClick={() => setAnalyticsTimePeriod(period.id as any)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${analyticsTimePeriod === period.id
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  title={period.description}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chart Container */}
        <div className="p-4 md:p-6">
          {/* Interactive Chart */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="h-64 md:h-96 lg:h-[28rem] relative">
              <svg className="w-full h-full" viewBox="0 0 1000 350" preserveAspectRatio="xMidYMid meet">
                <defs>
                  {/* Grid Pattern */}
                  <pattern id="analyticsGrid" width="50" height="25" patternUnits="userSpaceOnUse">
                    <path d="M 50 0 L 0 0 0 25" fill="none" stroke="#f8fafc" strokeWidth="1" />
                  </pattern>

                  {/* Enhanced Gradient Definitions */}
                  <linearGradient id="analyticsAreaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
                    <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#ec4899" stopOpacity="0.05" />
                  </linearGradient>

                  <linearGradient id="analyticsLineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="30%" stopColor="#6366f1" />
                    <stop offset="60%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>

                  {/* Enhanced Glow Effect */}
                  <filter id="analyticsGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>

                  {/* Drop Shadow */}
                  <filter id="analyticsShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#000000" floodOpacity="0.1" />
                  </filter>
                </defs>

                {/* Background Grid */}
                <rect width="100%" height="100%" fill="url(#analyticsGrid)" />

                {/* Chart Area */}
                {(() => {
                  const data = getSalesTrendData();
                  const maxValue = Math.max(...data.map(d => d.orders), 1);
                  const width = 900;
                  const height = 280;
                  const xStep = width / (data.length - 1);

                  // Area under the curve
                  const areaPath = data.map((point, i) => {
                    const x = 50 + i * xStep;
                    const y = 320 - (point.orders / maxValue) * height;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }).join(' ') + ` L ${50 + (data.length - 1) * xStep} 320 L 50 320 Z`;

                  return (
                    <>
                      {/* Area under curve */}
                      <path
                        d={areaPath}
                        fill="url(#analyticsAreaGradient)"
                      />

                      {/* Main line */}
                      <path
                        d={data.map((point, i) => {
                          const x = 50 + i * xStep;
                          const y = 320 - (point.orders / maxValue) * height;
                          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ')}
                        fill="none"
                        stroke="url(#analyticsLineGradient)"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter="url(#analyticsGlow)"
                      />

                      {/* Secondary line for depth */}
                      <path
                        d={data.map((point, i) => {
                          const x = 50 + i * xStep;
                          const y = 320 - (point.orders / maxValue) * height;
                          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ')}
                        fill="none"
                        stroke="url(#analyticsLineGradient)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.6"
                      />

                      {/* Enhanced Data Points */}
                      {data.map((point, i) => {
                        const x = 50 + i * xStep;
                        const y = 320 - (point.orders / maxValue) * height;
                        return (
                          <g key={i}>
                            {/* Hover circle */}
                            <circle
                              cx={x}
                              cy={y}
                              r="16"
                              fill="transparent"
                              className="hover:fill-blue-500/20 cursor-pointer transition-all duration-200"
                            />
                            {/* Outer glow */}
                            <circle
                              cx={x}
                              cy={y}
                              r="10"
                              fill="url(#analyticsLineGradient)"
                              opacity="0.3"
                              filter="url(#analyticsGlow)"
                            />
                            {/* Main point */}
                            <circle
                              cx={x}
                              cy={y}
                              r="8"
                              fill="white"
                              stroke="url(#analyticsLineGradient)"
                              strokeWidth="3"
                              filter="url(#analyticsShadow)"
                            />
                            {/* Inner dot */}
                            <circle
                              cx={x}
                              cy={y}
                              r="3"
                              fill="url(#analyticsLineGradient)"
                            />
                            {/* Tooltip on hover */}
                            <title>{point.label}: {point.orders} orders</title>
                            {/* Label - only show every few labels to prevent overlap */}
                            {(analyticsTimePeriod === 'hours' ? i % 4 === 0 :
                              analyticsTimePeriod === 'days' ? i % 5 === 0 :
                                analyticsTimePeriod === 'weeks' ? i % 2 === 0 :
                                  i % 2 === 0) && (
                                <text
                                  x={x}
                                  y="345"
                                  textAnchor="middle"
                                  className="text-xs font-medium text-gray-600"
                                  fill="currentColor"
                                >
                                  {point.label}
                                </text>
                              )}
                            {/* Value label - only show for non-zero values */}
                            {point.orders > 0 && (
                              <text
                                x={x}
                                y={y - 15}
                                textAnchor="middle"
                                className="text-xs font-bold text-gray-800"
                                fill="currentColor"
                              >
                                {point.orders}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </>
                  );
                })()}

                {/* Y-axis labels */}
                {(() => {
                  const data = getSalesTrendData();
                  const maxValue = Math.max(...data.map(d => d.orders), 1);
                  const steps = 5;

                  return Array.from({ length: steps + 1 }, (_, i) => {
                    const value = (maxValue / steps) * i;
                    const y = 320 - (i / steps) * 280;
                    return (
                      <g key={i}>
                        <line x1="45" y1={y} x2="50" y2={y} stroke="#e5e7eb" strokeWidth="1" />
                        <text x="40" y={y + 4} textAnchor="end" className="text-xs text-gray-500" fill="currentColor">
                          {value.toFixed(0)}
                        </text>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>
          </div>

          {/* Enhanced Chart Summary */}
          <div className="mt-4 p-4 md:p-6 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 text-center">
              <div className="bg-white rounded-lg p-4 shadow-sm border border-blue-200">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <FontAwesomeIcon icon={faChartLine} className="text-blue-500" />
                  <p className="text-2xl md:text-3xl font-bold text-blue-600">{getSalesTrendData().reduce((sum, d) => sum + d.orders, 0)}</p>
                </div>
                <p className="text-sm font-medium text-gray-700">Total Orders</p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm border border-purple-200">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <FontAwesomeIcon icon={faArrowUp} className="text-purple-500" />
                  <p className="text-2xl md:text-3xl font-bold text-purple-600">{Math.max(...getSalesTrendData().map(d => d.orders))}</p>
                </div>
                <p className="text-sm font-medium text-gray-700">Peak Orders</p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm border border-orange-200">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <FontAwesomeIcon icon={faUtensils} className="text-orange-500" />
                  <p className="text-2xl md:text-3xl font-bold text-orange-600">{getSalesTrendData().length > 0 ? (getSalesTrendData().reduce((sum, d) => sum + d.orders, 0) / getSalesTrendData().length).toFixed(1) : '0'}</p>
                </div>
                <p className="text-sm font-medium text-gray-700">Average Orders</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Performing Items */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <h3 className="text-2xl font-bold text-gray-800 mb-6">Top Performing Menu Items</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(() => {
            const itemStats = menuItems.map(item => {
              const itemOrders = orders.filter(order =>
                order.items.some(orderItem => orderItem.id === item.id)
              );
              const totalQuantity = orders.reduce((sum, order) =>
                sum + order.items.filter(orderItem => orderItem.id === item.id).reduce((itemSum, orderItem) => itemSum + orderItem.quantity, 0), 0
              );
              const totalRevenue = orders.reduce((sum, order) =>
                sum + order.items.filter(orderItem => orderItem.id === item.id).reduce((itemSum, orderItem) => itemSum + (orderItem.quantity * orderItem.price), 0), 0
              );

              return {
                ...item,
                ordersCount: itemOrders.length,
                totalQuantity,
                totalRevenue
              };
            }).sort((a, b) => b.totalQuantity - a.totalQuantity).slice(0, 6);

            return itemStats.map((item, index) => (
              <div key={item.id} className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center text-white">
                    <FontAwesomeIcon icon={faUtensils} />
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-gray-800">#{index + 1}</span>
                  </div>
                </div>
                <h4 className="text-lg font-bold text-gray-800 mb-2">{item.name}</h4>
                <p className="text-sm text-gray-600 mb-4">{item.category}</p>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Orders:</span>
                    <span className="font-semibold text-blue-600">{item.ordersCount}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Quantity Sold:</span>
                    <span className="font-semibold text-green-600">{item.totalQuantity}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Revenue:</span>
                    <span className="font-semibold text-purple-600">TSH {item.totalRevenue.toFixed(0)}</span>
                  </div>
                </div>
              </div>
            ));
          })()}
        </div>
      </div>
    </div>
  );

  const renderWaiters = () => (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-bold text-gray-800">Waiters Management</h2>
          <button
            onClick={() => setShowAddWaiter(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="mr-2" />
            Add New Waiter
          </button>
        </div>

        {/* Waiter Calendar Modal */}
        {showCalendar && selectedWaiter && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
              <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 text-white rounded-t-2xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                      <FontAwesomeIcon icon={getIconFromString(selectedWaiter.avatar)} className="text-2xl" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold">{selectedWaiter.name} - Orders Calendar</h3>
                      <p className="text-purple-100">Orders by Date</p>
                    </div>
                  </div>
                  <button
                    onClick={closeWaiterCalendar}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    <FontAwesomeIcon icon={faTimes} className="text-xl" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => navigateMonth('prev')}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    <FontAwesomeIcon icon={faChevronLeft} className="text-xl" />
                  </button>
                  <h4 className="text-xl font-semibold min-w-[200px] text-center">
                    {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </h4>
                  <button
                    onClick={() => navigateMonth('next')}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    <FontAwesomeIcon icon={faChevronRight} className="text-xl" />
                  </button>
                </div>
              </div>

              <div className="p-6">

                {/* Calendar Grid */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  {/* Calendar Header */}
                  <div className="grid grid-cols-7 bg-gray-100 border-b border-gray-200">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <div key={day} className="p-3 text-center font-semibold text-gray-700 border-r border-gray-200 last:border-r-0">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar Body */}
                  <div className="grid grid-cols-7">
                    {/* Empty cells for days before month starts */}
                    {Array.from({ length: getFirstDayOfMonth(selectedDate) }, (_, i) => (
                      <div key={`empty-${i}`} className="h-24 border-r border-b border-gray-200 last:border-r-0"></div>
                    ))}

                    {/* Days of the month */}
                    {Array.from({ length: getDaysInMonth(selectedDate) }, (_, i) => {
                      const day = i + 1;
                      const currentDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), day);
                      const stats = getWaiterStatsForDate(currentDate, selectedWaiter.id);
                      const isToday = formatDate(currentDate) === formatDate(new Date());

                      return (
                        <div
                          key={day}
                          className={`h-24 border-r border-b border-gray-200 last:border-r-0 p-2 ${isToday ? 'bg-blue-50' : 'bg-white'
                            } hover:bg-gray-50 transition-colors`}
                        >
                          <div className={`text-sm font-medium mb-1 ${isToday ? 'text-blue-600' : 'text-gray-800'}`}>
                            {day}
                          </div>

                          {/* Activity indicators for specific waiter */}
                          {stats.orders > 0 && (
                            <div className="space-y-1">
                              <div className="text-xs bg-green-100 text-green-800 px-1 py-0.5 rounded">
                                TSH {stats.revenue.toFixed(0)}
                              </div>
                              <div className="text-xs bg-gray-100 text-gray-800 px-1 py-0.5 rounded">
                                {stats.orders} orders
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Activity Summary */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <h5 className="font-semibold text-gray-800 mb-2">Total Orders This Month</h5>
                    <p className="text-2xl font-bold text-blue-600">
                      {Array.from({ length: getDaysInMonth(selectedDate) }, (_, i) => {
                        const date = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), i + 1);
                        return getOrdersForDate(date, selectedWaiter.id).length;
                      }).reduce((sum, count) => sum + count, 0)}
                    </p>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <h5 className="font-semibold text-gray-800 mb-2">Total Revenue This Month</h5>
                    <p className="text-2xl font-bold text-green-600">
                      TSH {Array.from({ length: getDaysInMonth(selectedDate) }, (_, i) => {
                        const date = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), i + 1);
                        return getOrdersForDate(date, selectedWaiter.id).reduce((sum, order) => sum + order.total, 0);
                      }).reduce((sum, revenue) => sum + revenue, 0).toFixed(0)}
                    </p>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <h5 className="font-semibold text-gray-800 mb-2">Active Days This Month</h5>
                    <p className="text-2xl font-bold text-purple-600">
                      {Array.from({ length: getDaysInMonth(selectedDate) }, (_, i) => {
                        const date = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), i + 1);
                        return getOrdersForDate(date, selectedWaiter.id).length > 0 ? 1 : 0;
                      }).reduce((sum: number, active: number) => sum + active, 0)}
                    </p>
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="mt-6 bg-white rounded-lg border border-gray-200">
                  <div className="p-4 border-b border-gray-200">
                    <h5 className="font-semibold text-gray-800">Recent Orders</h5>
                  </div>
                  <div className="p-4">
                    {(() => {
                      const waiterOrders = orders
                        .filter(order => order.waiterId === selectedWaiter.id)
                        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                        .slice(0, 10);

                      if (waiterOrders.length === 0) {
                        return (
                          <div className="text-center py-8 text-gray-500">
                            <FontAwesomeIcon icon={faUtensils} className="text-4xl mb-4 text-gray-300" />
                            <p>No orders found for this waiter</p>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3">
                          {waiterOrders.map(order => (
                            <div key={order.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  <span className="text-sm font-medium text-gray-800">
                                    Order #{order.id.split('_')[1]}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {new Date(order.timestamp).toLocaleDateString()} at {new Date(order.timestamp).toLocaleTimeString()}
                                  </span>
                                </div>
                                <div className="text-sm text-gray-600">
                                  <div className="mb-1">
                                    <strong>Items:</strong> {order.items.map(item => `${item.name} (${item.quantity})`).join(', ')}
                                  </div>
                                  <div className="mb-1">
                                    <strong>Table:</strong> {order.tableNumber} | <strong>Customer:</strong> {order.customerName || 'Walk-in'}
                                  </div>
                                  {order.notes && (
                                    <div className="text-xs text-gray-500">
                                      <strong>Notes:</strong> {order.notes}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-lg font-bold text-green-600">
                                  TSH {order.total.toFixed(2)}
                                </div>
                                <div className="text-xs text-gray-500">
                                  {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search waiters by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {showAddWaiter && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-800">Add New Waiter</h3>
                <button onClick={() => setShowAddWaiter(false)} className="text-gray-400 hover:text-gray-600">
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Name"
                  value={newWaiter.name || ''}
                  onChange={(e) => setNewWaiter({ ...newWaiter, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={newWaiter.email || ''}
                  onChange={(e) => setNewWaiter({ ...newWaiter, email: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={newWaiter.password || ''}
                  onChange={(e) => setNewWaiter({ ...newWaiter, password: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <div className="flex gap-3">
                  <button onClick={addWaiter} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-medium transition-colors">
                    Add Waiter
                  </button>
                  <button onClick={() => setShowAddWaiter(false)} className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg font-medium transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Credentials Modal */}
        {showEditCredentials && editingCredentials && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-800">Edit Login Credentials</h3>
                <button onClick={() => setShowEditCredentials(false)} className="text-gray-400 hover:text-gray-600">
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                  <input
                    type="email"
                    value={newCredentials.email}
                    onChange={(e) => setNewCredentials({ ...newCredentials, email: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter new email address"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                  <input
                    type="password"
                    value={newCredentials.password}
                    onChange={(e) => setNewCredentials({ ...newCredentials, password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter new password"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowEditCredentials(false)}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={updateCredentials}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors"
                >
                  <FontAwesomeIcon icon={faSave} className="mr-2" />
                  Update Credentials
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredWaiters.filter(w => w.role === 'waiter').map(waiter => (
            <div key={waiter.id} className="bg-gray-50 rounded-xl p-6 border border-gray-200">
              <div className="text-center mb-4">
                <div className="text-4xl mb-3 text-blue-600">
                  <FontAwesomeIcon icon={getIconFromString(waiter.avatar)} />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">{waiter.name}</h3>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${waiter.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                  {waiter.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Total Sales:</span>
                  <span className="font-semibold text-gray-800">TSH {orders.filter(order => order.waiterId === waiter.id).reduce((sum, order) => sum + order.total, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Orders Count:</span>
                  <span className="font-semibold text-gray-800">{orders.filter(order => order.waiterId === waiter.id).length}</span>
                </div>

                {/* Login Credentials Section */}
                <div className="border-t border-gray-200 pt-3 mt-3">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Login Credentials</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Email:</span>
                      <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{waiter.email}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Password:</span>
                      <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{waiter.password}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => openWaiterCalendar(waiter)}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors"
                >
                  <FontAwesomeIcon icon={faCalendarAlt} className="mr-1" />
                  View Calendar
                </button>
                <button
                  onClick={() => editCredentials(waiter)}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors"
                >
                  <FontAwesomeIcon icon={faEdit} className="mr-1" />
                  Edit
                </button>
                <button
                  onClick={() => deleteWaiter(waiter.id)}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors"
                >
                  <FontAwesomeIcon icon={faTrash} className="mr-1" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderCRUD = () => (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-bold text-gray-800">Menu Management (CRUD)</h2>
          <button
            onClick={() => setShowAddMenuItem(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="mr-2" />
            Add New Item
          </button>
        </div>

        {showAddMenuItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-800">Add New Menu Item</h3>
                <button onClick={() => setShowAddMenuItem(false)} className="text-gray-400 hover:text-gray-600">
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Item Name"
                  value={newMenuItem.name || ''}
                  onChange={(e) => setNewMenuItem({ ...newMenuItem, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <textarea
                  placeholder="Description"
                  value={newMenuItem.description || ''}
                  onChange={(e) => setNewMenuItem({ ...newMenuItem, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <input
                  type="number"
                  placeholder="Price (TSH)"
                  value={newMenuItem.price || ''}
                  onChange={(e) => setNewMenuItem({ ...newMenuItem, price: parseFloat(e.target.value) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <select
                  value={newMenuItem.category || ''}
                  onChange={(e) => setNewMenuItem({ ...newMenuItem, category: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select Category</option>
                  {categories.slice(1).map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
                <div className="flex gap-3">
                  <button onClick={addMenuItem} className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-4 rounded-lg font-medium transition-colors">
                    Add Item
                  </button>
                  <button onClick={() => setShowAddMenuItem(false)} className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg font-medium transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search menu items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredMenuItems.map(item => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg flex items-center justify-center text-white mr-3">
                        <FontAwesomeIcon icon={faUtensils} />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{item.name}</div>
                        <div className="text-sm text-gray-500">{item.description.substring(0, 50)}...</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                      {item.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    TSH {item.price.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${item.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => deleteMenuItem(item.id)}
                      className="text-red-600 hover:text-red-900"
                      title="Delete"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <h2 className="text-3xl font-bold text-gray-800 mb-8">System Settings</h2>

        {/* Restaurant Settings Section */}
        <div className="bg-gray-50 rounded-xl p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-800">Restaurant Information</h3>
            <button
              onClick={() => setShowRestaurantSettings(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors flex items-center"
            >
              <FontAwesomeIcon icon={faCog} className="mr-2" />
              Edit Settings
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-2">Restaurant Name</h4>
              <p className="text-lg font-bold text-blue-600">{restaurantSettings.name}</p>
            </div>
            <div className="bg-white rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-2">Currency</h4>
              <p className="text-lg font-bold text-green-600">{restaurantSettings.currency}</p>
            </div>
          </div>
        </div>

        {/* Data Management Section */}
        <div className="bg-gray-50 rounded-xl p-6 mb-8">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Data Management</h3>
          <p className="text-gray-600 mb-6">
            Export your current data to JSON files for backup or sharing.
          </p>

          <div className="flex flex-wrap gap-4">
            <button
              onClick={exportData}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors flex items-center"
            >
              <FontAwesomeIcon icon={faDownload} className="mr-2" />
              Export All Data
            </button>
          </div>
        </div>

        {/* System Info */}
        <div className="bg-gray-50 rounded-xl p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">System Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg p-4">
              <h4 className="font-semibold text-gray-800">Menu Items</h4>
              <p className="text-2xl font-bold text-blue-600">{menuItems.length}</p>
            </div>
            <div className="bg-white rounded-lg p-4">
              <h4 className="font-semibold text-gray-800">Waiters</h4>
              <p className="text-2xl font-bold text-green-600">{waiters.length}</p>
            </div>
            <div className="bg-white rounded-lg p-4">
              <h4 className="font-semibold text-gray-800">Orders</h4>
              <p className="text-2xl font-bold text-purple-600">{orders.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Restaurant Settings Modal */}
      {showRestaurantSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-800">Restaurant Settings</h3>
              <button onClick={() => setShowRestaurantSettings(false)} className="text-gray-400 hover:text-gray-600">
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Restaurant Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Restaurant Name *</label>
                <input
                  type="text"
                  value={restaurantSettings.name}
                  onChange={(e) => setRestaurantSettings({ ...restaurantSettings, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter restaurant name"
                />
              </div>

              {/* Logo Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Restaurant Logo</label>
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload"
                  />
                  <label
                    htmlFor="logo-upload"
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg cursor-pointer transition-colors"
                  >
                    Choose Logo
                  </label>
                  {restaurantSettings.logo && (
                    <div className="flex items-center gap-2">
                      <img src={restaurantSettings.logo} alt="Logo preview" className="w-12 h-12 object-contain" />
                      <button
                        onClick={() => setRestaurantSettings({ ...restaurantSettings, logo: undefined })}
                        className="text-red-600 hover:text-red-800"
                      >
                        <FontAwesomeIcon icon={faTimes} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Currency */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Currency</label>
                <select
                  value={restaurantSettings.currency || 'TSH'}
                  onChange={(e) => setRestaurantSettings({ ...restaurantSettings, currency: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="TSH">TSH (Tanzanian Shilling)</option>
                  <option value="USD">USD (US Dollar)</option>
                  <option value="EUR">EUR (Euro)</option>
                  <option value="GBP">GBP (British Pound)</option>
                  <option value="KES">KES (Kenyan Shilling)</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                onClick={() => setShowRestaurantSettings(false)}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-lg font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={updateRestaurantSettings}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors"
              >
                <FontAwesomeIcon icon={faSave} className="mr-2" />
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  switch (activeView) {
    case 'dashboard':
      return renderDashboard();
    case 'analytics':
      return renderAnalytics(); // Comprehensive analytics with time period controls
    case 'waiters':
      return <ForceManagement />;
    case 'crud':
      return <ForceManagement />;
    case 'settings':
      return renderSettings();
    case 'predictions':
      return <PredictionDashboard orders={orders} menuItems={menuItems} waiters={waiters} />;
    case 'system_lock':
      return <SystemLockManager />;
    default:
      return renderDashboard();
  }
};

export default AdminDashboard;