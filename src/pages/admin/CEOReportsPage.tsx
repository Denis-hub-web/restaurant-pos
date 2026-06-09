import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChartLine,
    faCoins,
    faShoppingCart,
    faArrowUp,
    faArrowDown,
    faBoxes,
    faClock
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';

type TerminalFilter = 'ALL' | 'REGULAR' | 'VIP' | 'KITCHEN';

type GroupBy = 'day' | 'week' | 'month';

type CeoSnapshot = {
    period: { startDate: string; endDate: string };
    sales: {
        totalOrders: number;
        totalRevenue: number;
        avgOrderValue: number;
        totalItems: number;
    };
    compare: {
        previousPeriod: {
            startDate: string;
            endDate: string;
            totalOrders: number;
            totalRevenue: number;
            avgOrderValue: number;
            revenueChangePct: number;
        };
        lastWeek: {
            startDate: string;
            endDate: string;
            totalOrders: number;
            totalRevenue: number;
            avgOrderValue: number;
            revenueChangePct: number;
        };
    };
    terminalBreakdown: Array<{ terminal_role: string; orders: number; revenue: number }>;
    topProducts: Array<{ name: string; units_sold: number; total_revenue: number; orders: number }>;
    lowStock: { alerts: number; items: Array<{ name: string; current_stock: number }> };
    collections: {
        total_bills: number;
        total_amount: number;
        collected_bills: number;
        collected_amount: number;
        pending_bills: number;
        pending_amount: number;
    };
};

type TrendPoint = { period: string; orders: number; revenue: number };

const fmtMoney = (n: number) => `Tsh ${Math.round(n || 0).toLocaleString()}`;

const CEOReportsPage: React.FC = () => {
    const [startDate, setStartDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [terminal, setTerminal] = useState<TerminalFilter>('ALL');
    const [groupBy, setGroupBy] = useState<GroupBy>('day');

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [snapshot, setSnapshot] = useState<CeoSnapshot | null>(null);
    const [trend, setTrend] = useState<TrendPoint[]>([]);

    const setQuickDate = (preset: 'today' | 'week' | 'month') => {
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        if (preset === 'today') {
            setStartDate(todayStr);
            setEndDate(todayStr);
            return;
        }

        if (preset === 'week') {
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            setStartDate(weekAgo.toISOString().split('T')[0]);
            setEndDate(todayStr);
            return;
        }

        const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        setStartDate(monthAgo.toISOString().split('T')[0]);
        setEndDate(todayStr);
    };

    useEffect(() => {
        const s = new Date(`${startDate}T00:00:00`);
        const e = new Date(`${endDate}T00:00:00`);
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return;
        const days = Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        if (days > 370 && groupBy === 'day') setGroupBy('week');
        if (days > 1820 && groupBy === 'week') setGroupBy('month');
    }, [startDate, endDate, groupBy]);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        (async () => {
            try {
                const snapParams = new URLSearchParams({ startDate, endDate });
                if (terminal !== 'ALL') snapParams.set('terminal', terminal);

                const trendParams = new URLSearchParams({ startDate, endDate, groupBy });
                if (terminal !== 'ALL') trendParams.set('terminal', terminal);

                const [snapRes, trendRes] = await Promise.all([
                    fetch(`${API_ENDPOINTS.admin}/analytics/ceo-snapshot?${snapParams}`, { signal: controller.signal }),
                    fetch(`${API_ENDPOINTS.admin}/analytics/revenue-report?${trendParams}`, { signal: controller.signal })
                ]);

                const [snapJson, trendJson] = await Promise.all([snapRes.json(), trendRes.json()]);

                if (!snapJson?.success) {
                    throw new Error(snapJson?.error || 'Failed to load CEO snapshot');
                }

                setSnapshot(snapJson.data);
                setTrend(trendJson?.success ? (trendJson.data || []) : []);
            } catch (e: any) {
                if (e?.name === 'AbortError') return;
                setError(e?.message || 'Failed to load CEO reports');
                setSnapshot(null);
                setTrend([]);
            } finally {
                setLoading(false);
            }
        })();

        return () => controller.abort();
    }, [startDate, endDate, terminal, groupBy]);

    const revenueChange = snapshot?.compare?.previousPeriod?.revenueChangePct ?? 0;
    const lastWeekChange = snapshot?.compare?.lastWeek?.revenueChangePct ?? 0;

    const terminalRows = useMemo(() => {
        const rows = snapshot?.terminalBreakdown || [];
        const total = rows.reduce((s, r) => s + Number(r.revenue || 0), 0);
        return rows
            .map((r) => ({
                ...r,
                pct: total > 0 ? (Number(r.revenue || 0) / total) * 100 : 0
            }))
            .sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0));
    }, [snapshot]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[70vh]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 font-medium">Loading CEO report...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold text-gray-900">CEO Report</h2>
                    <p className="text-gray-600 mt-1">Sales, collections, inventory risk, and performance</p>
                </div>
                <div className="text-xs font-bold text-gray-500">
                    {startDate} → {endDate}
                </div>
            </div>

            {error ? (
                <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-4 font-semibold">
                    {error}
                </div>
            ) : null}

            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-bold text-gray-800">Filters</h3>
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => setQuickDate('today')}
                            className="px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200"
                        >
                            Today
                        </button>
                        <button
                            onClick={() => setQuickDate('week')}
                            className="px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-semibold hover:bg-purple-200"
                        >
                            7 Days
                        </button>
                        <button
                            onClick={() => setQuickDate('month')}
                            className="px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-semibold hover:bg-green-200"
                        >
                            30 Days
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-3">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>
                    <div className="lg:col-span-3">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>
                    <div className="lg:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Group By</label>
                        <select
                            value={groupBy}
                            onChange={(e) => setGroupBy(e.target.value as GroupBy)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        >
                            <option value="day">Daily</option>
                            <option value="week">Weekly</option>
                            <option value="month">Monthly</option>
                        </select>
                    </div>
                    <div className="lg:col-span-4">
                        <div className="text-sm font-semibold text-gray-700 mb-2">Terminal</div>
                        <div className="flex flex-wrap items-center gap-2">
                            {(['ALL', 'REGULAR', 'VIP', 'KITCHEN'] as const).map((t) => (
                                <button
                                    key={t}
                                    onClick={() => setTerminal(t)}
                                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${terminal === t ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl shadow-lg p-5 text-white flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faCoins} className="text-2xl" />
                        </div>
                        <span className={`flex items-center text-sm font-semibold ${revenueChange >= 0 ? 'text-emerald-200' : 'text-red-200'}`}>
                            <FontAwesomeIcon icon={revenueChange >= 0 ? faArrowUp : faArrowDown} className="mr-1" />
                            {Math.abs(revenueChange).toFixed(1)}%
                        </span>
                    </div>
                    <div className="mt-4">
                        <p className="text-blue-100 text-sm font-medium mb-1">Revenue</p>
                        <p className="text-2xl lg:text-3xl font-bold">{fmtMoney(snapshot?.sales?.totalRevenue || 0)}</p>
                        <p className="text-xs text-blue-100/90 mt-2">vs prev: {fmtMoney(snapshot?.compare?.previousPeriod?.totalRevenue || 0)}</p>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl shadow-lg p-5 text-white flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faShoppingCart} className="text-2xl" />
                        </div>
                        <span className={`flex items-center text-sm font-semibold ${lastWeekChange >= 0 ? 'text-emerald-200' : 'text-red-200'}`}>
                            <FontAwesomeIcon icon={lastWeekChange >= 0 ? faArrowUp : faArrowDown} className="mr-1" />
                            {Math.abs(lastWeekChange).toFixed(1)}%
                        </span>
                    </div>
                    <div className="mt-4">
                        <p className="text-purple-100 text-sm font-medium mb-1">Orders</p>
                        <p className="text-2xl lg:text-3xl font-bold">{snapshot?.sales?.totalOrders || 0}</p>
                        <p className="text-xs text-purple-100/90 mt-2">same week: {snapshot?.compare?.lastWeek?.totalOrders || 0}</p>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl shadow-lg p-5 text-white flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faChartLine} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-emerald-100 text-sm font-medium mb-1">Avg Ticket</p>
                        <p className="text-2xl lg:text-3xl font-bold">{fmtMoney(snapshot?.sales?.avgOrderValue || 0)}</p>
                        <p className="text-xs text-emerald-100/90 mt-2">items: {snapshot?.sales?.totalItems || 0}</p>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-teal-500 to-teal-600 rounded-2xl shadow-lg p-5 text-white flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faCoins} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-teal-100 text-sm font-medium mb-1">Collected</p>
                        <p className="text-2xl lg:text-3xl font-bold">{fmtMoney(snapshot?.collections?.collected_amount || 0)}</p>
                        <p className="text-xs text-teal-100/90 mt-2">bills: {snapshot?.collections?.collected_bills || 0}</p>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl shadow-lg p-5 text-white flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faClock} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-orange-100 text-sm font-medium mb-1">Pending</p>
                        <p className="text-2xl lg:text-3xl font-bold">{fmtMoney(snapshot?.collections?.pending_amount || 0)}</p>
                        <p className="text-xs text-orange-100/90 mt-2">bills: {snapshot?.collections?.pending_bills || 0}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faChartLine} className="mr-3 text-blue-600" />
                            Revenue Trend
                        </h3>
                        <div className="text-xs font-bold text-gray-400">{groupBy.toUpperCase()}</div>
                    </div>

                    <div className="h-80 lg:h-96 mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="ceoRevenueWave" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.03} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                                <YAxis tick={{ fontSize: 10 }} />
                                <Tooltip formatter={(v: any) => (typeof v === 'number' ? fmtMoney(v) : v)} />
                                <Area type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} fill="url(#ceoRevenueWave)" dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center">
                        <FontAwesomeIcon icon={faChartLine} className="mr-3 text-purple-600" />
                        Terminal Split
                    </h3>
                    <div className="mt-4 space-y-3">
                        {terminalRows.length === 0 ? (
                            <div className="text-sm font-semibold text-gray-500">No sales in this range</div>
                        ) : terminalRows.map((t) => (
                            <div key={t.terminal_role} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                                <div className="flex items-center justify-between">
                                    <div className="font-bold text-gray-800">{t.terminal_role}</div>
                                    <div className="text-xs font-bold text-gray-500">{t.pct.toFixed(0)}%</div>
                                </div>
                                <div className="mt-2 text-sm text-gray-700">
                                    <div className="flex items-center justify-between">
                                        <span>Revenue</span>
                                        <span className="font-mono font-bold">{fmtMoney(t.revenue)}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span>Orders</span>
                                        <span className="font-mono font-bold">{t.orders}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center">
                        <FontAwesomeIcon icon={faCoins} className="mr-3 text-emerald-600" />
                        Top Products
                    </h3>
                    <div className="mt-4 overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-500">
                                    <th className="py-2 pr-3">Product</th>
                                    <th className="py-2 pr-3">Orders</th>
                                    <th className="py-2 pr-3">Units</th>
                                    <th className="py-2 pr-3">Revenue</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(snapshot?.topProducts || []).map((p) => (
                                    <tr key={p.name} className="border-t border-gray-100">
                                        <td className="py-2 pr-3 font-semibold text-gray-800 whitespace-nowrap">{p.name}</td>
                                        <td className="py-2 pr-3 text-gray-700">{p.orders}</td>
                                        <td className="py-2 pr-3 text-gray-700">{p.units_sold}</td>
                                        <td className="py-2 pr-3 font-mono font-bold text-gray-900">{fmtMoney(p.total_revenue)}</td>
                                    </tr>
                                ))}
                                {(snapshot?.topProducts || []).length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-6 text-center text-gray-500 font-semibold">No products in this range</td>
                                    </tr>
                                ) : null}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faBoxes} className="mr-3 text-orange-600" />
                            Low Stock
                        </h3>
                        <div className="text-sm font-bold text-gray-500">{snapshot?.lowStock?.alerts || 0} alerts</div>
                    </div>

                    <div className="mt-4 space-y-2">
                        {(snapshot?.lowStock?.items || []).map((i) => (
                            <div key={i.name} className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                                <div className="font-semibold text-gray-800">{i.name}</div>
                                <div className="font-mono font-bold text-gray-900">{i.current_stock}</div>
                            </div>
                        ))}
                        {(snapshot?.lowStock?.items || []).length === 0 ? (
                            <div className="text-sm font-semibold text-gray-500">No low stock items</div>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CEOReportsPage;
