import React, { useState, useEffect } from 'react';
import { API_ENDPOINTS } from '../../config/api';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faMoneyBillWave,
    faClipboardCheck,
    faExclamationCircle,
    faChartLine
} from '@fortawesome/free-solid-svg-icons';

const CashierDashboard: React.FC = () => {
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const [footballEnabled, setFootballEnabled] = useState(false);
    const [footballOverrides, setFootballOverrides] = useState<any[]>([]);
    const [footballLoading, setFootballLoading] = useState(true);
    const [footballError, setFootballError] = useState<string | null>(null);
    const [overrideForm, setOverrideForm] = useState({ item_name: '', terminal_role: 'REGULAR', override_price: '' });

    useEffect(() => {
        fetchStats();
        fetchFootballMode();
        const interval = setInterval(fetchStats, 30000); // Refresh every 30s
        const fmInterval = setInterval(fetchFootballMode, 30000);
        return () => {
            clearInterval(interval);
            clearInterval(fmInterval);
        };
    }, []);

    const fetchStats = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/stats/today`);
            const data = await response.json();

            if (data.success) {
                setStats(data.stats);
            }
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchFootballMode = async () => {
        try {
            setFootballLoading(true);
            setFootballError(null);
            const response = await fetch(`${API_ENDPOINTS.cashier}/football-mode`);
            const data = await response.json();
            if (data.success) {
                setFootballEnabled(!!data.enabled);
                setFootballOverrides(Array.isArray(data.overrides) ? data.overrides : []);
            } else {
                setFootballError(data.error || 'Failed to fetch Football Mode');
            }
        } catch (error: any) {
            setFootballError(error?.message || 'Failed to fetch Football Mode');
        } finally {
            setFootballLoading(false);
        }
    };

    const toggleFootballMode = async (nextEnabled: boolean) => {
        try {
            setFootballLoading(true);
            setFootballError(null);
            const response = await fetch(`${API_ENDPOINTS.cashier}/football-mode/toggle`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled: nextEnabled ? 1 : 0, user_name: localStorage.getItem('cashier_name') || 'Cashier' })
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to toggle Football Mode');
            }
            setFootballEnabled(!!data.enabled);
        } catch (error: any) {
            setFootballError(error?.message || 'Failed to toggle Football Mode');
        } finally {
            setFootballLoading(false);
        }
    };

    const saveOverride = async () => {
        const itemName = String(overrideForm.item_name || '').trim();
        const role = String(overrideForm.terminal_role || '').toUpperCase();
        const price = Number(overrideForm.override_price);
        if (!itemName) {
            alert('Item name is required');
            return;
        }
        if (role !== 'REGULAR' && role !== 'VIP' && role !== 'KITCHEN') {
            alert('Terminal role must be REGULAR, VIP, or KITCHEN');
            return;
        }
        if (!Number.isFinite(price) || price <= 0) {
            alert('Override price must be a positive number');
            return;
        }

        try {
            setFootballLoading(true);
            setFootballError(null);
            const response = await fetch(`${API_ENDPOINTS.cashier}/football-mode/overrides`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ item_name: itemName, terminal_role: role, override_price: price })
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to save override');
            }

            setOverrideForm({ item_name: '', terminal_role: role, override_price: '' });
            await fetchFootballMode();
        } catch (error: any) {
            setFootballError(error?.message || 'Failed to save override');
        } finally {
            setFootballLoading(false);
        }
    };

    const deleteOverride = async (id: number) => {
        if (!window.confirm('Remove this Football Mode override?')) return;
        try {
            setFootballLoading(true);
            setFootballError(null);
            const response = await fetch(`${API_ENDPOINTS.cashier}/football-mode/overrides/${id}`, { method: 'DELETE' });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to delete override');
            }
            await fetchFootballMode();
        } catch (error: any) {
            setFootballError(error?.message || 'Failed to delete override');
        } finally {
            setFootballLoading(false);
        }
    };

    const cashierName = localStorage.getItem('cashier_name') || 'Cashier';

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-teal-600"></div>
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="text-center">
                    <p className="text-gray-600">No data available</p>
                </div>
            </div>
        );
    }

    const collectionRate = stats.total_bills > 0
        ? ((stats.collected_bills / stats.total_bills) * 100).toFixed(1)
        : '0';

    return (
        <div className="space-y-6">
            {/* Welcome */}
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Welcome, {cashierName}!</h2>
                <p className="text-gray-600 mt-1">Here's your cashier dashboard overview</p>
            </div>

            {/* Main Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-gradient-to-br from-teal-500 to-cyan-600 rounded-2xl shadow-lg p-6 text-white">
                    <div className="flex items-center justify-between mb-3">
                        <FontAwesomeIcon icon={faMoneyBillWave} className="text-4xl opacity-80" />
                        <span className="text-sm font-semibold bg-white bg-opacity-20 px-3 py-1 rounded-full">Today</span>
                    </div>
                    <p className="text-sm opacity-90 mb-1">Total Revenue</p>
                    <p className="text-3xl font-bold">Tsh {(stats.total_revenue || 0).toLocaleString()}</p>
                </div>

                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl shadow-lg p-6 text-white">
                    <div className="flex items-center justify-between mb-3">
                        <FontAwesomeIcon icon={faClipboardCheck} className="text-4xl opacity-80" />
                    </div>
                    <p className="text-sm opacity-90 mb-1">Total Bills</p>
                    <p className="text-3xl font-bold">{stats.total_bills || 0}</p>
                </div>

                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl shadow-lg p-6 text-white">
                    <div className="flex items-center justify-between mb-3">
                        <FontAwesomeIcon icon={faChartLine} className="text-4xl opacity-80" />
                    </div>
                    <p className="text-sm opacity-90 mb-1">Collected Bills</p>
                    <p className="text-3xl font-bold">{stats.collected_bills || 0}</p>
                    <p className="text-sm mt-2">Tsh {(stats.collected_revenue || 0).toLocaleString()}</p>
                </div>

                <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl shadow-lg p-6 text-white">
                    <div className="flex items-center justify-between mb-3">
                        <FontAwesomeIcon icon={faExclamationCircle} className="text-4xl opacity-80" />
                    </div>
                    <p className="text-sm opacity-90 mb-1">Pending Collection</p>
                    <p className="text-3xl font-bold">{stats.pending_bills || 0} bills</p>
                </div>
            </div>

            {/* Collection Progress */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Collection Progress</h3>

                <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-gray-700">Bills Collected</span>
                        <span className="text-lg font-bold text-teal-600">{collectionRate}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-4">
                        <div
                            className="bg-gradient-to-r from-teal-500 to-cyan-500 h-4 rounded-full transition-all"
                            style={{ width: `${collectionRate}%` }}
                        ></div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-6">
                    <div className="text-center p-4 bg-green-50 rounded-xl">
                        <p className="text-sm text-green-700 font-semibold">Collected</p>
                        <p className="text-2xl font-bold text-green-900">{stats.collected_bills || 0}</p>
                    </div>
                    <div className="text-center p-4 bg-orange-50 rounded-xl">
                        <p className="text-sm text-orange-700 font-semibold">Pending</p>
                        <p className="text-2xl font-bold text-orange-900">{stats.pending_bills || 0}</p>
                    </div>
                    <div className="text-center p-4 bg-blue-50 rounded-xl">
                        <p className="text-sm text-blue-700 font-semibold">Total</p>
                        <p className="text-2xl font-bold text-blue-900">{stats.total_bills || 0}</p>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">Football Mode</h3>
                        <p className="text-sm text-gray-600">Override prices for selected items when Football Mode is ON</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${footballEnabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                            {footballEnabled ? 'ON' : 'OFF'}
                        </span>
                        <button
                            onClick={() => toggleFootballMode(!footballEnabled)}
                            disabled={footballLoading}
                            className={`px-4 py-2 rounded-xl font-semibold transition-all ${footballEnabled ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-teal-600 hover:bg-teal-700 text-white'} ${footballLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                            {footballEnabled ? 'Turn OFF' : 'Turn ON'}
                        </button>
                    </div>
                </div>

                {footballError && (
                    <div className="mb-4 p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">
                        {footballError}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-1 border border-gray-200 rounded-xl p-4">
                        <h4 className="font-bold text-gray-800 mb-3">Add / Update Override</h4>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Item Name</label>
                        <input
                            value={overrideForm.item_name}
                            onChange={(e) => setOverrideForm((p) => ({ ...p, item_name: e.target.value }))}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3"
                            placeholder="e.g. Kilimanjaro"
                        />

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Terminal</label>
                        <select
                            value={overrideForm.terminal_role}
                            onChange={(e) => setOverrideForm((p) => ({ ...p, terminal_role: e.target.value }))}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3"
                        >
                            <option value="REGULAR">REGULAR</option>
                            <option value="VIP">VIP</option>
                            <option value="KITCHEN">KITCHEN</option>
                        </select>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Football Price</label>
                        <input
                            value={overrideForm.override_price}
                            onChange={(e) => setOverrideForm((p) => ({ ...p, override_price: e.target.value }))}
                            type="number"
                            min="0"
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3"
                            placeholder="e.g. 8000"
                        />

                        <button
                            onClick={saveOverride}
                            disabled={footballLoading}
                            className={`w-full px-4 py-2 rounded-xl font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-all ${footballLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                            Save Override
                        </button>
                    </div>

                    <div className="lg:col-span-2 border border-gray-200 rounded-xl p-4 overflow-x-auto">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="font-bold text-gray-800">Current Overrides</h4>
                            <button
                                onClick={fetchFootballMode}
                                disabled={footballLoading}
                                className={`px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-sm font-semibold ${footballLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                                Refresh
                            </button>
                        </div>

                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-600">
                                    <th className="py-2 pr-3">Terminal</th>
                                    <th className="py-2 pr-3">Item</th>
                                    <th className="py-2 pr-3 text-right">Football Price</th>
                                    <th className="py-2 pr-3"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {footballOverrides.length === 0 ? (
                                    <tr>
                                        <td className="py-3 text-gray-600" colSpan={4}>
                                            No overrides yet
                                        </td>
                                    </tr>
                                ) : (
                                    footballOverrides.map((o: any) => (
                                        <tr key={o.id} className="border-t border-gray-100">
                                            <td className="py-2 pr-3 font-semibold text-gray-800">{o.terminal_role}</td>
                                            <td className="py-2 pr-3 text-gray-800">{o.item_name}</td>
                                            <td className="py-2 pr-3 text-right font-semibold text-gray-900">Tsh {(Number(o.override_price || 0)).toLocaleString()}</td>
                                            <td className="py-2 pr-3 text-right">
                                                <button
                                                    onClick={() => deleteOverride(Number(o.id))}
                                                    disabled={footballLoading}
                                                    className={`px-3 py-1 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-semibold ${footballLoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                                                >
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Quick Actions</h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                        onClick={() => window.location.href = '/cashier/daily-sheet'}
                        className="p-6 border-2 border-teal-200 rounded-xl hover:bg-teal-50 transition-all text-left"
                    >
                        <FontAwesomeIcon icon={faClipboardCheck} className="text-3xl text-teal-600 mb-3" />
                        <h4 className="font-bold text-gray-800">Daily Sheet</h4>
                        <p className="text-sm text-gray-600 mt-1">View & mark collections</p>
                    </button>

                    <button
                        onClick={() => window.location.href = '/cashier/inventory'}
                        className="p-6 border-2 border-green-200 rounded-xl hover:bg-green-50 transition-all text-left"
                    >
                        <FontAwesomeIcon icon={faChartLine} className="text-3xl text-green-600 mb-3" />
                        <h4 className="font-bold text-gray-800">Inventory</h4>
                        <p className="text-sm text-gray-600 mt-1">Manage items & stock</p>
                    </button>

                    <button
                        onClick={() => window.location.href = '/cashier/collections'}
                        className="p-6 border-2 border-blue-200 rounded-xl hover:bg-blue-50 transition-all text-left"
                    >
                        <FontAwesomeIcon icon={faMoneyBillWave} className="text-3xl text-blue-600 mb-3" />
                        <h4 className="font-bold text-gray-800">Collections</h4>
                        <p className="text-sm text-gray-600 mt-1">View reports</p>
                    </button>
                </div>
            </div>

            {/* Instructions */}
            <div className="bg-teal-50 border-2 border-teal-200 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-teal-900 mb-3">💡 Cashier Tips</h3>
                <ul className="space-y-2 text-sm text-teal-800">
                    <li>• Use Daily Sheet to mark bills as collected after receiving payment</li>
                    <li>• Monitor inventory levels and update stock when restocking</li>
                    <li>• Collection progress updates automatically every 30 seconds</li>
                    <li>• Check pending collections regularly for accurate reconciliation</li>
                </ul>
            </div>
        </div>
    );
};

export default CashierDashboard;
