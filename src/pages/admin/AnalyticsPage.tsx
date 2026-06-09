import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChartLine, faChartPie, faChartBar, faCalendarAlt } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface RevenueData {
    period: string;
    orders: number;
    revenue: number;
}

interface TerminalPerformance {
    terminal_role: string;
    total_orders: number;
    total_revenue: number;
    revenue_percentage: number;
    [key: string]: any; // Add index signature for Recharts
}

const AnalyticsPage: React.FC = () => {
    const [revenueData, setRevenueData] = useState<RevenueData[]>([]);
    const [terminalData, setTerminalData] = useState<TerminalPerformance[]>([]);
    const [loading, setLoading] = useState(true);
    const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
    const [startDate, setStartDate] = useState(() => {
        const date = new Date();
        date.setDate(date.getDate() - 30);
        return date.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const setQuickDate = (preset: 'today' | 'week' | 'month') => {
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        if (preset === 'today') {
            setStartDate(todayStr);
            setEndDate(todayStr);
        } else if (preset === 'week') {
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            setStartDate(weekAgo.toISOString().split('T')[0]);
            setEndDate(todayStr);
        } else if (preset === 'month') {
            const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            setStartDate(monthAgo.toISOString().split('T')[0]);
            setEndDate(todayStr);
        }
    };

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            // Fetch revenue trend
            const revenueResponse = await fetch(
                `${API_ENDPOINTS.admin}/analytics/revenue-report?startDate=${startDate}&endDate=${endDate}&groupBy=${groupBy}`
            );
            const revenueResult = await revenueResponse.json();

            if (revenueResult.success) {
                setRevenueData(revenueResult.data);
            }

            // Fetch terminal performance
            const terminalResponse = await fetch(`${API_ENDPOINTS.admin}/analytics/terminal-performance`);
            const terminalResult = await terminalResponse.json();

            if (terminalResult.success) {
                setTerminalData(terminalResult.data);
            }
        } catch (error) {
            console.error('Failed to fetch analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalytics();
    }, [groupBy, startDate, endDate]);

    const COLORS = {
        REGULAR: '#3b82f6',
        VIP: '#8b5cf6',
        KITCHEN: '#10b981'
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">Advanced Analytics</h2>
                <p className="text-gray-600 mt-1">Comprehensive sales trends and visualizations</p>
            </div>

            {/* Date Range Filters */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Filters</h3>

                {/* Quick Presets */}
                <div className="mb-6 flex flex-wrap gap-2">
                    <button
                        onClick={() => setQuickDate('today')}
                        className="flex-1 sm:flex-none px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200 transition-colors"
                    >
                        Today
                    </button>
                    <button
                        onClick={() => setQuickDate('week')}
                        className="flex-1 sm:flex-none px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-semibold hover:bg-purple-200 transition-colors"
                    >
                        This Week
                    </button>
                    <button
                        onClick={() => setQuickDate('month')}
                        className="flex-1 sm:flex-none px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-semibold hover:bg-green-200 transition-colors"
                    >
                        This Month
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Group By</label>
                        <select
                            value={groupBy}
                            onChange={(e) => setGroupBy(e.target.value as any)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="day">Daily</option>
                            <option value="week">Weekly</option>
                            <option value="month">Monthly</option>
                        </select>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center h-96">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600"></div>
                </div>
            ) : (
                <>
                    {/* Revenue Trend Chart */}
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center mb-6">
                            <FontAwesomeIcon icon={faChartLine} className="text-2xl text-blue-600 mr-3" />
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">Revenue Trend</h3>
                                <p className="text-sm text-gray-600">Sales performance over time</p>
                            </div>
                        </div>

                        <ResponsiveContainer width="100%" height={350}>
                            <LineChart data={revenueData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="period"
                                    stroke="#6b7280"
                                    style={{ fontSize: '12px' }}
                                />
                                <YAxis
                                    stroke="#6b7280"
                                    style={{ fontSize: '12px' }}
                                    tickFormatter={(value: number) => `${(value / 1000).toFixed(0)}k`}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: '#fff',
                                        border: '2px solid #e5e7eb',
                                        borderRadius: '12px',
                                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                                    }}
                                    formatter={(value: any) => [`Tsh ${Number(value || 0).toLocaleString()}`, 'Revenue']}
                                />
                                <Legend />
                                <Line
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="#3b82f6"
                                    strokeWidth={3}
                                    dot={{ fill: '#3b82f6', r: 5 }}
                                    activeDot={{ r: 8 }}
                                    name="Revenue (Tsh)"
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Orders Trend Chart */}
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center mb-6">
                            <FontAwesomeIcon icon={faChartBar} className="text-2xl text-purple-600 mr-3" />
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">Order Volume</h3>
                                <p className="text-sm text-gray-600">Number of orders by period</p>
                            </div>
                        </div>

                        <ResponsiveContainer width="100%" height={350}>
                            <BarChart data={revenueData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="period"
                                    stroke="#6b7280"
                                    style={{ fontSize: '12px' }}
                                />
                                <YAxis
                                    stroke="#6b7280"
                                    style={{ fontSize: '12px' }}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: '#fff',
                                        border: '2px solid #e5e7eb',
                                        borderRadius: '12px',
                                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                                    }}
                                />
                                <Legend />
                                <Bar
                                    dataKey="orders"
                                    fill="#8b5cf6"
                                    radius={[8, 8, 0, 0]}
                                    name="Orders"
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Terminal Performance Pie Chart */}
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center mb-6">
                            <FontAwesomeIcon icon={faChartPie} className="text-2xl text-green-600 mr-3" />
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">Revenue Distribution</h3>
                                <p className="text-sm text-gray-600">Sales by terminal</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                    <Pie
                                        data={terminalData}
                                        dataKey="total_revenue"
                                        nameKey="terminal_role"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={100}
                                        label={(entry: any) => `${entry.terminal_role}: ${entry.revenue_percentage.toFixed(1)}%`}
                                    >
                                        {terminalData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[entry.terminal_role as keyof typeof COLORS]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value: any) => `Tsh ${Number(value || 0).toLocaleString()}`}
                                    />
                                </PieChart>
                            </ResponsiveContainer>

                            {/* Legend & Stats */}
                            <div className="flex flex-col justify-center space-y-4">
                                {terminalData.map((terminal) => (
                                    <div key={terminal.terminal_role} className="flex items-center justify-between p-3 lg:p-4 bg-gray-50 rounded-xl border border-gray-100 shadow-sm">
                                        <div className="flex items-center min-w-0">
                                            <div
                                                className="w-3 h-3 lg:w-4 lg:h-4 rounded-full mr-2 lg:mr-3 shrink-0"
                                                style={{ backgroundColor: COLORS[terminal.terminal_role as keyof typeof COLORS] }}
                                            ></div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-gray-800 text-sm lg:text-base truncate">{terminal.terminal_role}</p>
                                                <p className="text-xs text-gray-500">{terminal.total_orders} orders</p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0 ml-4">
                                            <p className="font-bold text-gray-800 text-sm lg:text-base">Tsh {terminal.total_revenue.toLocaleString()}</p>
                                            <p className="text-xs font-semibold text-blue-600">{terminal.revenue_percentage.toFixed(1)}%</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default AnalyticsPage;
