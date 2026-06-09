import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowDown,
    faArrowUp,
    faChartLine,
    faChartPie,
    faCoins,
    faClock,
    faExclamationTriangle,
    faFilter,
    faFireAlt,
    faHourglassHalf,
    faPrint,
    faShoppingCart,
    faSkullCrossbones,
    faTrophy,
    faUsers,
    faReceipt,
    faRotate
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

import {
    Area,
    AreaChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';

interface DashboardData {
    today: {
        totalOrders: number;
        totalRevenue: number;
        avgOrderValue: number;
        totalItems: number;
    };
    growth: {
        revenue: number;
    };
    terminalBreakdown: Array<{
        terminal_role: string;
        orders: number;
        revenue: number;
    }>;
    bestSellingProduct: {
        item_name: string;
        units_sold: number;
    };
    topWaiter: {
        waiter_name: string;
        revenue: number;
    };
    lowStockAlerts: number;
    lowStockItems: Array<{
        name: string;
        current_stock: number;
    }>;

    period?: { startDate: string; endDate: string };
    collections?: {
        total_bills: number;
        total_amount: number;
        collected_bills: number;
        collected_amount: number;
        pending_bills: number;
        pending_amount: number;
    };
}

interface RevenuePoint {
    period: string;
    orders: number;
    revenue: number;
}

interface TopProduct {
    name: string;
    orders: number;
    units_sold: number;
    total_revenue: number;
    avg_price: number;
}

interface ProfitItem {
    name: string;
    terminal: string;
    units_sold: number;
    purchase_price: number;
    avg_sell_price: number;
    total_cost: number;
    total_revenue: number;
    profit: number;
    profit_margin: number;
}

interface TerminalPerf {
    terminal_role: string;
    total_orders: number;
    total_revenue: number;
    total_items: number;
    revenue_percentage: number;
    order_percentage: number;
}

type TerminalFilter = 'ALL' | 'REGULAR' | 'VIP' | 'KITCHEN';

type ActivityRow = {
    id: number;
    timestamp: string;
    table_id: string;
    waiter_id: number;
    waiter_name: string;
    terminal_role: string;
    action_type: 'kitchen_print' | 'bill_print';
    item_name: string;
    qty: number;
    total_line: number;
};

const fmtMoney = (n: number) => `Tsh ${Math.round(Number(n || 0)).toLocaleString()}`;

const normalizeTerminal = (t: string) => {
    const up = String(t || '').trim().toUpperCase();
    if (up.startsWith('KITCHEN')) return 'KITCHEN';
    if (up.startsWith('VIP')) return 'VIP';
    if (up.startsWith('REGULAR')) return 'REGULAR';
    return up;
};

const AdminDashboard: React.FC = () => {
    const [data, setData] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdate, setLastUpdate] = useState(new Date());
    const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);

    const [terminal, setTerminal] = useState<TerminalFilter>('ALL');
    const [activityRows, setActivityRows] = useState<ActivityRow[]>([]);
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [refreshMs, setRefreshMs] = useState(3000);

    const [groupBy, setGroupBy] = useState<'hour' | 'day' | 'week' | 'month'>('day');
    const [groupByNote, setGroupByNote] = useState('');
    const [activeSection, setActiveSection] = useState<'SALES' | 'STOCK' | 'PRODUCT'>('SALES');

    const [productQuery, setProductQuery] = useState('');
    const [productSuggestions, setProductSuggestions] = useState<string[]>([]);
    const [selectedProduct, setSelectedProduct] = useState<string>('');
    const [productTrend, setProductTrend] = useState<any[]>([]);
    const [productMetric, setProductMetric] = useState<'revenue' | 'units' | 'orders'>('revenue');
    const [productTrendLoading, setProductTrendLoading] = useState(false);

    const [revenueSeries, setRevenueSeries] = useState<RevenuePoint[]>([]);
    const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
    const [profitItems, setProfitItems] = useState<ProfitItem[]>([]);
    const [terminalPerf, setTerminalPerf] = useState<TerminalPerf[]>([]);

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

    const fetchDashboardData = async () => {
        setLoading(true);
        setError(null);
        try {
            const snapParams = new URLSearchParams({ startDate, endDate });
            if (terminal !== 'ALL') snapParams.set('terminal', terminal);

            const activityParams = new URLSearchParams({ startDate, endDate, limit: '80' });
            if (terminal !== 'ALL') activityParams.set('terminal', terminal);

            const [snapRes, activityRes] = await Promise.all([
                fetch(`${API_ENDPOINTS.admin}/analytics/ceo-snapshot?${snapParams}`),
                fetch(`${API_ENDPOINTS.admin}/analytics/live-activity?${activityParams}`)
            ]);

            const [snapJson, activityJson] = await Promise.all([snapRes.json(), activityRes.json()]);

            if (!snapJson?.success) {
                throw new Error(snapJson?.error || 'Failed to load collections summary');
            }

            const collections = snapJson?.data?.collections;
            const period = snapJson?.data?.period;

            setData({
                today: { totalOrders: 0, totalRevenue: 0, avgOrderValue: 0, totalItems: 0 },
                growth: { revenue: 0 },
                terminalBreakdown: [],
                bestSellingProduct: { item_name: '', units_sold: 0 },
                topWaiter: { waiter_name: '', revenue: 0 },
                lowStockAlerts: 0,
                lowStockItems: [],
                period,
                collections
            });

            setActivityRows(activityJson?.success ? (activityJson.data || []) : []);
            setLastUpdate(new Date());
        } catch (e) {
            console.error('Failed to fetch dashboard data:', e);
            setError('Cannot reach backend analytics endpoints');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, [startDate, endDate, terminal, groupBy]);

    useEffect(() => {
        const s = new Date(`${startDate}T00:00:00`);
        const e = new Date(`${endDate}T00:00:00`);
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return;
        const days = Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        let next: 'hour' | 'day' | 'week' | 'month' = groupBy;
        let note = '';

        if (days > 45 && next === 'hour') {
            next = 'day';
            note = 'Hourly view is limited to 45 days. Switched to Daily.';
        }

        if (days > 370 && next === 'day') {
            next = 'week';
            note = 'Daily view is limited to 370 days. Switched to Weekly.';
        }

        if (days > 1820 && next === 'week') {
            next = 'month';
            note = 'Weekly view is limited to 5 years. Switched to Monthly.';
        }

        if (next !== groupBy) {
            setGroupBy(next);
        }
        setGroupByNote(note);
    }, [startDate, endDate, groupBy]);

    useEffect(() => {
        const q = productQuery.trim();
        if (q.length < 2) {
            setProductSuggestions([]);
            return;
        }

        const controller = new AbortController();
        const t = setTimeout(async () => {
            try {
                const params = new URLSearchParams({ q, limit: '12' });
                const res = await fetch(`${API_ENDPOINTS.admin}/analytics/product-search?${params}`, { signal: controller.signal });
                const json = await res.json();
                setProductSuggestions(json?.success ? (json.items || []) : []);
            } catch (e) {
                setProductSuggestions([]);
            }
        }, 250);

        return () => {
            clearTimeout(t);
            controller.abort();
        };
    }, [productQuery]);

    useEffect(() => {
        const itemName = selectedProduct.trim();
        if (!itemName) {
            setProductTrend([]);
            return;
        }

        const controller = new AbortController();
        setProductTrendLoading(true);

        (async () => {
            try {
                const params = new URLSearchParams({ itemName, startDate, endDate, groupBy });
                const res = await fetch(`${API_ENDPOINTS.admin}/analytics/product-trend?${params}`, { signal: controller.signal });
                const json = await res.json();
                setProductTrend(json?.success ? (json.data || []) : []);
            } catch (e) {
                setProductTrend([]);
            } finally {
                setProductTrendLoading(false);
            }
        })();

        return () => controller.abort();
    }, [selectedProduct, startDate, endDate, groupBy]);

    const collections = data?.collections || {
        total_bills: 0,
        total_amount: 0,
        collected_bills: 0,
        collected_amount: 0,
        pending_bills: 0,
        pending_amount: 0
    };

    const normalizedActivity = useMemo(
        () =>
            activityRows.map((r) => ({
                ...r,
                terminal_role: normalizeTerminal(r.terminal_role)
            })),
        [activityRows]
    );

    const groupedActivity = useMemo(() => {
        const keyFor = (ts: string) => {
            const raw = String(ts || '').trim();
            if (groupBy === 'month') return raw.slice(0, 7);
            if (groupBy === 'day') return raw.slice(0, 10);
            if (groupBy === 'hour') return raw.slice(0, 13) + ':00';

            const d = new Date(raw.replace(' ', 'T'));
            if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
            const day = d.getDay();
            const diffToMon = (day + 6) % 7;
            d.setDate(d.getDate() - diffToMon);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${dd}`;
        };

        const labelFor = (k: string) => {
            if (groupBy === 'month') return k;
            if (groupBy === 'hour') return k;
            if (groupBy === 'day') return k;
            return `Week of ${k}`;
        };

        const map = new Map<string, ActivityRow[]>();
        for (const row of normalizedActivity) {
            const k = keyFor(row.timestamp);
            map.set(k, [...(map.get(k) || []), row]);
        }

        return Array.from(map.entries())
            .sort((a, b) => (a[0] < b[0] ? 1 : -1))
            .map(([key, rows]) => ({ key, label: labelFor(key), rows }));
    }, [normalizedActivity, groupBy]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 font-medium">Loading dashboard...</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-gray-600">Terminal</span>
                    {(['ALL', 'REGULAR', 'VIP', 'KITCHEN'] as const).map(t => (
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
        );
    }

    if (!data) {
        return (
            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6">
                <p className="text-red-600 font-medium">Failed to load dashboard data</p>
            </div>
        );
    }

    const showLegacyDashboard = false;
    if (!showLegacyDashboard) {
        return (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl lg:text-3xl font-bold text-gray-900">Admin Live Activities</h2>
                        <p className="text-gray-600 mt-1">Daily sheet prints (kitchen + bills) with collections summary</p>
                    </div>
                    <div className="sm:text-right border-l-4 sm:border-l-0 sm:border-r-4 border-gray-900 pl-4 sm:pr-4">
                        <p className="text-sm text-gray-500">Last updated</p>
                        <p className="text-xs text-gray-400">{lastUpdate.toLocaleTimeString()}</p>
                    </div>
                </div>

                {error ? (
                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-4 font-semibold">
                        {error}
                    </div>
                ) : null}

                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h3 className="text-lg font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faFilter} className="mr-3 text-blue-600" />
                            Filters
                        </h3>
                        <button
                            onClick={fetchDashboardData}
                            className="px-3 py-2 rounded-lg text-xs font-bold bg-gray-900 text-white hover:bg-gray-800 flex items-center"
                        >
                            <FontAwesomeIcon icon={faRotate} className="mr-2" />
                            Refresh
                        </button>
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
                                onChange={(e) => setGroupBy(e.target.value as any)}
                                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                            >
                                <option value="hour">Hourly</option>
                                <option value="day">Daily</option>
                                <option value="week">Weekly</option>
                                <option value="month">Monthly</option>
                            </select>
                            {groupByNote ? <div className="mt-2 text-xs font-semibold text-gray-500">{groupByNote}</div> : null}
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

                    <div className="mt-4 flex flex-wrap gap-2">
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
                        <div className="flex items-center justify-between">
                            <div className="w-11 h-11 bg-emerald-100 rounded-xl flex items-center justify-center">
                                <FontAwesomeIcon icon={faCoins} className="text-emerald-700 text-xl" />
                            </div>
                            <div className="text-xs font-bold text-emerald-700">COLLECTED</div>
                        </div>
                        <div className="mt-3">
                            <div className="text-2xl font-extrabold text-emerald-900">{fmtMoney(collections.collected_amount)}</div>
                            <div className="text-sm font-semibold text-emerald-700 mt-1">{collections.collected_bills} bills</div>
                        </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                        <div className="flex items-center justify-between">
                            <div className="w-11 h-11 bg-amber-100 rounded-xl flex items-center justify-center">
                                <FontAwesomeIcon icon={faHourglassHalf} className="text-amber-700 text-xl" />
                            </div>
                            <div className="text-xs font-bold text-amber-700">PENDING</div>
                        </div>
                        <div className="mt-3">
                            <div className="text-2xl font-extrabold text-amber-900">{fmtMoney(collections.pending_amount)}</div>
                            <div className="text-sm font-semibold text-amber-700 mt-1">{collections.pending_bills} bills</div>
                        </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                        <div className="flex items-center justify-between">
                            <div className="w-11 h-11 bg-slate-100 rounded-xl flex items-center justify-center">
                                <FontAwesomeIcon icon={faReceipt} className="text-slate-700 text-xl" />
                            </div>
                            <div className="text-xs font-bold text-slate-700">TOTAL</div>
                        </div>
                        <div className="mt-3">
                            <div className="text-2xl font-extrabold text-slate-900">{fmtMoney(collections.total_amount)}</div>
                            <div className="text-sm font-semibold text-slate-700 mt-1">{collections.total_bills} bills</div>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                        <h3 className="text-lg font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faPrint} className="mr-3 text-gray-900" />
                            Live Feed
                        </h3>
                        <div className="text-xs font-bold text-gray-400">{startDate} → {endDate}</div>
                    </div>

                    {groupedActivity.length === 0 ? (
                        <div className="p-6 text-sm font-semibold text-gray-500">No activity in this range.</div>
                    ) : (
                        <div className="divide-y">
                            {groupedActivity.map((g) => (
                                <div key={g.key}>
                                    <div className="px-6 py-2 bg-gray-50 text-xs font-extrabold text-gray-600">
                                        {g.label}
                                    </div>
                                    <div className="divide-y">
                                        {g.rows.map((r) => (
                                            <div key={r.id} className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${r.action_type === 'bill_print' ? 'bg-indigo-50' : 'bg-orange-50'}`}>
                                                        <FontAwesomeIcon
                                                            icon={r.action_type === 'bill_print' ? faReceipt : faPrint}
                                                            className={r.action_type === 'bill_print' ? 'text-indigo-700' : 'text-orange-700'}
                                                        />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <div className="text-sm font-extrabold text-gray-900 truncate">{r.item_name}</div>
                                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border border-gray-200 bg-white text-gray-700">
                                                                {r.terminal_role}
                                                            </span>
                                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border border-gray-200 bg-white text-gray-700">
                                                                TBL {r.table_id}
                                                            </span>
                                                        </div>
                                                        <div className="mt-1 text-xs font-semibold text-gray-500 truncate">
                                                            {String(r.timestamp)} · {r.waiter_name}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between sm:justify-end gap-4">
                                                    <div className="text-sm font-extrabold text-gray-900">x{Number(r.qty || 0).toLocaleString()}</div>
                                                    <div className="text-sm font-extrabold text-gray-900">{fmtMoney(r.total_line || 0)}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    const totalProfit = profitItems.reduce((sum, i) => sum + (i.profit || 0), 0);
    const profitMargin = data.today.totalRevenue > 0 ? (totalProfit / data.today.totalRevenue) * 100 : 0;

    const topProfit = [...profitItems]
        .filter(i => i.units_sold > 0)
        .sort((a, b) => (b.profit || 0) - (a.profit || 0))
        .slice(0, 6);

    const topLoss = [...profitItems]
        .filter(i => i.units_sold > 0 && (i.profit || 0) < 0)
        .sort((a, b) => (a.profit || 0) - (b.profit || 0))
        .slice(0, 6);

    const pieColors: Record<string, string> = {
        REGULAR: '#3b82f6',
        VIP: '#a855f7',
        KITCHEN: '#f97316'
    };

    const terminalPerfChartData: Array<Record<string, string | number>> = terminalPerf.map(t => ({
        terminal_role: t.terminal_role,
        total_revenue: t.total_revenue,
        revenue_percentage: t.revenue_percentage,
        total_orders: t.total_orders
    }));

    const showKitchenSeries = productTrend.some((p: any) =>
        (Number(p?.KITCHEN_revenue || 0) !== 0) || (Number(p?.KITCHEN_units || 0) !== 0) || (Number(p?.KITCHEN_orders || 0) !== 0)
    ) || terminalPerf.some((t) => String(t.terminal_role).toUpperCase() === 'KITCHEN');

    return (
        <div className="space-y-6">
            {/* Header with Auto-refresh Indicator */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">Insights Dashboard</h2>
                    <p className="text-gray-600 mt-1">Revenue, profit, trends and risk alerts</p>
                </div>
                <div className="sm:text-right border-l-4 sm:border-l-0 sm:border-r-4 border-blue-500 pl-4 sm:pr-4">
                    <p className="text-sm text-gray-500">Last updated</p>
                    <p className="text-xs text-gray-400">{lastUpdate.toLocaleTimeString()}</p>
                </div>
            </div>

            {error ? (
                <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-4 font-semibold">
                    {error}
                </div>
            ) : null}

            {/* Date Range Filters */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-bold text-gray-800">Filters</h3>

                    {/* Quick Presets */}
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
                            This Week
                        </button>
                        <button
                            onClick={() => setQuickDate('month')}
                            className="px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-semibold hover:bg-green-200"
                        >
                            This Month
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
                            onChange={(e) => setGroupBy(e.target.value as any)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        >
                            <option value="hour">Hourly</option>
                            <option value="day">Daily</option>
                            <option value="week">Weekly</option>
                            <option value="month">Monthly</option>
                        </select>
                        {groupByNote ? (
                            <div className="mt-2 text-xs font-semibold text-gray-500">{groupByNote}</div>
                        ) : null}
                    </div>
                    <div className="lg:col-span-4">
                        <div className="text-sm font-semibold text-gray-700 mb-2">Terminal</div>
                        <div className="flex flex-wrap items-center gap-2">
                            {(['ALL', 'REGULAR', 'VIP', 'KITCHEN'] as const).map(t => (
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

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Total Revenue */}
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl shadow-lg p-5 text-white transition-transform hover:scale-[1.02] flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faCoins} className="text-2xl" />
                        </div>
                        {data.growth.revenue !== 0 && (
                            <span className={`flex items-center text-sm font-semibold ${data.growth.revenue > 0 ? 'text-green-300' : 'text-red-300'}`}>
                                <FontAwesomeIcon icon={data.growth.revenue > 0 ? faArrowUp : faArrowDown} className="mr-1" />
                                {Math.abs(data.growth.revenue).toFixed(1)}%
                            </span>
                        )}
                    </div>
                    <div className="mt-4">
                        <p className="text-blue-100 text-sm font-medium mb-1">Total Revenue</p>
                        <p className="text-2xl lg:text-3xl font-bold">Tsh {data.today.totalRevenue.toLocaleString()}</p>
                    </div>
                </div>

                <div className={`bg-gradient-to-br ${totalProfit < 0 ? 'from-red-500 to-red-600' : 'from-emerald-500 to-emerald-600'} rounded-2xl shadow-lg p-5 text-white transition-transform hover:scale-[1.02] flex flex-col`}>
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faCoins} className="text-2xl" />
                        </div>
                        <span className={`flex items-center text-sm font-semibold ${profitMargin >= 0 ? 'text-emerald-200' : 'text-red-200'}`}>
                            {profitMargin >= 0 ? <FontAwesomeIcon icon={faArrowUp} className="mr-1" /> : <FontAwesomeIcon icon={faArrowDown} className="mr-1" />}
                            {Math.abs(profitMargin).toFixed(1)}%
                        </span>
                    </div>
                    <div className="mt-4">
                        <p className="text-white/80 text-sm font-medium mb-1">Estimated Profit</p>
                        <p className="text-2xl lg:text-3xl font-bold">Tsh {Math.round(totalProfit).toLocaleString()}</p>
                    </div>
                </div>

                {/* Total Orders */}
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl shadow-lg p-5 text-white transition-transform hover:scale-[1.02] flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faShoppingCart} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-purple-100 text-sm font-medium mb-1">Total Orders</p>
                        <p className="text-2xl lg:text-3xl font-bold">{data.today.totalOrders}</p>
                    </div>
                </div>

                {/* Average Order Value */}
                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl shadow-lg p-5 text-white transition-transform hover:scale-[1.02] flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faChartLine} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-green-100 text-sm font-medium mb-1">Avg Order Value</p>
                        <p className="text-2xl lg:text-3xl font-bold">Tsh {data.today.avgOrderValue.toLocaleString()}</p>
                    </div>
                </div>

                {/* Total Items Sold */}
                <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl shadow-lg p-5 text-white transition-transform hover:scale-[1.02] flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faUsers} className="text-2xl" />
                        </div>
                    </div>
                    <div className="mt-4">
                        <p className="text-orange-100 text-sm font-medium mb-1">Items Sold</p>
                        <p className="text-2xl lg:text-3xl font-bold">{data.today.totalItems}</p>
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                <button
                    onClick={() => setActiveSection('SALES')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border ${activeSection === 'SALES' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                >
                    Sales
                </button>
                <button
                    onClick={() => setActiveSection('STOCK')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border ${activeSection === 'STOCK' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                >
                    Stock
                </button>
                <button
                    onClick={() => setActiveSection('PRODUCT')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border ${activeSection === 'PRODUCT' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                >
                    Product Trend
                </button>
            </div>

            {activeSection === 'SALES' ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center">
                                <FontAwesomeIcon icon={faChartLine} className="mr-3 text-blue-600" />
                                Revenue Trend
                            </h3>
                            <div className="text-xs font-bold text-gray-400">{startDate} → {endDate}</div>
                        </div>
                        <div className="h-72 sm:h-80 lg:h-96 mt-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={revenueSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="revenueWave" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0.03} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                                    <YAxis tick={{ fontSize: 10 }} />
                                    <Tooltip formatter={(v: any) => (typeof v === 'number' ? `Tsh ${v.toLocaleString()}` : v)} />
                                    <Area type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} fill="url(#revenueWave)" dot={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <h3 className="text-xl font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faChartPie} className="mr-3 text-purple-600" />
                            Revenue Split
                        </h3>
                        <div className="h-72 sm:h-80 lg:h-96 mt-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={terminalPerfChartData} dataKey="total_revenue" nameKey="terminal_role" innerRadius={55} outerRadius={85} paddingAngle={2}>
                                        {terminalPerfChartData.map((t, i) => (
                                            <Cell key={i} fill={pieColors[String(t.terminal_role)] || '#64748b'} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(v: any) => (typeof v === 'number' ? `Tsh ${v.toLocaleString()}` : v)} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-4 space-y-2">
                            {terminalPerf.map(t => (
                                <div key={t.terminal_role} className="flex items-center justify-between text-sm">
                                    <div className="flex items-center">
                                        <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: pieColors[t.terminal_role] || '#64748b' }} />
                                        <span className="font-semibold text-gray-700">{t.terminal_role}</span>
                                    </div>
                                    <span className="font-mono font-bold text-gray-800">{Math.round(t.revenue_percentage).toLocaleString()}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : null}

            {activeSection === 'PRODUCT' ? (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                        <div className="flex-1 relative">
                            <div className="text-sm font-semibold text-gray-700 mb-2">Search Product</div>
                            <input
                                value={productQuery}
                                onChange={(e) => setProductQuery(e.target.value)}
                                onFocus={() => (productQuery.trim().length >= 2 ? null : setProductSuggestions([]))}
                                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-purple-500 focus:ring-4 focus:ring-purple-100 outline-none"
                                placeholder="Type product name..."
                            />
                            {productSuggestions.length > 0 ? (
                                <div className="absolute z-10 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                                    {productSuggestions.map((name) => (
                                        <button
                                            type="button"
                                            key={name}
                                            onClick={() => {
                                                setSelectedProduct(name);
                                                setProductQuery(name);
                                                setProductSuggestions([]);
                                                setActiveSection('PRODUCT');
                                            }}
                                            className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
                                        >
                                            {name}
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setProductMetric('revenue')}
                                className={`px-4 py-2 rounded-xl text-sm font-bold border ${productMetric === 'revenue' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                            >
                                Revenue
                            </button>
                            <button
                                onClick={() => setProductMetric('units')}
                                className={`px-4 py-2 rounded-xl text-sm font-bold border ${productMetric === 'units' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                            >
                                Units
                            </button>
                            <button
                                onClick={() => setProductMetric('orders')}
                                className={`px-4 py-2 rounded-xl text-sm font-bold border ${productMetric === 'orders' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                            >
                                Orders
                            </button>
                        </div>
                    </div>

                    <div className="mt-5">
                        <div className="flex items-center justify-between gap-3">
                            <div className="font-bold text-gray-800 truncate">{selectedProduct ? selectedProduct : 'Select a product to view trend'}</div>
                            <div className="text-xs font-bold text-gray-400">{startDate} → {endDate}</div>
                        </div>

                        <div className="h-80 lg:h-96 mt-3">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={productTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="trendREG" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                                        </linearGradient>
                                        <linearGradient id="trendVIP" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#a855f7" stopOpacity={0.02} />
                                        </linearGradient>
                                        <linearGradient id="trendKIT" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                                    <YAxis tick={{ fontSize: 10 }} />
                                    <Tooltip
                                        formatter={(v: any) => {
                                            if (productMetric === 'revenue') {
                                                return typeof v === 'number' ? `Tsh ${v.toLocaleString()}` : v;
                                            }
                                            return typeof v === 'number' ? v.toLocaleString() : v;
                                        }}
                                    />
                                    <Legend />
                                    <Area
                                        type="monotone"
                                        dataKey={productMetric === 'revenue' ? 'REGULAR_revenue' : productMetric === 'units' ? 'REGULAR_units' : 'REGULAR_orders'}
                                        name="REGULAR"
                                        stroke="#3b82f6"
                                        fill="url(#trendREG)"
                                        dot={false}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey={productMetric === 'revenue' ? 'VIP_revenue' : productMetric === 'units' ? 'VIP_units' : 'VIP_orders'}
                                        name="VIP"
                                        stroke="#a855f7"
                                        fill="url(#trendVIP)"
                                        dot={false}
                                    />
                                    {showKitchenSeries ? (
                                        <Area
                                            type="monotone"
                                            dataKey={productMetric === 'revenue' ? 'KITCHEN_revenue' : productMetric === 'units' ? 'KITCHEN_units' : 'KITCHEN_orders'}
                                            name="KITCHEN"
                                            stroke="#f97316"
                                            fill="url(#trendKIT)"
                                            dot={false}
                                        />
                                    ) : null}
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {productTrendLoading ? (
                            <div className="mt-3 text-sm font-semibold text-gray-500">Loading product trend...</div>
                        ) : null}
                    </div>
                </div>
            ) : null}

            {/* Terminal Performance & Highlights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Terminal Breakdown */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-4">Terminal Performance</h3>
                    <div className="space-y-4">
                        {data.terminalBreakdown.map((terminal) => {
                            const totalRevenue = data.terminalBreakdown.reduce((sum, t) => sum + t.revenue, 0);
                            const percentage = totalRevenue > 0 ? (terminal.revenue / totalRevenue) * 100 : 0;

                            return (
                                <div key={terminal.terminal_role} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center">
                                            <div className={`w-3 h-3 rounded-full mr-3 ${terminal.terminal_role === 'REGULAR' ? 'bg-blue-500' :
                                                terminal.terminal_role === 'VIP' ? 'bg-purple-500' :
                                                    'bg-green-500'
                                                }`}></div>
                                            <span className="font-semibold text-gray-700">{terminal.terminal_role}</span>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-gray-800">Tsh {terminal.revenue.toLocaleString()}</p>
                                            <p className="text-xs text-gray-500">{terminal.orders} orders</p>
                                        </div>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                        <div
                                            className={`h-2 rounded-full ${terminal.terminal_role === 'REGULAR' ? 'bg-blue-500' :
                                                terminal.terminal_role === 'VIP' ? 'bg-purple-500' :
                                                    'bg-green-500'
                                                }`}
                                            style={{ width: `${percentage}%` }}
                                        ></div>
                                    </div>
                                    <p className="text-xs text-gray-500 text-right">{percentage.toFixed(1)}% of total revenue</p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Best Sellers & Top Waiter */}
                <div className="space-y-6">
                    {/* Best Selling Product */}
                    <div className="bg-gradient-to-br from-pink-500 to-rose-500 rounded-2xl shadow-lg p-6 text-white">
                        <h3 className="text-lg font-bold mb-2">🔥 Best Seller Today</h3>
                        <p className="text-2xl font-bold">{data.bestSellingProduct.item_name}</p>
                        <p className="text-pink-100 mt-1">{data.bestSellingProduct.units_sold} units sold</p>
                    </div>

                    {/* Top Waiter */}
                    <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-2xl shadow-lg p-6 text-white">
                        <h3 className="text-lg font-bold mb-2">⭐ Top Performer</h3>
                        <p className="text-2xl font-bold">{data.topWaiter.waiter_name}</p>
                        <p className="text-indigo-100 mt-1">Tsh {data.topWaiter.revenue.toLocaleString()} revenue</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center">
                        <FontAwesomeIcon icon={faTrophy} className="mr-3 text-amber-500" />
                        Top Products
                    </h3>
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="text-xs text-gray-400">
                                    <th className="py-2">Item</th>
                                    <th className="py-2 text-center">Sold</th>
                                    <th className="py-2 text-right">Revenue</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {topProducts.slice(0, 8).map((p) => (
                                    <tr key={p.name} className="text-sm">
                                        <td className="py-2 font-semibold text-gray-800 truncate max-w-[220px]">{p.name}</td>
                                        <td className="py-2 text-center font-mono font-bold">{p.units_sold}</td>
                                        <td className="py-2 text-right font-mono font-bold text-green-700">Tsh {p.total_revenue.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center">
                        <FontAwesomeIcon icon={faFireAlt} className="mr-3 text-rose-500" />
                        Profit & Loss Drivers
                    </h3>
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <div className="text-xs font-bold text-gray-400 uppercase mb-2">Top Profit</div>
                            <div className="space-y-2">
                                {topProfit.map(i => (
                                    <div key={i.name + i.terminal} className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                                        <div className="flex items-center justify-between">
                                            <div className="font-bold text-gray-800 truncate">{i.name}</div>
                                            <div className="text-xs font-bold text-gray-500">{i.terminal}</div>
                                        </div>
                                        <div className="mt-1 text-sm font-mono font-extrabold text-emerald-700">Tsh {Math.round(i.profit).toLocaleString()}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs font-bold text-gray-400 uppercase mb-2">Top Loss</div>
                            <div className="space-y-2">
                                {topLoss.length === 0 ? (
                                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm text-gray-500">
                                        No loss items in this period
                                    </div>
                                ) : topLoss.map(i => (
                                    <div key={i.name + i.terminal} className="bg-red-50 border border-red-100 rounded-xl p-3">
                                        <div className="flex items-center justify-between">
                                            <div className="font-bold text-gray-800 truncate">{i.name}</div>
                                            <div className="text-xs font-bold text-gray-500">{i.terminal}</div>
                                        </div>
                                        <div className="mt-1 text-sm font-mono font-extrabold text-red-700">Tsh {Math.round(i.profit).toLocaleString()}</div>
                                        <div className="mt-1 text-[11px] font-semibold text-red-700">Check BUY price vs selling price (crate vs bottle issue)</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    {topLoss.length > 0 ? (
                        <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3 text-sm font-semibold text-red-800 flex items-center">
                            <FontAwesomeIcon icon={faSkullCrossbones} className="mr-2" />
                            Negative profit is almost always pricing data: buying price stored too high or not per-unit.
                        </div>
                    ) : null}
                </div>
            </div>

            {/* Low Stock Alerts */}
            {data.lowStockAlerts > 0 && (
                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-2xl p-6">
                    <div className="flex items-center mb-4">
                        <FontAwesomeIcon icon={faExclamationTriangle} className="text-yellow-600 text-2xl mr-3" />
                        <div>
                            <h3 className="text-xl font-bold text-yellow-800">Low Stock Alerts</h3>
                            <p className="text-sm text-yellow-700">{data.lowStockAlerts} items need restocking</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {data.lowStockItems.slice(0, 8).map((item, idx) => (
                            <div key={idx} className="bg-white rounded-lg p-3 border border-yellow-300 shadow-sm">
                                <p className="font-semibold text-gray-800 text-sm truncate">{item.name}</p>
                                <p className="text-xs text-yellow-700 mt-1 font-mono">Stock: {item.current_stock}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
