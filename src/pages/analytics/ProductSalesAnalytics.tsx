import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartLine,
  faChartBar,
  faChartPie,
  faBox,
  faCoins,
  faFilter,
  faClock,
  faTrophy
} from '@fortawesome/free-solid-svg-icons';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { API_ENDPOINTS } from '../../config/api';
import { getBusinessDayRange } from '../../utils/businessDay';

type GroupBy = 'hour' | 'day' | 'week' | 'month';

interface AnalyticsData {
  summary: {
    total_revenue: number;
    total_units: number;
    total_transactions: number;
    top_product: string;
    top_product_units: number;
    avg_ticket: number;
    unique_products: number;
  };
  timeline: Array<{ period: string; revenue: number; units: number; orders: number }>;
  topProducts: Array<{
    item_id: number;
    item_name: string;
    category: string;
    units: number;
    revenue: number;
    share_pct: number;
  }>;
  byCategory: Array<{ category: string; revenue: number; units: number; share_pct: number }>;
  byTerminal: Array<{ terminal_role: string; revenue: number; units: number; share_pct: number }>;
  hourlyHeatmap: Array<{ hour: number; label: string; revenue: number; units: number }>;
  products: Array<{ item_id: number; item_name: string; category: string }>;
}

interface ProductSalesAnalyticsProps {
  apiBase?: string;
  title?: string;
  subtitle?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  Beer: '#3b82f6',
  Spirit: '#8b5cf6',
  Food: '#10b981',
  'Soft Drink': '#f59e0b',
  Other: '#6b7280'
};

const TERMINAL_COLORS: Record<string, string> = {
  REGULAR: '#3b82f6',
  VIP: '#8b5cf6',
  KITCHEN: '#10b981'
};

const money = (n: number) => `Tsh ${Math.round(n || 0).toLocaleString()}`;

const ProductSalesAnalytics: React.FC<ProductSalesAnalyticsProps> = ({
  apiBase = API_ENDPOINTS.cashier,
  title = 'Product Sales Analytics',
  subtitle = 'Track what sells, when it sells, and where'
}) => {
  const businessDay = getBusinessDayRange();
  const today = businessDay.start.slice(0, 10);

  const [startDate, setStartDate] = useState(() => {
    const d = new Date(businessDay.startDate);
    d.setDate(d.getDate() - 29);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(today);
  const [groupBy, setGroupBy] = useState<GroupBy>('day');
  const [terminal, setTerminal] = useState('ALL');
  const [productId, setProductId] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [chartView, setChartView] = useState<'revenue' | 'units'>('revenue');

  const setQuickDate = (preset: 'today' | 'week' | 'month' | 'quarter') => {
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
      setGroupBy('hour');
    } else if (preset === 'week') {
      const d = new Date(businessDay.startDate);
      d.setDate(d.getDate() - 6);
      setStartDate(d.toISOString().split('T')[0]);
      setEndDate(today);
      setGroupBy('day');
    } else if (preset === 'month') {
      const d = new Date(businessDay.startDate);
      d.setDate(d.getDate() - 29);
      setStartDate(d.toISOString().split('T')[0]);
      setEndDate(today);
      setGroupBy('day');
    } else {
      const d = new Date(businessDay.startDate);
      d.setDate(d.getDate() - 89);
      setStartDate(d.toISOString().split('T')[0]);
      setEndDate(today);
      setGroupBy('week');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
        groupBy,
        terminal
      });
      if (productId) params.set('productId', productId);

      const response = await fetch(`${apiBase}/analytics/product-sales?${params}`);
      const json = await response.json();
      if (json.success) {
        setData(json.data);
      }
    } catch (error) {
      console.error('Failed to fetch product analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [startDate, endDate, groupBy, terminal, productId, apiBase]);

  const showHourlyHeatmap = useMemo(() => {
    if (!data) return false;
    const days =
      (new Date(`${endDate}T00:00:00`).getTime() - new Date(`${startDate}T00:00:00`).getTime()) /
        (1000 * 60 * 60 * 24) +
      1;
    return days <= 14;
  }, [startDate, endDate, data]);

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">{title}</h2>
        <p className="text-gray-600 mt-1">{subtitle}</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <FontAwesomeIcon icon={faFilter} className="text-teal-600" />
          <h3 className="text-lg font-bold text-gray-800">Filters & Time Range</h3>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {(
            [
              ['today', 'Today (Hourly)'],
              ['week', 'This Week'],
              ['month', 'This Month'],
              ['quarter', '3 Months']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setQuickDate(key)}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Group By</label>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupBy)}
              className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
            >
              <option value="hour">Hourly</option>
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Terminal</label>
            <select
              value={terminal}
              onChange={(e) => setTerminal(e.target.value)}
              className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
            >
              <option value="ALL">All Terminals</option>
              <option value="REGULAR">Regular Bar</option>
              <option value="VIP">VIP Lounge</option>
              <option value="KITCHEN">Kitchen</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Product</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
            >
              <option value="">All Products</option>
              {(data?.products || []).map((p) => (
                <option key={p.item_id} value={String(p.item_id)}>
                  {p.item_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-14 w-14 border-b-4 border-teal-600" />
        </div>
      ) : !data ? (
        <div className="text-center text-gray-500 py-16">No analytics data available</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-teal-500 to-cyan-600 rounded-2xl p-5 text-white shadow-lg">
              <div className="flex items-center gap-2 text-teal-100 text-sm font-semibold mb-1">
                <FontAwesomeIcon icon={faCoins} /> Total Revenue
              </div>
              <div className="text-2xl font-bold">{money(data.summary.total_revenue)}</div>
            </div>
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl p-5 text-white shadow-lg">
              <div className="flex items-center gap-2 text-blue-100 text-sm font-semibold mb-1">
                <FontAwesomeIcon icon={faBox} /> Units Sold
              </div>
              <div className="text-2xl font-bold">{data.summary.total_units.toLocaleString()}</div>
              <div className="text-xs text-blue-100 mt-1">{data.summary.total_transactions} line items</div>
            </div>
            <div className="bg-gradient-to-br from-purple-500 to-fuchsia-600 rounded-2xl p-5 text-white shadow-lg">
              <div className="flex items-center gap-2 text-purple-100 text-sm font-semibold mb-1">
                <FontAwesomeIcon icon={faTrophy} /> Top Product
              </div>
              <div className="text-lg font-bold truncate">{data.summary.top_product}</div>
              <div className="text-xs text-purple-100 mt-1">{data.summary.top_product_units} units sold</div>
            </div>
            <div className="bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-5 text-white shadow-lg">
              <div className="flex items-center gap-2 text-orange-100 text-sm font-semibold mb-1">
                <FontAwesomeIcon icon={faChartLine} /> Avg / Line
              </div>
              <div className="text-2xl font-bold">{money(data.summary.avg_ticket)}</div>
              <div className="text-xs text-orange-100 mt-1">{data.summary.unique_products} unique products</div>
            </div>
          </div>

          {/* Timeline chart */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <FontAwesomeIcon icon={faChartLine} className="text-2xl text-teal-600" />
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Sales Over Time</h3>
                  <p className="text-sm text-gray-500">
                    Grouped by {groupBy} · {startDate} → {endDate}
                  </p>
                </div>
              </div>
              <div className="flex rounded-xl overflow-hidden border border-gray-200">
                <button
                  onClick={() => setChartView('revenue')}
                  className={`px-4 py-2 text-sm font-semibold ${chartView === 'revenue' ? 'bg-teal-600 text-white' : 'bg-white text-gray-600'}`}
                >
                  Revenue
                </button>
                <button
                  onClick={() => setChartView('units')}
                  className={`px-4 py-2 text-sm font-semibold ${chartView === 'units' ? 'bg-teal-600 text-white' : 'bg-white text-gray-600'}`}
                >
                  Units
                </button>
              </div>
            </div>

            <ResponsiveContainer width="100%" height={340}>
              {chartView === 'revenue' ? (
                <AreaChart data={data.timeline}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v) => [money(Number(v || 0)), 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#0d9488" fill="url(#revGrad)" strokeWidth={2} />
                </AreaChart>
              ) : (
                <BarChart data={data.timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="units" fill="#6366f1" radius={[6, 6, 0, 0]} name="Units" />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top products bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <FontAwesomeIcon icon={faChartBar} className="text-2xl text-indigo-600" />
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Top Products</h3>
                  <p className="text-sm text-gray-500">By revenue in selected period</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={Math.max(280, data.topProducts.length * 36)}>
                <BarChart data={data.topProducts.slice(0, 10)} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="item_name" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => money(Number(v || 0))} />
                  <Bar dataKey="revenue" fill="#6366f1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Category pie */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <FontAwesomeIcon icon={faChartPie} className="text-2xl text-green-600" />
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Sales by Category</h3>
                  <p className="text-sm text-gray-500">Beer, spirits, food & more</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={data.byCategory}
                    dataKey="revenue"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={(e: any) => `${e.category || e.name} ${Number(e.share_pct || e.percent || 0).toFixed(0)}%`}
                  >
                    {data.byCategory.map((entry) => (
                      <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] || '#6b7280'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => money(Number(v || 0))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hourly heatmap */}
          {showHourlyHeatmap && (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <FontAwesomeIcon icon={faClock} className="text-2xl text-orange-500" />
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Sales by Hour of Day</h3>
                  <p className="text-sm text-gray-500">Peak hours across the selected range</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={data.hourlyHeatmap}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
                  <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v, name) => [name === 'revenue' ? money(Number(v || 0)) : Number(v || 0), name === 'revenue' ? 'Revenue' : 'Units']} />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2} dot={false} name="Revenue" />
                  <Line type="monotone" dataKey="units" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Units" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Terminal breakdown + product table */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">By Terminal</h3>
              <div className="space-y-3">
                {data.byTerminal.map((t) => (
                  <div key={t.terminal_role} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: TERMINAL_COLORS[t.terminal_role] || '#6b7280' }}
                      />
                      <span className="font-semibold text-gray-800">{t.terminal_role}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-900">{money(t.revenue)}</div>
                      <div className="text-xs text-gray-500">{t.units} units · {t.share_pct.toFixed(1)}%</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100">
                <h3 className="text-lg font-bold text-gray-800">Product Breakdown</h3>
                <p className="text-sm text-gray-500">Full list for the selected filters</p>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-4 py-3 text-left font-bold text-gray-600">Product</th>
                      <th className="px-4 py-3 text-left font-bold text-gray-600">Category</th>
                      <th className="px-4 py-3 text-right font-bold text-gray-600">Units</th>
                      <th className="px-4 py-3 text-right font-bold text-gray-600">Revenue</th>
                      <th className="px-4 py-3 text-right font-bold text-gray-600">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.topProducts.map((p) => (
                      <tr key={p.item_id} className="hover:bg-teal-50/50">
                        <td className="px-4 py-3 font-medium text-gray-900">{p.item_name}</td>
                        <td className="px-4 py-3">
                          <span
                            className="px-2 py-0.5 rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: CATEGORY_COLORS[p.category] || '#6b7280' }}
                          >
                            {p.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{p.units}</td>
                        <td className="px-4 py-3 text-right font-semibold">{money(p.revenue)}</td>
                        <td className="px-4 py-3 text-right text-teal-700 font-bold">{p.share_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ProductSalesAnalytics;
