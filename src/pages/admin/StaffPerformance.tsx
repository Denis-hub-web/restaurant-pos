import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrophy, faUsers, faCoins, faChartLine, faCalendarAlt } from '@fortawesome/free-solid-svg-icons';

interface WaiterStats {
    waiter_id: number;
    waiter_name: string;
    total_orders: number;
    total_revenue: number;
    total_items: number;
    avg_order_value: number;
}

const StaffPerformance: React.FC = () => {
    const [stats, setStats] = useState<WaiterStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'all'>('today');

    const fetchPerformance = async () => {
        setLoading(true);
        try {
            let startDate = '';
            const today = new Date();

            if (dateRange === 'today') {
                startDate = today.toISOString().split('T')[0];
            } else if (dateRange === 'week') {
                const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
                startDate = weekAgo.toISOString().split('T')[0];
            } else if (dateRange === 'month') {
                const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
                startDate = monthAgo.toISOString().split('T')[0];
            }

            const { API_BASE_URL } = require('../../config/api');
            const url = startDate
                ? `${API_BASE_URL}/api/admin/analytics/waiter-performance?startDate=${startDate}`
                : `${API_BASE_URL}/api/admin/analytics/waiter-performance`;

            const response = await fetch(url);
            const result = await response.json();

            if (result.success) {
                setStats(result.data);
            }
        } catch (error) {
            console.error('Failed to fetch performance data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPerformance();
    }, [dateRange]);

    const topPerformer = stats[0];
    const totalRevenue = stats.reduce((sum, s) => sum + s.total_revenue, 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">Staff Performance</h2>
                    <p className="text-gray-600 mt-1">Track waiter sales and productivity</p>
                </div>

                {/* Date Range Selector */}
                <div className="flex bg-white rounded-xl border-2 border-gray-200 p-1 shadow-sm overflow-x-auto no-scrollbar">
                    {(['today', 'week', 'month', 'all'] as const).map(period => (
                        <button
                            key={period}
                            onClick={() => setDateRange(period)}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${dateRange === period
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'text-gray-600 hover:bg-gray-100'
                                }`}
                        >
                            {period === 'today' ? 'Today' : period === 'week' ? 'This Week' : period === 'month' ? 'This Month' : 'All Time'}
                        </button>
                    ))}
                </div>
            </div>

            {/* Top Performer Highlight */}
            {topPerformer && (
                <div className="bg-gradient-to-br from-yellow-400 via-orange-400 to-red-400 rounded-2xl shadow-2xl p-6 lg:p-8 text-white">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="flex items-center">
                            <div className="w-16 h-16 lg:w-20 lg:h-20 bg-white/20 rounded-full flex items-center justify-center mr-4 lg:mr-6 shrink-0">
                                <FontAwesomeIcon icon={faTrophy} className="text-3xl lg:text-5xl" />
                            </div>
                            <div>
                                <p className="text-sm font-medium opacity-90">🏆 Top Performer</p>
                                <h3 className="text-2xl lg:text-4xl font-bold mt-1 line-clamp-1">{topPerformer.waiter_name}</h3>
                                <p className="text-sm lg:text-lg mt-1 lg:mt-2 opacity-90">
                                    {topPerformer.total_orders} orders • Tsh {topPerformer.total_revenue.toLocaleString()}
                                </p>
                            </div>
                        </div>
                        <div className="lg:text-right border-l-4 lg:border-l-0 lg:border-r-4 border-white/30 pl-4 lg:pl-0 lg:pr-4">
                            <p className="text-sm opacity-90">Avg Order Value</p>
                            <p className="text-2xl lg:text-3xl font-bold">Tsh {(topPerformer.avg_order_value || 0).toLocaleString()}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 lg:p-6 shadow-sm">
                    <div className="flex items-center mb-3">
                        <FontAwesomeIcon icon={faUsers} className="text-xl lg:text-2xl text-blue-600 mr-2 lg:mr-3" />
                        <p className="text-xs lg:text-sm font-semibold text-blue-700 uppercase tracking-wider">Active Staff</p>
                    </div>
                    <p className="text-2xl lg:text-3xl font-bold text-blue-900">{stats.length}</p>
                </div>

                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 lg:p-6 shadow-sm">
                    <div className="flex items-center mb-3">
                        <FontAwesomeIcon icon={faCoins} className="text-xl lg:text-2xl text-green-600 mr-2 lg:mr-3" />
                        <p className="text-xs lg:text-sm font-semibold text-green-700 uppercase tracking-wider">Total Revenue</p>
                    </div>
                    <p className="text-2xl lg:text-3xl font-bold text-green-900">Tsh {totalRevenue.toLocaleString()}</p>
                </div>

                <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 lg:p-6 shadow-sm">
                    <div className="flex items-center mb-3">
                        <FontAwesomeIcon icon={faChartLine} className="text-xl lg:text-2xl text-purple-600 mr-2 lg:mr-3" />
                        <p className="text-xs lg:text-sm font-semibold text-purple-700 uppercase tracking-wider">Avg Rev/Staff</p>
                    </div>
                    <p className="text-2xl lg:text-3xl font-bold text-purple-900">
                        Tsh {stats.length > 0 ? Math.round(totalRevenue / stats.length).toLocaleString() : '0'}
                    </p>
                </div>
            </div>

            {/* Leaderboard Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                    <h3 className="text-xl font-bold text-gray-800">Performance Leaderboard</h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase">Rank</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-700 uppercase">Waiter</th>
                                <th className="px-6 py-3 text-center text-xs font-bold text-gray-700 uppercase">Orders</th>
                                <th className="px-6 py-3 text-right text-xs font-bold text-gray-700 uppercase">Revenue</th>
                                <th className="px-6 py-3 text-center text-xs font-bold text-gray-700 uppercase">Items Sold</th>
                                <th className="px-6 py-3 text-right text-xs font-bold text-gray-700 uppercase">Avg Order</th>
                                <th className="px-6 py-3 text-center text-xs font-bold text-gray-700 uppercase">Performance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center">
                                        <div className="flex items-center justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                            <span className="ml-3 text-gray-600">Loading performance data...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : stats.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                        No performance data available
                                    </td>
                                </tr>
                            ) : (
                                stats.map((waiter, index) => {
                                    const performanceScore = totalRevenue > 0 ? (waiter.total_revenue / totalRevenue) * 100 : 0;
                                    const medalEmoji = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '';

                                    return (
                                        <tr key={waiter.waiter_id} className={`hover:bg-gray-50 transition-colors ${index < 3 ? 'bg-yellow-50' : ''}`}>
                                            <td className="px-6 py-4">
                                                <span className={`text-2xl font-bold ${index < 3 ? 'text-yellow-600' : 'text-gray-400'}`}>
                                                    {medalEmoji || `#${index + 1}`}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-bold text-gray-800">{waiter.waiter_name}</p>
                                                <p className="text-xs text-gray-500">ID: {waiter.waiter_id}</p>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className="font-mono text-lg font-semibold text-blue-600">{waiter.total_orders}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="font-mono text-lg font-bold text-green-600">
                                                    Tsh {(waiter.total_revenue || 0).toLocaleString()}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className="font-mono text-sm text-gray-700">{waiter.total_items || 0}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="font-mono text-sm text-gray-600">
                                                    Tsh {(waiter.avg_order_value || 0).toLocaleString()}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-center">
                                                    <div className="w-24 bg-gray-200 rounded-full h-2 mr-2">
                                                        <div
                                                            className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full"
                                                            style={{ width: `${performanceScore}%` }}
                                                        ></div>
                                                    </div>
                                                    <span className="text-xs font-semibold text-gray-600">{performanceScore.toFixed(1)}%</span>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default StaffPerformance;
