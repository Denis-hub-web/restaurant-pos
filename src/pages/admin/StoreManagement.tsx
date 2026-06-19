import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faExchangeAlt, faSearch, faBoxOpen, faBottleWater, faUser, faFilePdf, faExclamationTriangle, faTimes, faCoins, faBoxes, faTruck, faClock, faArrowRight, faHistory, faBell, faEdit, faTrash, faRedo } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface StoreItem { id: number; name: string; category: string; purchase_price: number; current_stock: number; }
interface StoreStats { totalItems: number; totalBottles: number; stockValue: number; lowStockCount: number; lowStockItems: StoreItem[]; }
interface TransferHistory { timestamp: string; qty: number; target_terminal: string; sender_name: string; }
interface BarItem { id: number; name: string; category: string; }

const StoreManagement: React.FC = () => {
    const [items, setItems] = useState<StoreItem[]>([]);
    const [stats, setStats] = useState<StoreStats | null>(null);
    const [statsError, setStatsError] = useState<string | null>(null);
    const [barItems, setBarItems] = useState<{ REGULAR: BarItem[], VIP: BarItem[] }>({ REGULAR: [], VIP: [] });
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedItem, setSelectedItem] = useState<StoreItem | null>(null);
    const [itemHistory, setItemHistory] = useState<TransferHistory[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showTransferModal, setShowTransferModal] = useState(false);
    const [showStockUpModal, setShowStockUpModal] = useState(false);
    const [showLowStockModal, setShowLowStockModal] = useState(false);
    const [newItem, setNewItem] = useState({ name: '', category: 'BEER', purchase_price: 0, initial_stock: 0 });
    const [editItemForm, setEditItemForm] = useState({ name: '', category: 'BEER', purchase_price: 0 });
    const [editSaving, setEditSaving] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);
    const [transferForm, setTransferForm] = useState({ target_terminal: 'REGULAR' as 'REGULAR' | 'VIP', target_item_id: '', qty: 1 });
    const [stockUpQty, setStockUpQty] = useState(1);
    const [resettingPrices, setResettingPrices] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        setStatsError(null);

        try {
            const invRes = await fetch(API_ENDPOINTS.store + '/inventory');
            const inv = await invRes.json();
            if (inv.success) setItems(inv.items);
        } catch (e) {
            console.error('Failed to fetch inventory:', e);
        }

        try {
            const statsRes = await fetch(API_ENDPOINTS.store + '/stats');
            const st = await statsRes.json();
            if (st.success) {
                setStats(st.stats);
            } else {
                setStatsError(st.error || 'Failed to load store stats');
            }
        } catch (e) {
            console.error('Failed to fetch stats:', e);
            setStatsError('Cannot reach backend stats endpoint');
        }

        try {
            const [regRes, vipRes] = await Promise.all([
                fetch(API_ENDPOINTS.cashier + '/inventory?terminal=REGULAR'),
                fetch(API_ENDPOINTS.cashier + '/inventory?terminal=VIP')
            ]);
            const [reg, vip] = await Promise.all([regRes.json(), vipRes.json()]);
            setBarItems({ REGULAR: reg.items || [], VIP: vip.items || [] });
        } catch (e) {
            console.error('Failed to fetch bar items:', e);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async (id: number) => {
        setHistoryLoading(true);
        try { 
            const r = await fetch(API_ENDPOINTS.store + '/items/' + id + '/history'); 
            const d = await r.json(); 
            if (d.success) setItemHistory(d.transfers || []); 
        } catch (e) { console.error(e); } finally { setHistoryLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);
    useEffect(() => { if (selectedItem) fetchHistory(selectedItem.id); }, [selectedItem]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const r = await fetch(API_ENDPOINTS.store + '/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newItem) });
        const d = await r.json();
        if (d.success) { setShowAddModal(false); setNewItem({ name: '', category: 'BEER', purchase_price: 0, initial_stock: 0 }); fetchData(); } 
        else alert(d.error);
    };

    const openEditItem = (item: StoreItem) => {
        setSelectedItem(item);
        setEditError(null);
        setEditItemForm({
            name: item.name,
            category: item.category,
            purchase_price: item.purchase_price || 0
        });
        setShowEditModal(true);
    };

    const handleEditItem = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedItem) return;

        const name = String(editItemForm.name || '').trim();
        const category = String(editItemForm.category || '').trim();
        const purchase_price = Number(editItemForm.purchase_price || 0);

        if (!name) {
            setEditError('Name is required');
            return;
        }
        if (!category) {
            setEditError('Category is required');
            return;
        }
        if (!Number.isFinite(purchase_price) || purchase_price < 0) {
            setEditError('Purchase price must be a valid number');
            return;
        }

        setEditSaving(true);
        setEditError(null);
        try {
            const r = await fetch(API_ENDPOINTS.store + '/items/' + selectedItem.id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, category, purchase_price })
            });
            const d = await r.json();
            if (!d.success) {
                setEditError(d.error || 'Failed to update item');
                return;
            }
            setShowEditModal(false);
            await fetchData();
        } catch (err) {
            console.error('Failed to update store item:', err);
            setEditError('Cannot reach backend update endpoint');
        } finally {
            setEditSaving(false);
        }
    };

    const handleDeleteItem = async (item: StoreItem) => {
        const confirmDelete = window.confirm(
            `Are you sure you want to delete "${item.name}"?\n\nThis action cannot be undone.\n\nNote: Deleting is only allowed when stock is 0.`
        );
        if (!confirmDelete) return;

        try {
            const r = await fetch(API_ENDPOINTS.store + '/items/' + item.id, { method: 'DELETE' });
            const d = await r.json();
            if (!d.success) {
                alert(d.error || 'Failed to delete item');
                return;
            }
            if (selectedItem?.id === item.id) {
                setSelectedItem(null);
            }
            await fetchData();
        } catch (err) {
            console.error('Failed to delete store item:', err);
            alert('Failed to delete item. Please try again.');
        }
    };

    const handleStockUp = async (e: React.FormEvent) => {
        e.preventDefault(); 
        if (!selectedItem) return;
        const r = await fetch(API_ENDPOINTS.store + '/items/' + selectedItem.id + '/stock-up', { 
            method: 'POST', headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify({ qty: stockUpQty, sender_name: 'ADMIN' }) 
        });
        if ((await r.json()).success) { setShowStockUpModal(false); setStockUpQty(1); fetchData(); fetchHistory(selectedItem.id); }
    };

    const handleTransfer = async (e: React.FormEvent) => {
        e.preventDefault(); 
        if (!selectedItem) return;
        let tid = transferForm.target_item_id;
        if (!tid) { 
            const m = barItems[transferForm.target_terminal].find(b => b.name.toLowerCase() === selectedItem.name.toLowerCase()); 
            if (m) tid = m.id.toString(); 
        }
        if (!tid) { 
            alert('Item not found in ' + transferForm.target_terminal); 
            return; 
        }
        const r = await fetch(API_ENDPOINTS.store + '/transfer', { 
            method: 'POST', headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify({ store_item_id: selectedItem.id, target_terminal: transferForm.target_terminal, target_item_id: parseInt(tid), qty: transferForm.qty, sender_name: 'ADMIN' }) 
        });
        const d = await r.json();
        if (d.success) { setShowTransferModal(false); setTransferForm({ target_terminal: 'REGULAR', target_item_id: '', qty: 1 }); fetchData(); fetchHistory(selectedItem.id); } 
        else alert(d.error);
    };

    const handleResetDrinkPrices = async () => {
        if (!window.confirm('Set purchase price to 0 for all drinks (BEVERAGES, SOFT DRINKS, JUICES, WATER, ENERGY DRINKS, BEER, SPIRITS, WINE, COCKTAILS, DRINKS)?')) return;
        setResettingPrices(true);
        try {
            const r = await fetch(API_ENDPOINTS.cashier + '/reset-drink-prices', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
            const d = await r.json();
            if (d.success) {
                alert(`Updated ${d.updated} drink items to purchase_price = 0`);
                fetchData();
            } else {
                alert('Failed to reset drink prices: ' + (d.error || 'Unknown error'));
            }
        } catch (e) {
            console.error('Reset drink prices error:', e);
            alert('Network error while resetting drink prices.');
        } finally {
            setResettingPrices(false);
        }
    };

    const exportPDF = () => {
        const w = window.open('', '_blank'); 
        if (!w) return;
        const tv = items.reduce((s, i) => s + i.current_stock * i.purchase_price, 0);
        const tb = items.reduce((s, i) => s + i.current_stock, 0);
        const rows = items.map(i => '<tr><td>' + i.name + '</td><td>' + i.category + '</td><td>' + i.current_stock + '</td><td>Tsh ' + i.purchase_price.toLocaleString() + '</td></tr>').join('');
        w.document.write('<html><head><title>Store</title><style>body{font-family:Arial;padding:40px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:10px}th{background:#1e40af;color:white}</style></head><body><h1>Store Inventory</h1><p>Items: ' + items.length + ' | Bottles: ' + tb + ' | Value: Tsh ' + tv.toLocaleString() + '</p><table><tr><th>Name</th><th>Category</th><th>Stock</th><th>Price</th></tr>' + rows + '</table></body></html>');
        w.document.close();
        w.print();
    };

    const filtered = items.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const stockColor = (s: number) => s === 0 ? 'text-red-600 bg-red-50' : s < 24 ? 'text-orange-600 bg-orange-50' : 'text-green-600 bg-green-50';

    const computedStats: StoreStats = {
        totalItems: items.length,
        totalBottles: items.reduce((sum, i) => sum + (i.current_stock || 0), 0),
        stockValue: items.reduce((sum, i) => sum + (i.current_stock || 0) * (i.purchase_price || 0), 0),
        lowStockCount: items.filter(i => (i.current_stock || 0) < 24).length,
        lowStockItems: items.filter(i => (i.current_stock || 0) < 24).sort((a, b) => (a.current_stock || 0) - (b.current_stock || 0))
    };

    const displayStats = stats || computedStats;

    return (
        <div className="flex flex-col lg:flex-row h-full gap-6">
            <div className="flex-1 min-w-0 space-y-6">
                {statsError ? (
                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-3 text-sm font-semibold">
                        {statsError}
                    </div>
                ) : null}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl shadow-sm border p-5">
                        <div className="flex justify-between">
                            <div><p className="text-xs font-bold text-gray-400">TYPES</p><p className="text-3xl font-bold">{displayStats.totalItems || 0}</p></div>
                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center"><FontAwesomeIcon icon={faBoxes} className="text-blue-600" /></div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border p-5">
                        <div className="flex justify-between">
                            <div><p className="text-xs font-bold text-gray-400">BOTTLES</p><p className="text-3xl font-bold">{displayStats.totalBottles || 0}</p></div>
                            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center"><FontAwesomeIcon icon={faBottleWater} className="text-purple-600" /></div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl shadow-sm border p-5">
                        <div className="flex justify-between">
                            <div><p className="text-xs font-bold text-gray-400">VALUE</p><p className="text-2xl font-bold">Tsh {displayStats.stockValue.toLocaleString()}</p></div>
                            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center"><FontAwesomeIcon icon={faCoins} className="text-green-600" /></div>
                        </div>
                    </div>
                    <div onClick={() => displayStats.lowStockCount && setShowLowStockModal(true)} className={'bg-white rounded-2xl shadow-sm border p-5 cursor-pointer ' + (displayStats.lowStockCount ? 'border-red-200 bg-red-50' : '')}>
                        <div className="flex justify-between">
                            <div><p className="text-xs font-bold text-gray-400">LOW STOCK</p><p className={'text-3xl font-bold ' + (displayStats.lowStockCount ? 'text-red-600' : 'text-green-600')}>{displayStats.lowStockCount || 0}</p></div>
                            <div className={'w-12 h-12 rounded-xl flex items-center justify-center ' + (displayStats.lowStockCount ? 'bg-red-100' : 'bg-green-100')}><FontAwesomeIcon icon={displayStats.lowStockCount ? faExclamationTriangle : faBell} className={displayStats.lowStockCount ? 'text-red-600' : 'text-green-600'} /></div>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0"><FontAwesomeIcon icon={faSearch} className="text-gray-400" /><input type="text" placeholder="Search..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="flex-1 outline-none min-w-0" /></div>
                    <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                        <button onClick={handleResetDrinkPrices} disabled={resettingPrices} className="px-4 py-2 bg-orange-600 text-white rounded-xl font-semibold disabled:opacity-50">
                            <FontAwesomeIcon icon={faRedo} className={resettingPrices ? 'animate-spin' : ''} /> Reset Drink Prices
                        </button>
                        <button onClick={exportPDF} className="px-4 py-2 bg-red-50 text-red-600 rounded-xl font-semibold"><FontAwesomeIcon icon={faFilePdf} /></button>
                        <button onClick={() => setShowAddModal(true)} className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold"><FontAwesomeIcon icon={faPlus} /> New</button>
                    </div>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border overflow-hidden">
                    <div className="p-4 space-y-3 md:hidden">
                        {loading ? (
                            <div className="p-10 text-center text-gray-400">Loading...</div>
                        ) : filtered.length === 0 ? (
                            <div className="p-10 text-center text-gray-400">No items</div>
                        ) : (
                            filtered.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setSelectedItem(item)}
                                    className={`w-full text-left rounded-2xl border p-4 transition-colors ${selectedItem?.id === item.id ? 'border-blue-300 bg-blue-50' : 'border-gray-100 bg-white hover:bg-gray-50'}`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-sm font-extrabold text-gray-900 truncate">{item.name}</div>
                                            <div className="mt-1">
                                                <span className="px-2 py-1 bg-gray-100 rounded text-xs font-bold text-gray-700">{item.category}</span>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <div className="text-[11px] font-bold text-gray-500">Stock</div>
                                            <div className={`mt-1 inline-flex px-3 py-1 rounded-xl font-extrabold ${stockColor(item.current_stock)}`}>{item.current_stock}</div>
                                        </div>
                                    </div>

                                    <div className="mt-3 grid grid-cols-4 gap-2">
                                        <button onClick={(e) => { e.stopPropagation(); openEditItem(item); }} className="px-3 py-2 bg-gray-100 text-gray-700 rounded-xl font-bold" aria-label="Edit">
                                            <FontAwesomeIcon icon={faEdit} />
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteItem(item); }} className="px-3 py-2 bg-red-100 text-red-700 rounded-xl font-bold" aria-label="Delete">
                                            <FontAwesomeIcon icon={faTrash} />
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); setSelectedItem(item); setShowStockUpModal(true); }} className="px-3 py-2 bg-orange-100 text-orange-700 rounded-xl font-bold" aria-label="Stock Up">
                                            <FontAwesomeIcon icon={faPlus} />
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); setSelectedItem(item); setShowTransferModal(true); }} className="px-3 py-2 bg-blue-100 text-blue-700 rounded-xl font-bold" aria-label="Transfer">
                                            <FontAwesomeIcon icon={faExchangeAlt} />
                                        </button>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>

                    <div className="overflow-x-auto hidden md:block">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500">NAME</th>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500">CATEGORY</th>
                                    <th className="px-6 py-4 text-center text-xs font-bold text-gray-500">STOCK</th>
                                    <th className="px-6 py-4 text-center text-xs font-bold text-gray-500">ACTIONS</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {loading ? <tr><td colSpan={4} className="p-10 text-center text-gray-400">Loading...</td></tr> : filtered.map(item => (
                                    <tr key={item.id} onClick={() => setSelectedItem(item)} className={'hover:bg-blue-50 cursor-pointer ' + (selectedItem?.id === item.id ? 'bg-blue-50' : '')}>
                                        <td className="px-6 py-4 font-bold">{item.name}</td>
                                        <td className="px-6 py-4"><span className="px-2 py-1 bg-gray-100 rounded text-xs">{item.category}</span></td>
                                        <td className="px-6 py-4 text-center"><span className={'px-3 py-1 rounded-lg font-bold ' + stockColor(item.current_stock)}>{item.current_stock}</span></td>
                                        <td className="px-6 py-4 text-center">
                                            <button onClick={e => { e.stopPropagation(); openEditItem(item); }} className="p-2 bg-gray-100 text-gray-700 rounded-lg mr-1" aria-label="Edit">
                                                <FontAwesomeIcon icon={faEdit} />
                                            </button>
                                            <button onClick={e => { e.stopPropagation(); handleDeleteItem(item); }} className="p-2 bg-red-100 text-red-700 rounded-lg mr-1" aria-label="Delete">
                                                <FontAwesomeIcon icon={faTrash} />
                                            </button>
                                            <button onClick={e => { e.stopPropagation(); setSelectedItem(item); setShowStockUpModal(true); }} className="p-2 bg-orange-100 text-orange-700 rounded-lg mr-1"><FontAwesomeIcon icon={faPlus} /></button>
                                            <button onClick={e => { e.stopPropagation(); setSelectedItem(item); setShowTransferModal(true); }} className="p-2 bg-blue-100 text-blue-700 rounded-lg"><FontAwesomeIcon icon={faExchangeAlt} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            {selectedItem && (
                <div className="w-full lg:w-80 bg-white rounded-2xl shadow-lg border flex flex-col">
                    <div className="bg-blue-600 p-5 text-white">
                        <div className="flex justify-between">
                            <div><p className="text-blue-200 text-xs">SELECTED</p><h3 className="text-xl font-bold">{selectedItem.name}</h3></div>
                            <button onClick={() => setSelectedItem(null)} className="p-2 hover:bg-white/20 rounded-lg"><FontAwesomeIcon icon={faTimes} /></button>
                        </div>
                    </div>
                    <div className="p-4 border-b grid grid-cols-2 gap-3">
                        <div className="bg-gray-50 rounded-xl p-3 text-center"><p className="text-xs text-gray-400">STOCK</p><p className={'text-2xl font-bold ' + stockColor(selectedItem.current_stock).split(' ')[0]}>{selectedItem.current_stock}</p></div>
                        <div className="bg-gray-50 rounded-xl p-3 text-center"><p className="text-xs text-gray-400">VALUE</p><p className="text-lg font-bold">Tsh {(selectedItem.current_stock * selectedItem.purchase_price).toLocaleString()}</p></div>
                    </div>
                    <div className="p-4 border-b flex gap-2">
                        <button onClick={() => openEditItem(selectedItem)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold"><FontAwesomeIcon icon={faEdit} /> Edit</button>
                        <button onClick={() => setShowStockUpModal(true)} className="flex-1 py-3 bg-orange-100 text-orange-700 rounded-xl font-bold"><FontAwesomeIcon icon={faPlus} /> Stock Up</button>
                        <button onClick={() => setShowTransferModal(true)} className="flex-1 py-3 bg-blue-100 text-blue-700 rounded-xl font-bold"><FontAwesomeIcon icon={faTruck} /> Transfer</button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4">
                        <h4 className="text-sm font-bold text-gray-500 mb-3"><FontAwesomeIcon icon={faHistory} /> HISTORY</h4>
                        {historyLoading ? <p className="text-center text-gray-400">Loading...</p> : itemHistory.length === 0 ? (
                            <div className="text-center text-gray-400 py-8"><FontAwesomeIcon icon={faBoxOpen} className="text-2xl mb-2" /><p>No transfers</p></div>
                        ) : itemHistory.map((h, i) => (
                            <div key={i} className="bg-gray-50 rounded-xl p-3 mb-2 border">
                                <div className="flex justify-between">
                                    <span className={'px-2 py-1 rounded text-xs font-bold ' + (h.target_terminal === 'REGULAR' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700')}>{h.target_terminal}</span>
                                    <span className="text-blue-600 font-bold">-{h.qty}</span>
                                </div>
                                <div className="mt-2 flex justify-between text-xs text-gray-500">
                                    <span><FontAwesomeIcon icon={faUser} /> {h.sender_name}</span>
                                    <span><FontAwesomeIcon icon={faClock} /> {new Date(h.timestamp).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {showLowStockModal && displayStats.lowStockItems && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg">
                        <div className="bg-red-600 p-6 text-white flex justify-between">
                            <div className="flex items-center gap-3"><FontAwesomeIcon icon={faExclamationTriangle} className="text-3xl" /><div><h3 className="text-xl font-bold">Low Stock</h3><p className="text-red-200">{displayStats.lowStockCount} items</p></div></div>
                            <button onClick={() => setShowLowStockModal(false)} className="p-2"><FontAwesomeIcon icon={faTimes} /></button>
                        </div>
                        <div className="p-6 max-h-96 overflow-y-auto space-y-3">
                            {displayStats.lowStockItems.map(i => <div key={i.id} className="flex justify-between p-4 bg-red-50 rounded-xl"><div><p className="font-bold">{i.name}</p><p className="text-xs text-gray-500">{i.category}</p></div><p className="text-2xl font-bold text-red-600">{i.current_stock}</p></div>)}
                        </div>
                    </div>
                </div>
            )}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md">
                        <div className="bg-blue-600 p-6 text-white text-center"><FontAwesomeIcon icon={faBottleWater} className="text-4xl mb-3" /><h3 className="text-2xl font-bold">New Bottle</h3></div>
                        <form onSubmit={handleAdd} className="p-6 space-y-4">
                            <input type="text" required placeholder="Name" className="w-full px-4 py-3 bg-gray-50 border rounded-xl" value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} />
                            <div className="grid grid-cols-2 gap-4">
                                <select className="px-4 py-3 bg-gray-50 border rounded-xl" value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })}><option>BEER</option><option>SOFT_DRINK</option><option>SPIRITS</option><option>WINE</option></select>
                                <input type="number" placeholder="Price" className="px-4 py-3 bg-gray-50 border rounded-xl" value={newItem.purchase_price} onChange={e => setNewItem({ ...newItem, purchase_price: +e.target.value })} />
                            </div>
                            <input type="number" placeholder="Initial Stock" className="w-full px-4 py-3 bg-gray-50 border rounded-xl" value={newItem.initial_stock} onChange={e => setNewItem({ ...newItem, initial_stock: +e.target.value })} />
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold">Save</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showEditModal && selectedItem && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md">
                        <div className="bg-gray-800 p-6 text-white text-center"><FontAwesomeIcon icon={faEdit} className="text-4xl mb-3" /><h3 className="text-2xl font-bold">Edit Item</h3><p className="text-gray-200">{selectedItem.name}</p></div>
                        <form onSubmit={handleEditItem} className="p-6 space-y-4">
                            {editError ? (
                                <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-3 text-sm font-semibold">
                                    {editError}
                                </div>
                            ) : null}
                            <input type="text" required placeholder="Name" className="w-full px-4 py-3 bg-gray-50 border rounded-xl" value={editItemForm.name} onChange={e => setEditItemForm({ ...editItemForm, name: e.target.value })} />
                            <div className="grid grid-cols-2 gap-4">
                                <select className="px-4 py-3 bg-gray-50 border rounded-xl" value={editItemForm.category} onChange={e => setEditItemForm({ ...editItemForm, category: e.target.value })}><option>BEER</option><option>SOFT_DRINK</option><option>SPIRITS</option><option>WINE</option></select>
                                <input type="number" placeholder="Purchase Price" className="px-4 py-3 bg-gray-50 border rounded-xl" value={editItemForm.purchase_price} onChange={e => setEditItemForm({ ...editItemForm, purchase_price: +e.target.value })} />
                            </div>
                            <div className="flex gap-3">
                                <button type="button" disabled={editSaving} onClick={() => setShowEditModal(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold">Cancel</button>
                                <button type="submit" disabled={editSaving} className="flex-1 py-3 bg-gray-800 text-white rounded-xl font-bold">{editSaving ? 'Saving...' : 'Save'}</button>
                            </div>
                            <button
                                type="button"
                                disabled={editSaving}
                                onClick={() => handleDeleteItem(selectedItem)}
                                className="w-full py-3 bg-red-600 text-white rounded-xl font-bold"
                            >
                                <FontAwesomeIcon icon={faTrash} className="mr-2" /> Delete
                            </button>
                        </form>
                    </div>
                </div>
            )}
            {showStockUpModal && selectedItem && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md">
                        <div className="bg-orange-500 p-6 text-white text-center"><FontAwesomeIcon icon={faPlus} className="text-4xl mb-3" /><h3 className="text-2xl font-bold">Stock Up</h3><p>{selectedItem.name}</p></div>
                        <form onSubmit={handleStockUp} className="p-6 space-y-4">
                            <input type="number" min="1" className="w-full text-3xl text-center py-6 bg-gray-50 border rounded-2xl" value={stockUpQty} onChange={e => setStockUpQty(+e.target.value || 1)} />
                            <div className="bg-orange-50 rounded-xl p-4 flex justify-between">
                                <div className="text-center"><p className="text-xs text-gray-500">Current</p><p className="text-2xl font-bold">{selectedItem.current_stock}</p></div>
                                <FontAwesomeIcon icon={faArrowRight} className="text-orange-400 text-2xl self-center" />
                                <div className="text-center"><p className="text-xs text-gray-500">New</p><p className="text-2xl font-bold text-green-600">{selectedItem.current_stock + stockUpQty}</p></div>
                            </div>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setShowStockUpModal(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-orange-600 text-white rounded-xl font-bold">Confirm</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {showTransferModal && selectedItem && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md">
                        <div className="bg-blue-600 p-6 text-white text-center"><FontAwesomeIcon icon={faTruck} className="text-4xl mb-3" /><h3 className="text-2xl font-bold">Transfer</h3><p>{selectedItem.name}</p></div>
                        <form onSubmit={handleTransfer} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <button type="button" onClick={() => setTransferForm({ ...transferForm, target_terminal: 'REGULAR' })} className={'py-4 rounded-xl font-bold ' + (transferForm.target_terminal === 'REGULAR' ? 'bg-green-600 text-white' : 'bg-gray-100')}>Regular</button>
                                <button type="button" onClick={() => setTransferForm({ ...transferForm, target_terminal: 'VIP' })} className={'py-4 rounded-xl font-bold ' + (transferForm.target_terminal === 'VIP' ? 'bg-purple-600 text-white' : 'bg-gray-100')}>VIP</button>
                            </div>
                            {barItems[transferForm.target_terminal].find(b => b.name.toLowerCase() === selectedItem.name.toLowerCase()) 
                                ? <div className="bg-green-50 border-green-200 border p-4 rounded-xl text-green-800 font-bold">Matched</div> 
                                : <div className="bg-yellow-50 border-yellow-200 border p-4 rounded-xl text-yellow-800 font-bold">Not found in bar</div>}
                            <input type="number" min="1" max={selectedItem.current_stock} className="w-full text-3xl text-center py-6 bg-gray-50 border rounded-2xl" value={transferForm.qty} onChange={e => setTransferForm({ ...transferForm, qty: +e.target.value || 1 })} />
                            <p className="text-center text-gray-400 text-sm">Available: {selectedItem.current_stock}</p>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setShowTransferModal(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold">Transfer</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StoreManagement;
