import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    faPlus,
    faEdit,
    faSave,
    faTimes,
    faExclamationTriangle,
    faTrash,
    faFilePdf
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface InventoryItem {
    id: number;
    name: string;
    category: string;
    purchase_price: number;
    sell_price: number;
    current_stock: number;
    opening_stock?: number; // Added for opening stock
}

const CATEGORIES = [
    'SOFT DRINK',
    'BEER',
    'WINE',
    'SPIRITS',
    'COCKTAILS',
    'HOT DRINKS',
    'FOOD',
    'SNACKS',
    'OTHER'
];

const CashierInventory: React.FC = () => {
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [terminal, setTerminal] = useState<'REGULAR' | 'VIP' | 'KITCHEN'>('REGULAR');
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Edit form state
    const [editForm, setEditForm] = useState({ name: '', category: '', purchase_price: 0, sell_price: 0, stock: 0 });

    // Add form state
    const [addForm, setAddForm] = useState({ name: '', category: '', purchase_price: 0, sell_price: 0, stock: 0 });

    useEffect(() => {
        fetchInventory();
    }, [terminal]);

    const fetchInventory = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/inventory?terminal=${terminal}`);
            const data = await response.json();

            if (data.success) {
                setItems(data.items);
            }
        } catch (error) {
            console.error('Failed to fetch inventory:', error);
        } finally {
            setLoading(false);
        }
    };

    const downloadPdf = (doc: jsPDF, fileName: string) => {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua);

        if (isIOS) {
            const pdfBlob = doc.output('blob');
            const url = URL.createObjectURL(pdfBlob);
            window.open(url, '_blank');
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            return;
        }

        try {
            doc.save(fileName);
            return;
        } catch (e) {
            console.warn('doc.save failed, falling back to blob URL download:', e);
        }

        const pdfBlob = doc.output('blob');
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    const handleExportPDF = () => {
        const generatedAt = new Date().toLocaleString();
        const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

        doc.setFontSize(12);
        doc.text('Inventory Management', 40, 36);
        doc.setFontSize(9);
        doc.text(`Terminal: ${terminal}   Generated: ${generatedAt}`, 40, 52);
        doc.text(`Search: ${searchQuery ? searchQuery : '—'}`, 40, 66);

        const makeNum = (v: any) => (Number(v || 0)).toLocaleString();
        const makeMoney = (v: any) => `Tsh ${makeNum(v)}`;

        const cols = ['Item Name', 'Category', 'Buy Price', 'Sell Price', 'Stock'];
        const rows = filteredItems
            .slice()
            .sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.name || '').localeCompare(b.name || ''))
            .map((i) => [
                i.name,
                i.category,
                makeMoney(i.purchase_price),
                makeMoney(i.sell_price),
                makeNum(i.current_stock)
            ]);

        autoTable(doc, {
            startY: 84,
            head: [cols],
            body: rows,
            styles: { fontSize: 9, cellPadding: 4 },
            headStyles: { fillColor: [13, 148, 136], textColor: 255 },
            didParseCell: (data: any) => {
                if (data.section === 'body' && data.column.index >= 2) {
                    data.cell.styles.halign = 'right';
                }
                if (data.section === 'head' && data.column.index >= 2) {
                    data.cell.styles.halign = 'right';
                }
            }
        });

        const fileName = `Inventory_${terminal}_${new Date().toISOString().slice(0, 10)}.pdf`;
        downloadPdf(doc, fileName);
    };

    const handleEdit = (item: InventoryItem) => {
        setEditingId(item.id);
        setEditForm({
            name: item.name,
            category: item.category,
            purchase_price: item.purchase_price,
            sell_price: item.sell_price,
            stock: item.opening_stock || 0 // Use opening_stock for editing
        });
    };

    const handleSaveEdit = async (id: number) => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/inventory/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...editForm,
                    terminal,
                    stock: editForm.stock
                })
            });

            const data = await response.json();

            if (data.success) {
                setEditingId(null);
                fetchInventory();
            }
        } catch (error) {
            console.error('Failed to update item:', error);
        }
    };

    const handleAddItem = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/inventory/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...addForm, terminal })
            });

            const data = await response.json();

            if (data.success) {
                setShowAddModal(false);
                setAddForm({ name: '', category: '', purchase_price: 0, sell_price: 0, stock: 0 });
                fetchInventory();
            }
        } catch (error) {
            console.error('Failed to add item:', error);
        }
    };

    const handleStockAdjustment = async (id: number, adjustment: number, reason: string) => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/inventory/${id}/stock`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ terminal, adjustment, reason })
            });

            const data = await response.json();
            if (data.success) {
                fetchInventory();
            }
        } catch (error) {
            console.error('Failed to adjust stock:', error);
        }
    };

    const handleDeleteItem = async (id: number, itemName: string) => {
        // Confirmation dialog
        const confirmDelete = window.confirm(
            `Are you sure you want to delete "${itemName}"?\n\nThis action cannot be undone.`
        );

        if (!confirmDelete) {
            return;
        }

        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/inventory/${id}?terminal=${terminal}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (data.success) {
                // Refresh inventory list
                fetchInventory();
            } else {
                alert(`Error: ${data.error || 'Failed to delete item'}`);
            }
        } catch (error) {
            console.error('Failed to delete item:', error);
            alert('Failed to delete item. Please try again.');
        }
    };

    const lowStockItems = items.filter(item => (item.opening_stock || 0) < 10);

    // Filter items by search query
    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Inventory Management</h2>
                    <p className="text-gray-600 mt-1">Add, edit, and manage inventory items</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <button
                        onClick={handleExportPDF}
                        className="w-full sm:w-auto px-6 py-3 bg-red-50 text-red-600 rounded-xl font-semibold hover:bg-red-100 transition-all shadow-lg border border-red-100"
                    >
                        <FontAwesomeIcon icon={faFilePdf} className="mr-2" />
                        PDF Export
                    </button>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="w-full sm:w-auto px-6 py-3 bg-teal-600 text-white rounded-xl font-semibold hover:bg-teal-700 transition-all shadow-lg"
                    >
                        <FontAwesomeIcon icon={faPlus} className="mr-2" />
                        Add New Item
                    </button>
                </div>
            </div>

            {/* Low Stock Alerts */}
            {lowStockItems.length > 0 && (
                <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4">
                    <div className="flex items-center mb-2">
                        <FontAwesomeIcon icon={faExclamationTriangle} className="text-2xl text-orange-600 mr-3" />
                        <h3 className="text-lg font-bold text-orange-900">Low Stock Alert</h3>
                    </div>
                    <p className="text-sm text-orange-700">
                        {lowStockItems.length} items have low stock (below 10 units)
                    </p>
                </div>
            )}

            {/* Terminal Selector */}
            <div className="flex flex-wrap gap-3">
                {(['REGULAR', 'VIP', 'KITCHEN'] as const).map(t => (
                    <button
                        key={t}
                        onClick={() => setTerminal(t)}
                        className={`px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold transition-all ${terminal === t
                            ? 'bg-teal-600 text-white shadow-lg'
                            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                    >
                        {t === 'REGULAR' ? 'Regular Bar' : t === 'VIP' ? 'VIP Lounge' : 'Kitchen'}
                    </button>
                ))}
            </div>

            {/* Search Bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="🔍 Search items by name or category..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-5 py-3 pl-12 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100 text-lg"
                    />
                    <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 text-xl">🔍</span>
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 font-bold"
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* Inventory */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                {/* Mobile cards */}
                <div className="block md:hidden p-4 space-y-3">
                    {loading ? (
                        <div className="px-6 py-12 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div></div>
                    ) : filteredItems.length === 0 ? (
                        <div className="px-2 py-6 text-center text-gray-500">
                            {searchQuery ? '🔍 No items found matching your search' : 'No items found. Add your first item!'}
                        </div>
                    ) : (
                        filteredItems.map((item) => (
                            <div key={item.id} className={`border border-gray-200 rounded-2xl p-4 ${(item.opening_stock || 0) < 10 ? 'bg-orange-50' : ''}`}>
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="text-base font-bold text-gray-900">{item.name}</div>
                                        <div className="text-sm text-gray-600">{item.category}</div>
                                    </div>
                                    <div className={`text-sm font-bold ${(item.opening_stock || 0) < 10 ? 'text-orange-600' : 'text-gray-900'}`}>Stock: {item.opening_stock || 0}</div>
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="bg-gray-50 rounded-xl p-2">
                                        <div className="text-xs text-gray-500 font-semibold">Buy</div>
                                        <div className="font-mono font-bold">{(item.purchase_price || 0).toLocaleString()}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-xl p-2">
                                        <div className="text-xs text-gray-500 font-semibold">Sell</div>
                                        <div className="font-mono font-bold">{(item.sell_price || 0).toLocaleString()}</div>
                                    </div>
                                </div>

                                {editingId === item.id ? (
                                    <div className="mt-4 space-y-3">
                                        <div className="grid grid-cols-1 gap-3">
                                            <input
                                                type="text"
                                                value={editForm.name}
                                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                                className="w-full px-3 py-2 border-2 border-teal-300 rounded-xl"
                                                placeholder="Item name"
                                            />
                                            <select
                                                value={editForm.category}
                                                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                                className="w-full px-3 py-2 border-2 border-teal-300 rounded-xl"
                                            >
                                                {CATEGORIES.map(cat => (
                                                    <option key={cat} value={cat}>{cat}</option>
                                                ))}
                                            </select>
                                            <div className="grid grid-cols-2 gap-3">
                                                <input
                                                    type="number"
                                                    value={editForm.purchase_price}
                                                    onChange={(e) => setEditForm({ ...editForm, purchase_price: Number(e.target.value) })}
                                                    className="w-full px-3 py-2 border-2 border-teal-300 rounded-xl"
                                                    placeholder="Buy"
                                                />
                                                <input
                                                    type="number"
                                                    value={editForm.sell_price}
                                                    onChange={(e) => setEditForm({ ...editForm, sell_price: Number(e.target.value) })}
                                                    className="w-full px-3 py-2 border-2 border-teal-300 rounded-xl"
                                                    placeholder="Sell"
                                                />
                                            </div>
                                            <input
                                                type="number"
                                                value={editForm.stock}
                                                onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) })}
                                                className="w-full px-3 py-2 border-2 border-teal-300 rounded-xl"
                                                placeholder="Stock"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleSaveEdit(item.id)}
                                                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-xl font-semibold"
                                            >
                                                <FontAwesomeIcon icon={faSave} className="mr-2" />
                                                Save
                                            </button>
                                            <button
                                                onClick={() => setEditingId(null)}
                                                className="flex-1 px-4 py-2 bg-gray-400 text-white rounded-xl font-semibold"
                                            >
                                                <FontAwesomeIcon icon={faTimes} className="mr-2" />
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-4 grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => handleEdit(item)}
                                            className="px-4 py-2 bg-teal-600 text-white rounded-xl font-semibold"
                                        >
                                            <FontAwesomeIcon icon={faEdit} className="mr-2" />
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => handleDeleteItem(item.id, item.name)}
                                            className="px-4 py-2 bg-red-600 text-white rounded-xl font-semibold"
                                        >
                                            <FontAwesomeIcon icon={faTrash} className="mr-2" />
                                            Delete
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Item Name</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Category</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Buy Price</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Sell Price</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Profit</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase">Stock</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-12 text-center">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div>
                                    </td>
                                </tr>
                            ) : filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                                        {searchQuery ? '🔍 No items found matching your search' : 'No items found. Add your first item!'}
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((item) => (
                                    <tr key={item.id} className={`hover:bg-gray-50 ${(item.opening_stock || 0) < 10 ? 'bg-orange-50' : ''}`}>
                                        <td className="px-4 py-3">
                                            {editingId === item.id ? (
                                                <input
                                                    type="text"
                                                    value={editForm.name}
                                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                                    className="w-full px-2 py-1 border-2 border-teal-300 rounded"
                                                />
                                            ) : (
                                                <span className="font-semibold text-gray-800">{item.name}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {editingId === item.id ? (
                                                <select
                                                    value={editForm.category}
                                                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                                    className="w-full px-2 py-1 border-2 border-teal-300 rounded"
                                                >
                                                    {CATEGORIES.map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <span className="text-gray-600">{item.category}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {editingId === item.id ? (
                                                <input
                                                    type="number"
                                                    value={editForm.purchase_price}
                                                    onChange={(e) => setEditForm({ ...editForm, purchase_price: Number(e.target.value) })}
                                                    className="w-full px-2 py-1 border-2 border-teal-300 rounded text-right"
                                                    placeholder="Buy Price"
                                                />
                                            ) : (
                                                <span className="font-mono text-sm text-gray-600">{(item.purchase_price || 0).toLocaleString()}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {editingId === item.id ? (
                                                <input
                                                    type="number"
                                                    value={editForm.sell_price}
                                                    onChange={(e) => setEditForm({ ...editForm, sell_price: Number(e.target.value) })}
                                                    className="w-full px-2 py-1 border-2 border-teal-300 rounded text-right"
                                                    placeholder="Sell Price"
                                                />
                                            ) : (
                                                <span className="font-mono font-semibold text-gray-900">{(item.sell_price || 0).toLocaleString()}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <span className={`font-mono text-sm font-bold ${(item.sell_price - item.purchase_price) > 0 ? 'text-green-600' : 'text-gray-500'}`}>
                                                {((item.sell_price || 0) - (item.purchase_price || 0)).toLocaleString()}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {editingId === item.id ? (
                                                <input
                                                    type="number"
                                                    value={editForm.stock}
                                                    onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) })}
                                                    className="w-full px-2 py-1 border-2 border-teal-300 rounded text-right"
                                                />
                                            ) : (
                                                <span className={`font-mono font-bold ${(item.opening_stock || 0) < 10 ? 'text-orange-600' : 'text-gray-900'}`}>
                                                    {item.opening_stock || 0}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {editingId === item.id ? (
                                                <div className="flex gap-2 justify-center">
                                                    <button
                                                        onClick={() => handleSaveEdit(item.id)}
                                                        className="px-3 py-1 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700"
                                                    >
                                                        <FontAwesomeIcon icon={faSave} /> Save
                                                    </button>
                                                    <button
                                                        onClick={() => setEditingId(null)}
                                                        className="px-3 py-1 bg-gray-400 text-white rounded-lg text-sm font-semibold hover:bg-gray-500"
                                                    >
                                                        <FontAwesomeIcon icon={faTimes} /> Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleEdit(item)}
                                                        className="px-3 py-1 bg-teal-600 text-white rounded-lg text-sm font-semibold hover:bg-teal-700"
                                                    >
                                                        <FontAwesomeIcon icon={faEdit} /> Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteItem(item.id, item.name)}
                                                        className="px-3 py-1 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700"
                                                    >
                                                        <FontAwesomeIcon icon={faTrash} /> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Item Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-50">
                    <button
                        type="button"
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setShowAddModal(false)}
                        aria-label="Close modal"
                    />
                    <div className="absolute inset-x-0 bottom-0 sm:inset-0 sm:flex sm:items-center sm:justify-center">
                        <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                                <h3 className="text-xl sm:text-2xl font-bold text-gray-800">Add New Item</h3>
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="p-2 rounded-lg hover:bg-gray-100"
                                    aria-label="Close"
                                >
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto">
                                <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Item Name</label>
                                <input
                                    type="text"
                                    value={addForm.name}
                                    onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                    placeholder="e.g., Coca Cola"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
                                <select
                                    value={addForm.category}
                                    onChange={(e) => setAddForm({ ...addForm, category: e.target.value })}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                    required
                                >
                                    <option value="">Select category...</option>
                                    {CATEGORIES.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Purchase Price (Tsh)</label>
                                <input
                                    type="number"
                                    value={addForm.purchase_price}
                                    onChange={(e) => setAddForm({ ...addForm, purchase_price: Number(e.target.value) })}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                    placeholder="1500"
                                />
                                <p className="text-xs text-gray-500 mt-1">Buying price from supplier</p>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Selling Price (Tsh)</label>
                                <input
                                    type="number"
                                    value={addForm.sell_price}
                                    onChange={(e) => setAddForm({ ...addForm, sell_price: Number(e.target.value) })}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                    placeholder="2000"
                                />
                                <p className="text-xs text-gray-500 mt-1">Price charged to customers</p>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Initial Stock</label>
                                <input
                                    type="number"
                                    value={addForm.stock}
                                    onChange={(e) => setAddForm({ ...addForm, stock: Number(e.target.value) })}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                    placeholder="50"
                                />
                            </div>
                                </div>
                            </div>

                            <div className="p-6 border-t border-gray-100 bg-gray-50 flex gap-3">
                                <button
                                    onClick={handleAddItem}
                                    className="flex-1 px-6 py-3 bg-teal-600 text-white rounded-xl font-semibold hover:bg-teal-700"
                                >
                                    <FontAwesomeIcon icon={faPlus} className="mr-2" />
                                    Add Item
                                </button>
                                <button
                                    onClick={() => setShowAddModal(false)}
                                    className="flex-1 px-6 py-3 bg-gray-400 text-white rounded-xl font-semibold hover:bg-gray-500"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CashierInventory;
