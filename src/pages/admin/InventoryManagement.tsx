import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBoxes,
    faFilter,
    faDownload,
    faArrowUp,
    faArrowDown,
    faMinus,
    faSearch
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface InventoryItem {
    name: string;
    category: string;
    initial_stock: number;
    remaining_stock: number;
    sold_stock: number;
    purchase_price: number;
    sell_price: number;
    total_cost: number;
    total_revenue: number;
    profit: number;
    profit_percentage: number;
    trend: 'up' | 'down' | 'stable';
}

const InventoryManagement: React.FC = () => {
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [terminal, setTerminal] = useState<'REGULAR' | 'VIP' | 'KITCHEN'>('REGULAR');
    const [searchTerm, setSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState<'profit' | 'revenue' | 'sold_stock'>('profit');

    const fetchInventory = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/inventory/drinks-profit?terminal=${terminal}`);
            const result = await response.json();

            if (result.success) {
                setItems(result.data);
            }
        } catch (error) {
            console.error('Failed to fetch inventory:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInventory();
    }, [terminal]);

    const filteredItems = items
        .filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()))
        .sort((a, b) => {
            if (sortBy === 'profit') return b.profit - a.profit;
            if (sortBy === 'revenue') return b.total_revenue - a.total_revenue;
            return b.sold_stock - a.sold_stock;
        });

    const totals = items.reduce((acc, item) => ({
        revenue: acc.revenue + (item.total_revenue || 0),
        cost: acc.cost + (item.total_cost || 0),
        profit: acc.profit + (item.profit || 0),
        sold: acc.sold + (item.sold_stock || 0)
    }), { revenue: 0, cost: 0, profit: 0, sold: 0 });

    const exportToCSV = () => {
        const headers = ['Name', 'Category', 'Initial Stock', 'Remaining', 'Sold', 'Purchase Price', 'Sell Price', 'Total Cost', 'Total Revenue', 'Profit', 'Profit %'];
        const rows = filteredItems.map(item => [
            item.name,
            item.category,
            item.initial_stock,
            item.remaining_stock,
            item.sold_stock,
            item.purchase_price,
            item.sell_price,
            item.total_cost,
            item.total_revenue,
            item.profit,
            item.profit_percentage
        ]);

        const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inventory-${terminal.toLowerCase()}-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">Inventory Management</h2>
                    <p className="text-gray-600 mt-1">Track stock, sales, and profit margins</p>
                </div>
                <button
                    onClick={exportToCSV}
                    className="w-full sm:w-auto px-6 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-all shadow-lg flex items-center justify-center"
                >
                    <FontAwesomeIcon icon={faDownload} className="mr-2" />
                    Export CSV
                </button>
            </div>

            {/* Filters & Controls */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 lg:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Terminal Selector */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Terminal</label>
                        <select
                            value={terminal}
                            onChange={(e) => setTerminal(e.target.value as any)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="REGULAR">Regular Bar</option>
                            <option value="VIP">VIP Lounge</option>
                            <option value="KITCHEN">Kitchen</option>
                        </select>
                    </div>

                    {/* Search */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Search</label>
                        <div className="relative">
                            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search items..."
                                className="w-full pl-12 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                            />
                        </div>
                    </div>

                    {/* Sort By */}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Sort By</label>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as any)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="profit">Highest Profit</option>
                            <option value="revenue">Highest Revenue</option>
                            <option value="sold_stock">Most Sold</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                    <p className="text-sm text-blue-700 font-medium uppercase tracking-wider">Total Revenue</p>
                    <p className="text-xl lg:text-2xl font-bold text-blue-900 mt-1">Tsh {totals.revenue.toLocaleString()}</p>
                </div>
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                    <p className="text-sm text-red-700 font-medium uppercase tracking-wider">Total Cost</p>
                    <p className="text-xl lg:text-2xl font-bold text-red-900 mt-1">Tsh {totals.cost.toLocaleString()}</p>
                </div>
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                    <p className="text-sm text-green-700 font-medium uppercase tracking-wider">Total Profit</p>
                    <p className="text-xl lg:text-2xl font-bold text-green-900 mt-1">Tsh {totals.profit.toLocaleString()}</p>
                </div>
                <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                    <p className="text-sm text-purple-700 font-medium uppercase tracking-wider">Items Sold</p>
                    <p className="text-xl lg:text-2xl font-bold text-purple-900 mt-1">{totals.sold.toLocaleString()}</p>
                </div>
            </div>

            {/* Inventory Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Item</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Initial Stock</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Remaining</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Sold</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Buy Price</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Sell Price</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Total Cost</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Revenue</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Profit</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Profit %</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Trend</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr>
                                    <td colSpan={11} className="px-4 py-12 text-center">
                                        <div className="flex items-center justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                            <span className="ml-3 text-gray-600">Loading inventory...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="px-4 py-12 text-center text-gray-500">
                                        No items found
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-4 py-3">
                                            <div>
                                                <p className="font-semibold text-gray-800">{item.name}</p>
                                                <p className="text-xs text-gray-500">{item.category}</p>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-center font-mono text-sm">{item.initial_stock}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`font-mono text-sm font-semibold ${item.remaining_stock < 10 ? 'text-red-600' : 'text-gray-800'}`}>
                                                {item.remaining_stock}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center font-mono text-sm font-semibold text-blue-600">{item.sold_stock}</td>
                                        <td className="px-4 py-3 text-right font-mono text-sm text-gray-600">Tsh {(item.purchase_price || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right font-mono text-sm text-gray-800">Tsh {(item.sell_price || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right font-mono text-sm text-red-600">Tsh {(item.total_cost || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right font-mono text-sm text-blue-600">Tsh {(item.total_revenue || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right">
                                            <span className={`font-mono text-sm font-bold ${(item.profit || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                Tsh {(item.profit || 0).toLocaleString()}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <span className={`font-mono text-sm font-bold ${(item.profit_percentage || 0) >= 50 ? 'text-green-600' : (item.profit_percentage || 0) >= 30 ? 'text-yellow-600' : 'text-red-600'}`}>
                                                {(item.profit_percentage || 0).toFixed(1)}%
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <FontAwesomeIcon
                                                icon={item.trend === 'up' ? faArrowUp : item.trend === 'down' ? faArrowDown : faMinus}
                                                className={`${item.trend === 'up' ? 'text-green-500' : item.trend === 'down' ? 'text-red-500' : 'text-gray-400'}`}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <p className="text-sm text-gray-500 text-center">
                Showing {filteredItems.length} of {items.length} items
            </p>
        </div>
    );
};

export default InventoryManagement;
