// VIP Terminal Page
// Triple Nine Vibe Lounge POS System

import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUtensils, faPlus, faSearch, faFire,
    faHamburger, faPizzaSlice, faFish, faIceCream, faCoffee,
    faBreadSlice, faDrumstickBite, faAppleAlt, faCookie,
    faEgg, faCarrot, faBowlRice, faGlassWater, faHotdog,
    faTrash, faMinus, faCheckCircle, faClipboardList, faTimes, faSignOutAlt, faTimesCircle
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import { getBusinessDayRange } from '../../utils/businessDay';

interface MenuItem {
    sell_price: number;

    id: number;
    name: string;
    category: string;

    current_stock?: number;


    is_available: number; // 0 or 1 from SQLite
}

interface Table {
    id: number;
    table_number: number;
    waiter_id: number;
    status: 'available' | 'occupied' | 'billed';
    openedAt: string | null;
}

interface OrderItem {
    id: number;
    itemId: number;
    itemName: string;
    qty: number;
    price: number;
    totalLine: number;
    status: 'order' | 'kitchen_print' | 'bill_print';
    terminalRole: string;
    waiterName: string;
}

interface DailySheetEntry {
    id: number;
    waiter_id: number;
    waiter_name: string;
    table_id: number;
    item_id: number;
    item_name: string;
    qty: number;
    price: number;
    total_line: number;
    terminal_role: string;
    action_type: string;
    timestamp: string;
}

const VIPTerminal: React.FC = () => {
    const [items, setItems] = useState<MenuItem[]>([]);
    const [kitchenItemIds, setKitchenItemIds] = useState<number[]>([]);
    const [tables, setTables] = useState<Table[]>([]);
    const [selectedTable, setSelectedTable] = useState<number | null>(null);
    const [tableOrders, setTableOrders] = useState<OrderItem[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [showDailySheet, setShowDailySheet] = useState(false);
    const [dailySheetEntries, setDailySheetEntries] = useState<DailySheetEntry[]>([]);
    const [dailySheetFilter, setDailySheetFilter] = useState({ tableId: '', actionType: '', limit: '50' });
    const [showBillModal, setShowBillModal] = useState(false);
    const [showKitchenPreview, setShowKitchenPreview] = useState(false);
    const [lastActionTime, setLastActionTime] = useState<Date | null>(null);

    const waiterData = JSON.parse(localStorage.getItem('waiter') || '{}');
    const currentWaiter = {
        id: waiterData.id || 2,
        name: waiterData.name || 'Kitchen Staff',
        is_ghost: waiterData.is_ghost || 0
    };
    const terminalRole = 'VIP';
    const navigate = useNavigate();

    const kitchenItemIdSet = useMemo(() => new Set(kitchenItemIds), [kitchenItemIds]);

    const forceLogout = () => {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('waiter');
        navigate('/');
        window.location.reload();
    };

    const logout = () => {
        if (window.confirm('Are you sure you want to logout?')) {
            forceLogout();
        }
    };

    useEffect(() => {
        fetchItems();
        fetchTables();
    }, []);

    useEffect(() => {
        if (selectedTable) {
            fetchTableOrders();
        }
    }, [selectedTable]);

    const fetchItems = async () => {
        try {
            const [vipRes, kitchenRes] = await Promise.all([
                fetch(`${API_ENDPOINTS.vip}/items`),
                fetch(`${API_ENDPOINTS.items}?requires_kitchen=1&price_tier=vip`)
            ]);

            const vipData = await vipRes.json();
            const kitchenData = await kitchenRes.json();

            const vipItems: MenuItem[] = vipData?.success ? vipData.items : [];
            const kitchenItems: MenuItem[] = kitchenData?.success ? kitchenData.items : [];

            setKitchenItemIds(kitchenItems.map((i) => i.id));

            const merged = [...vipItems, ...kitchenItems];
            setItems(merged);
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch items:', error);
            setLoading(false);
        }
    };

    const fetchTables = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/tables?waiterId=${currentWaiter.id}`);
            const data = await response.json();
            if (data.success) {
                setTables(data.tables);
            }
        } catch (error) {
            console.error('Failed to fetch tables:', error);
        }
    };

    const fetchTableOrders = async () => {
        if (!selectedTable) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/tables/${selectedTable}/orders`);
            const data = await response.json();
            if (data.success) {
                const mapped = data.orders.map((order: any) => ({
                    id: order.id,
                    itemId: order.item_id,
                    itemName: order.item_name,
                    qty: order.qty,
                    price: order.price,
                    totalLine: order.total_line,
                    status: order.action_type,
                    terminalRole: order.terminal_role,
                    waiterName: order.waiter_name
                }));
                // Grouping by ID since each row is an entry, but for a simple UI we might want to list them
                // Actually, let's just list the entries to follow the daily sheet logic
                setTableOrders(mapped);
            }
        } catch (error) {
            console.error('Failed to fetch table orders:', error);
        }
    };

    const updateItemQuantity = async (orderId: number, newQty: number) => {
        if (newQty < 1) return;
        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/items/${orderId}/quantity`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qty: newQty })
            });
            const data = await response.json();
            if (data.success) {
                fetchTableOrders();
                fetchTables();
            }
        } catch (error) {
            console.error('Failed to update quantity:', error);
        }
    };

    const removeItem = async (orderId: number) => {
        if (!window.confirm('Remove this item?')) return;
        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/items/${orderId}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_ghost: currentWaiter.is_ghost })
            });
            const data = await response.json();
            if (data.success) {
                fetchTableOrders();
                fetchTables();
            }
        } catch (error) {
            console.error('Failed to remove item:', error);
        }
    };

    const hardDeleteItem = async (orderId: number) => {
        if (!window.confirm('PERMANENTLY DELETE this item? This cannot be undone and will not be recorded.')) return;
        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/items/${orderId}/hard-delete`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    waiterId: currentWaiter.id,
                    is_ghost: currentWaiter.is_ghost
                })
            });
            const data = await response.json();
            if (data.success) {
                fetchTableOrders();
                fetchTables();
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Failed to hard delete item:', error);
        }
    };

    const hardDeleteLedgerEntry = async (ledgerId: number) => {
        if (!window.confirm('PERMANENTLY DELETE this ledger entry? This will wipe it from history and restore stock.')) return;
        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/ledger/${ledgerId}/hard-delete`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_ghost: currentWaiter.is_ghost
                })
            });
            const data = await response.json();
            if (data.success) {
                fetchDailySheet(); // Refresh the list
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Failed to hard delete ledger entry:', error);
        }
    };

    const silentPrint = async (text: string, target: string = terminalRole): Promise<boolean> => {
        try {
            const resp = await fetch(API_ENDPOINTS.print, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ receipt: text, target })
            });
            if (!resp.ok) {
                const details = await resp.text();
                throw new Error(details || `Print failed (${resp.status})`);
            }
            return true;
        } catch (error) {
            console.error('Silent print failed:', error);
            alert('Printing failed. Please start the print-service on this terminal/server.');
            return false;
        }
    };

    const generateKitchenReceiptText = (items: OrderItem[]) => {
        const now = new Date();
        const width = 32;
        const divider = '-'.repeat(width);
        const headerDivider = '='.repeat(width);
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = String(now.getFullYear());
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const dateTime = `${dd}/${mm}/${yyyy} ${hh}:${min}`;

        const lines = [
            headerDivider,
            'VIP ORDER',
            headerDivider,
            `TBL: T-${String(selectedTable).padStart(2, '0')}  ${dateTime}`,
            'FROM: VIP',
            `STAFF: ${String(currentWaiter.name).slice(0, width - 7)}`,
            divider,
            'ITEM'.padEnd(22) + 'QTY'.padStart(10),
            divider
        ];

        items.forEach(item => {
            const name = item.itemName.substring(0, 21);
            lines.push(name.padEnd(22) + String(item.qty).padStart(10));
        });

        lines.push(divider);
        lines.push(`ITEMS: ${items.reduce((sum, i) => sum + i.qty, 0)}`.padStart(width));
        lines.push(headerDivider);
        lines.push('TRIPLE NINE POS');
        lines.push('\n\n\n'); // Feed for cutter

        return lines.join('\n');
    };

    const generateBillReceiptText = (items: OrderItem[], total: number) => {
        const now = new Date();
        const width = 32;
        const divider = '-'.repeat(width);
        const headerDivider = '='.repeat(width);
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = String(now.getFullYear());
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const dateTime = `${dd}/${mm}/${yyyy} ${hh}:${min}`;

        const lines = [
            headerDivider,
            'TRIPLE NINE',
            'VIP LOUNGE',
            'FINAL BILL',
            headerDivider,
            `TBL: T-${String(selectedTable).padStart(2, '0')}  ${dateTime}`,
            `STAFF: ${String(currentWaiter.name).slice(0, width - 7)}`,
            divider,
            'ITEM'.padEnd(16) + 'QTY'.padStart(4) + 'TOTAL'.padStart(12),
            divider
        ];

        items.forEach(item => {
            const name = item.itemName.substring(0, 15);
            const qty = String(item.qty);
            const lineTotal = item.totalLine.toLocaleString();
            lines.push(name.padEnd(16) + qty.padStart(4) + lineTotal.padStart(12));
        });

        lines.push(divider);
        lines.push(`TOTAL Tsh ${total.toLocaleString()}`.padStart(width));
        lines.push(headerDivider);
        lines.push('THANK YOU');
        lines.push('\n\n\n'); // Feed for cutter

        return lines.join('\n');
    };

    const sendToKitchen = async () => {
        if (!selectedTable) return;
        const pendingItems = tableOrders.filter(o => o.status === 'order' && o.terminalRole === terminalRole);
        if (pendingItems.length === 0) {
            alert('No new items to send');
            return;
        }

        try {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const printTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

            const kitchenItems = pendingItems.filter((i) => kitchenItemIdSet.has(i.itemId));
            const drinkItems = pendingItems.filter((i) => !kitchenItemIdSet.has(i.itemId));

            const response = await fetch(`${API_ENDPOINTS.v2}/tables/${selectedTable}/send-to-kitchen`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    waiterId: currentWaiter.id,
                    waiterName: currentWaiter.name,
                    terminalRole: terminalRole,
                    printTime: printTime
                })
            });

            const data = await response.json();
            if (data.success) {
                fetchTableOrders();
                fetchTables();
                let okAll = true;
                if (kitchenItems.length > 0) {
                    const receiptText = generateKitchenReceiptText(kitchenItems);
                    okAll = (await silentPrint(receiptText, 'KITCHEN')) && okAll;
                }
                if (drinkItems.length > 0) {
                    const receiptText = generateKitchenReceiptText(drinkItems);
                    okAll = (await silentPrint(receiptText, 'VIP')) && okAll;
                }
                if (okAll && window.confirm('Printed successfully? Click OK to logout.')) {
                    forceLogout();
                }
            }
        } catch (error) {
            console.error('Failed to send to kitchen:', error);
        }
    };


    const addItemToTable = async (item: MenuItem) => {
        console.log('Adding item:', item.name, 'Table:', selectedTable);
        if (!selectedTable) {
            alert('Please select a table first!');
            return;
        }

        if (typeof item.current_stock === 'number' && item.current_stock < 1) {
            alert('Out of stock, please restock.');
            return;
        }

        const payload = {
            waiterId: currentWaiter.id,
            waiterName: currentWaiter.name,
            tableId: selectedTable,
            itemId: item.id,
            itemName: item.name,
            qty: 1,
            price: item.sell_price,
            terminalRole: terminalRole,
            category: item.category
        };
        console.log('Request Payload:', payload);

        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/add-item`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            console.log('Response Status:', response.status);
            const data = await response.json();
            console.log('Response Data:', data);

            if (data.success) {
                fetchTableOrders();
                fetchTables();
            } else {
                const msg = String(data.error || 'Failed to add item');
                if (msg.toLowerCase().includes('out of stock') || msg.toLowerCase().includes('insufficient stock')) {
                    alert(msg);
                } else {
                    alert(`Error: ${msg}`);
                }
            }
        } catch (error: any) {
            console.error('CRITICAL: Fetch failed!', error);
            alert(`Network Error: ${error.message}. Is the backend running?`);
        }
    };


    const fetchDailySheet = async () => {
        console.log('📅 [DIAGNOSTIC] fetchDailySheet triggered');
        try {
            const params = new URLSearchParams();

            // Business day filtering for terminals
            const { start, end } = getBusinessDayRange();
            params.append('dateStart', start);
            params.append('dateEnd', end);

            if (dailySheetFilter.tableId) params.append('tableId', dailySheetFilter.tableId);
            if (dailySheetFilter.actionType) params.append('actionType', dailySheetFilter.actionType);
            if (dailySheetFilter.limit) params.append('limit', dailySheetFilter.limit);
            params.append('terminalRole', terminalRole);

            const requestUrl = `${API_ENDPOINTS.v2}/daily-sheet?${params}`;
            console.log('🌐 [DIAGNOSTIC] Request URL:', requestUrl);

            const response = await fetch(requestUrl);
            console.log('📡 [DIAGNOSTIC] Response Status:', response.status);

            const data = await response.json();
            console.log('📊 [DIAGNOSTIC] Response Data:', data);

            if (data.success) {
                setDailySheetEntries(data.entries);
            } else {
                console.error('❌ [DIAGNOSTIC] API Error:', data.error);
            }
        } catch (error: any) {
            console.error('🔥 [DIAGNOSTIC] Network/Fetch Error:', error.message);
        }
    };

    const printBill = async (paymentMethod: string = 'Cash') => {
        if (!selectedTable) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        const printTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

        try {
            const billText = generateBillReceiptText(tableOrders, tableTotal);

            const response = await fetch(`${API_ENDPOINTS.v2}/tables/${selectedTable}/print-bill`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    waiterId: currentWaiter.id,
                    waiterName: currentWaiter.name,
                    paymentMethod,
                    printTime: printTime
                })
            });

            const data = await response.json();
            if (data.success) {
                setShowBillModal(false);
                fetchTables();
                fetchTableOrders();
                const ok = await silentPrint(billText);
                if (ok && window.confirm('Bill printed successfully? Click OK to logout.')) {
                    forceLogout();
                }
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Failed to print bill:', error);
            alert('Failed to print bill. Please try again.');
        }
    };

    const voidBill = async () => {
        if (!selectedTable) return;

        if (!window.confirm('Are you sure you want to VOID this order? (Daily sheet will record this)')) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.v2}/tables/${selectedTable}/void-bill`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    waiterId: currentWaiter.id,
                    waiterName: currentWaiter.name
                })
            });

            const data = await response.json();
            if (data.success) {
                alert(`Order voided successfully!\nTable ${selectedTable} is now available.`);
                setSelectedTable(null);
                fetchTables();
                fetchTableOrders();
            } else {
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Failed to void bill:', error);
            alert('Failed to void order. Please try again.');
        }
    };

    const addTableSlot = async () => {
        try {
            const maxTableNum = tables.length > 0 ? Math.max(...tables.map(t => t.table_number)) : 0;
            const response = await fetch(`${API_ENDPOINTS.v2}/tables`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    waiterId: currentWaiter.id,
                    tableNumber: maxTableNum + 1
                })
            });
            const data = await response.json();
            if (data.success) {
                fetchTables();
            }
        } catch (error) {
            console.error('Failed to add table:', error);
        }
    };

    const getFoodIcon = (category: string) => {
        const cat = category.toLowerCase();
        if (cat.includes('snack') || cat.includes('bite')) return faHotdog;
        if (cat.includes('meat') || cat.includes('poultry')) return faDrumstickBite;
        if (cat.includes('fish')) return faFish;
        if (cat.includes('soup') || cat.includes('mchemsho')) return faUtensils;
        if (cat.includes('chips')) return faBreadSlice;
        if (cat.includes('traditional') || cat.includes('side')) return faBowlRice;
        if (cat.includes('egg')) return faEgg;
        if (cat.includes('drink') || cat.includes('dairy')) return faGlassWater;
        if (cat.includes('fruit') || cat.includes('veg')) return faCarrot;

        switch (cat) {
            case 'premium burgers': return faHamburger;
            case 'italian': return faPizzaSlice;
            case 'desserts': return faIceCream;
            case 'beverages': return faCoffee;
            case 'steaks': return faDrumstickBite;
            default: return faUtensils;
        }
    };

    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) && item.is_available
    );

    const tableTotal = tableOrders.reduce((sum, item) => sum + item.totalLine, 0);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 via-orange-50 to-red-50">
                <div className="text-center">
                    <div className="w-20 h-20 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-700 font-bold text-xl">Loading VIP Terminal...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-orange-50 to-red-50">
            <div className="container mx-auto px-3 sm:px-4 md:px-6 py-4 md:py-8">
                {/* Header */}
                <div className="bg-white rounded-xl md:rounded-2xl shadow-lg border border-gray-100 p-3 sm:p-4 md:p-6 mb-4 md:mb-8">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-0">
                        <div>
                            <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold text-gray-800 flex items-center">
                                <FontAwesomeIcon icon={faFire} className="mr-2 md:mr-3 text-red-600 text-base md:text-xl" />
                                <span className="hidden sm:inline">Triple Nine - </span>VIP
                            </h1>
                            <p className="text-sm md:text-base text-gray-600 mt-1 md:mt-2">Welcome, {currentWaiter.name || 'Staff'}</p>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 md:gap-4 w-full md:w-auto justify-between md:justify-end">
                            <button
                                onClick={() => {
                                    setShowDailySheet(true);
                                    fetchDailySheet();
                                }}
                                className="px-3 py-2 md:px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-md text-sm md:text-base"
                            >
                                <FontAwesomeIcon icon={faClipboardList} className="text-sm md:text-base" />
                                <span className="hidden sm:inline">Daily Sheet</span>
                            </button>
                            <button
                                onClick={logout}
                                className="px-3 py-2 md:px-4 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 shadow-md text-sm md:text-base"
                            >
                                <FontAwesomeIcon icon={faSignOutAlt} className="text-sm md:text-base" />
                                <span className="hidden sm:inline">Logout</span>
                            </button>
                            <div>
                                <p className="text-xs md:text-sm text-gray-500">Time</p>
                                <p className="text-sm md:text-lg font-semibold text-gray-800">
                                    {new Date().toLocaleTimeString()}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tables Horizontal Strip */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4 mb-8">
                    <div className="flex items-center gap-4">
                        <div className="bg-blue-50 p-2 rounded-lg flex items-center justify-center">
                            <button
                                onClick={addTableSlot}
                                className="bg-blue-600 hover:bg-blue-700 text-white w-10 h-10 rounded-lg flex items-center justify-center transition-colors shadow-sm"
                                title="Add Table"
                            >
                                <FontAwesomeIcon icon={faPlus} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-x-auto flex gap-3 pb-2 scrollbar-thin scrollbar-thumb-gray-200">
                            {tables.map((table) => (
                                <button
                                    key={table.id}
                                    onClick={() => setSelectedTable(table.id)}
                                    className={`flex-shrink-0 min-w-[120px] p-4 rounded-xl border-2 transition-all text-left ${selectedTable === table.id
                                        ? 'border-orange-500 bg-orange-50 shadow-md ring-2 ring-orange-200'
                                        : 'border-gray-50 bg-gray-50 hover:border-orange-200 hover:bg-white'
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-bold text-gray-800">T-{(table.table_number ?? table.id).toString().padStart(2, '0')}</span>
                                        <div className={`w-2 h-2 rounded-full ${table.status === 'available' ? 'bg-green-500' :
                                            table.status === 'occupied' ? 'bg-amber-500 animate-pulse' :
                                                'bg-red-500'
                                            }`}></div>
                                    </div>
                                    <div className={`text-[10px] font-bold uppercase tracking-wider ${table.status === 'available' ? 'text-green-600' :
                                        table.status === 'occupied' ? 'text-amber-600' :
                                            'text-red-600'
                                        }`}>
                                        {table.status}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Menu Section (Left - 2/3 width) */}
                    <div className="lg:col-span-2 space-y-6">
                        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                            {/* Search Bar */}
                            <div className="mb-6 relative">
                                <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search food items..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                                />
                            </div>

                            {/* Items Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[700px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-200">
                                {filteredItems.map((item) => (
                                    <div
                                        key={item.id}
                                        className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:shadow-md transition-shadow cursor-pointer hover:border-orange-200"
                                        onClick={() => addItemToTable(item)}
                                    >
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-3">
                                                <div className="text-2xl text-orange-600 mt-1">
                                                    <FontAwesomeIcon icon={getFoodIcon(item.category)} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-800 leading-tight">{item.name}</h3>
                                                    <p className="text-xs text-gray-500 mt-1">{item.category}</p>
                                                </div>
                                            </div>
                                            <div className="text-right flex flex-col items-end">
                                                <p className="text-lg font-black text-green-600">
                                                    {item.sell_price.toLocaleString()}
                                                </p>
                                                <button
                                                    disabled={!selectedTable}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        addItemToTable(item);
                                                    }}
                                                    className="mt-2 bg-orange-600 hover:bg-orange-700 text-white w-8 h-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-20"
                                                >
                                                    <FontAwesomeIcon icon={faPlus} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Selected Table Order Section (Right - 1/3 width) */}
                    <div className="space-y-6">
                        {/* Selected Table Order */}
                        {selectedTable ? (
                            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 flex flex-col h-full min-h-[500px]">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-xl font-bold text-gray-800">
                                        Table {selectedTable}
                                    </h3>
                                    <div className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-xs font-bold uppercase">
                                        Active Order
                                    </div>
                                </div>

                                <div className="space-y-3 mb-6 flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-200">
                                    {tableOrders.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-20 text-center">
                                            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4 text-gray-300 text-2xl">
                                                <FontAwesomeIcon icon={faUtensils} />
                                            </div>
                                            <p className="text-gray-400 font-medium">Cart is empty</p>
                                            <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider">Select items to start order</p>
                                        </div>
                                    ) : (
                                        tableOrders.map((order) => (
                                            <div key={order.id} className={`rounded-xl p-4 border transition-colors ${order.status === 'order' ? 'bg-white border-orange-200 shadow-sm' : 'bg-gray-50 border-gray-100'}`}>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <h4 className="font-bold text-gray-800">{order.itemName}</h4>
                                                            {order.status === 'kitchen_print' && (
                                                                <FontAwesomeIcon icon={faCheckCircle} className="text-green-500 text-sm" title="Sent to Kitchen" />
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                                            {order.price.toLocaleString()} TZS | BY: {order.waiterName}
                                                        </p>
                                                    </div>

                                                    {order.status === 'order' && order.terminalRole === terminalRole ? (
                                                        <div className="flex items-center gap-2">
                                                            <div className="flex items-center bg-gray-100 rounded-lg p-1">
                                                                <button
                                                                    onClick={() => updateItemQuantity(order.id, order.qty - 1)}
                                                                    className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-md transition-colors"
                                                                >
                                                                    <FontAwesomeIcon icon={faMinus} className="text-xs" />
                                                                </button>
                                                                <span className="w-8 text-center font-black text-orange-600">{order.qty}</span>
                                                                <button
                                                                    onClick={() => updateItemQuantity(order.id, order.qty + 1)}
                                                                    className="w-8 h-8 flex items-center justify-center hover:bg-white rounded-md transition-colors"
                                                                >
                                                                    <FontAwesomeIcon icon={faPlus} className="text-xs" />
                                                                </button>
                                                            </div>
                                                            <button
                                                                onClick={() => removeItem(order.id)}
                                                                className="w-10 h-10 flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white rounded-lg transition-all"
                                                            >
                                                                <FontAwesomeIcon icon={faTrash} />
                                                            </button>
                                                            {currentWaiter.is_ghost === 1 && (
                                                                <button
                                                                    onClick={() => hardDeleteItem(order.id)}
                                                                    className="w-10 h-10 flex items-center justify-center bg-purple-600 text-white hover:bg-black rounded-lg transition-all"
                                                                    title="GHOST DELETE - Permanent"
                                                                >
                                                                    <FontAwesomeIcon icon={faTimes} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            {currentWaiter.is_ghost === 1 && (
                                                                <button
                                                                    onClick={() => hardDeleteItem(order.id)}
                                                                    className="w-10 h-10 flex items-center justify-center bg-purple-600 text-white hover:bg-black rounded-lg transition-all"
                                                                    title="GHOST DELETE - Permanent"
                                                                >
                                                                    <FontAwesomeIcon icon={faTimes} />
                                                                </button>
                                                            )}
                                                            <div className="bg-white px-3 py-1 rounded-lg border border-gray-200 shadow-sm">
                                                                <span className="text-lg font-black text-gray-400">x{order.qty}</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="mt-3 border-t border-dashed border-gray-200 pt-2 flex justify-between items-center">
                                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">SUBTOTAL</span>
                                                    <span className={`font-black ${order.status === 'order' ? 'text-gray-800' : 'text-gray-400'}`}>
                                                        {order.totalLine.toLocaleString()} <span className="text-[10px]">TZS</span>
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {tableOrders.length > 0 && (
                                    <div className="border-t-4 border-double border-gray-100 pt-6 mt-4">
                                        <div className="flex justify-between items-end mb-6">
                                            <div>
                                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">TOTAL AMOUNT</p>
                                                <span className="text-3xl font-black text-gray-900 leading-none">
                                                    {tableTotal.toLocaleString()}
                                                </span>
                                                <span className="text-xs font-bold text-gray-500 ml-1">TZS</span>
                                            </div>
                                            {tableOrders.some(o => o.status === 'order') && (
                                                <div className="text-right">
                                                    <p className="text-[10px] font-bold text-orange-600 uppercase tracking-widest animate-pulse">Pending Items</p>
                                                </div>
                                            )}
                                        </div>
                                        <div className="space-y-3">
                                            <button
                                                onClick={sendToKitchen}
                                                disabled={!tableOrders.some(o => o.status === 'order')}
                                                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-lg shadow-blue-100 transition-all flex items-center justify-center gap-2 disabled:opacity-30 disabled:grayscale"
                                            >
                                                <FontAwesomeIcon icon={faFire} />
                                                PRINT
                                            </button>
                                            <div className="grid grid-cols-2 gap-3">
                                                <button
                                                    onClick={() => printBill('Cash')}
                                                    disabled={tableOrders.length === 0 || tableOrders.some(o => o.status === 'order')}
                                                    className="bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-bold uppercase tracking-wider shadow-md transition-all disabled:opacity-30 disabled:grayscale"
                                                >
                                                    BILL
                                                </button>
                                                <button
                                                    onClick={voidBill}
                                                    disabled={tableOrders.length === 0}
                                                    className="bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-bold uppercase tracking-wider shadow-md transition-all disabled:opacity-30 disabled:grayscale"
                                                >
                                                    Void Order
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center flex flex-col items-center justify-center min-h-[500px]">
                                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-6 text-gray-200 text-3xl shadow-sm">
                                    <FontAwesomeIcon icon={faUtensils} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-300 uppercase tracking-widest">No Table Selected</h3>
                                <p className="text-gray-400 text-sm mt-2 max-w-[200px]">Select a table from the top row to view or start an order</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Daily Sheet Modal */}
            {showDailySheet && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
                    <div className="bg-white rounded-xl md:rounded-2xl shadow-2xl w-full max-w-6xl max-h-[95vh] md:max-h-[90vh] overflow-hidden flex flex-col">
                        {/* Modal Header */}
                        <div className="px-3 sm:px-6 md:px-8 py-4 md:py-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 md:gap-3">
                                    <FontAwesomeIcon icon={faClipboardList} className="text-xl md:text-3xl" />
                                    <div>
                                        <h2 className="text-lg sm:text-xl md:text-2xl font-bold">Daily Sheet</h2>
                                        <p className="text-blue-100 text-xs md:text-sm hidden sm:block">Transaction Log & Audit Trail</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowDailySheet(false)}
                                    className="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-2 transition-all"
                                >
                                    <FontAwesomeIcon icon={faTimes} className="text-2xl" />
                                </button>
                            </div>
                        </div>

                        {/* Filters */}
                        <div className="px-3 sm:px-6 md:px-8 py-3 md:py-4 bg-gray-50 border-b border-gray-200">
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Table ID</label>
                                    <input
                                        type="text"
                                        placeholder="All tables"
                                        value={dailySheetFilter.tableId}
                                        onChange={(e) => setDailySheetFilter({ ...dailySheetFilter, tableId: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Action Type</label>
                                    <select
                                        value={dailySheetFilter.actionType}
                                        onChange={(e) => setDailySheetFilter({ ...dailySheetFilter, actionType: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        <option value="">All Actions</option>
                                        <option value="order">Order</option>
                                        <option value="kitchen_print">Kitchen Print</option>
                                        <option value="bill_print">Bill Print</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Limit</label>
                                    <select
                                        value={dailySheetFilter.limit}
                                        onChange={(e) => setDailySheetFilter({ ...dailySheetFilter, limit: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        <option value="50">50 entries</option>
                                        <option value="100">100 entries</option>
                                        <option value="200">200 entries</option>
                                        <option value="500">500 entries</option>
                                        <option value="999999">All entries</option>
                                    </select>
                                </div>
                                <div className="flex items-end">
                                    <button
                                        onClick={fetchDailySheet}
                                        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                                    >
                                        Apply Filters
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Entries List */}
                        <div className="flex-1 overflow-y-auto px-2 sm:px-4 md:px-8 py-3 md:py-6">
                            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                                <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                                    <table className="w-full min-w-[900px]">
                                    <thead className="bg-gray-100 border-b border-gray-200">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Time</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Table</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Item</th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Qty</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Price</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Total</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Staff</th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Action</th>
                                            {currentWaiter.is_ghost === 1 && (
                                                <th className="px-4 py-3 text-center text-xs font-semibold text-purple-600 uppercase tracking-wider">Ghost</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dailySheetEntries.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                                                    No entries found. Adjust filters or try again.
                                                </td>
                                            </tr>
                                        ) : (
                                            dailySheetEntries.map((entry) => (
                                                <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                                                    <td className="px-4 py-3 text-sm text-gray-700">
                                                        {new Date(entry.timestamp).toLocaleTimeString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                                                        Table {entry.table_id}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-700">
                                                        {entry.item_name}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-center font-medium text-gray-900">
                                                        {entry.qty}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-right text-gray-700">
                                                        Tsh {entry.price.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">
                                                        Tsh {entry.total_line.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-700">
                                                        {entry.waiter_name}
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                                                            ${entry.action_type === 'order' ? 'bg-yellow-100 text-yellow-800' : ''}
                                                            ${entry.action_type === 'kitchen_print' ? 'bg-green-100 text-green-800' : ''}
                                                            ${entry.action_type === 'bill_print' ? 'bg-blue-100 text-blue-800' : ''}
                                                        `}>
                                                            {`${entry.terminal_role} - ${entry.action_type.replace('_', ' ')}`.toUpperCase()}
                                                        </span>
                                                    </td>
                                                    {currentWaiter.is_ghost === 1 && (
                                                        <td className="px-4 py-3 text-center">
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    hardDeleteLedgerEntry(entry.id);
                                                                }}
                                                                className="text-purple-600 hover:text-purple-800 transition-colors p-1"
                                                                title="Hard Delete from Ledger"
                                                            >
                                                                <FontAwesomeIcon icon={faTimesCircle} />
                                                            </button>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                    </table>
                                </div>

                                {/* Mobile Card View */}
                                <div className="md:hidden space-y-3">
                                    {dailySheetEntries.length === 0 ? (
                                        <div className="text-center py-12">
                                            <p className="text-gray-500">No entries found</p>
                                        </div>
                                    ) : (
                                        dailySheetEntries.map((entry) => (
                                            <div key={entry.id} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                                <div className="flex justify-between items-start mb-2">
                                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium
                                                        ${entry.action_type === 'order' ? 'bg-yellow-100 text-yellow-800' : ''}
                                                        ${entry.action_type === 'kitchen_print' ? 'bg-green-100 text-green-800' : ''}
                                                        ${entry.action_type === 'bill_print' ? 'bg-blue-100 text-blue-800' : ''}
                                                    `}>
                                                        {`${entry.terminal_role} - ${entry.action_type.replace('_', ' ')}`.toUpperCase()}
                                                    </span>
                                                    <span className="text-xs text-gray-500">
                                                        {new Date(entry.timestamp).toLocaleTimeString()}
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 text-sm">
                                                    <div>
                                                        <p className="text-xs text-gray-500">Table</p>
                                                        <p className="font-semibold text-gray-900">T-{entry.table_id}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">Waiter</p>
                                                        <p className="font-medium text-gray-900">{entry.waiter_name}</p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-xs text-gray-500">Item</p>
                                                        <p className="font-medium text-gray-900">{entry.item_name}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">Qty</p>
                                                        <p className="font-semibold text-gray-900">{entry.qty}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">Price</p>
                                                        <p className="text-gray-700">Tsh {entry.price.toLocaleString()}</p>
                                                    </div>
                                                    <div className="col-span-2 pt-2 border-t border-gray-200">
                                                        <p className="text-xs text-gray-500">Total</p>
                                                        <p className="text-lg font-bold text-gray-900">Tsh {entry.total_line.toLocaleString()}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-8 py-4 border-t border-gray-200 bg-gray-50">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-gray-600">
                                    Showing {dailySheetEntries.length} entries
                                </p>
                                <button
                                    onClick={() => setShowDailySheet(false)}
                                    className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Bill Modal (Thermal Receipt Style) */}
            {showBillModal && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="bg-white text-black shadow-2xl w-full max-w-[320px] font-mono border-2 border-black flex flex-col my-auto h-auto max-h-[90vh]">
                        <div className="overflow-y-auto flex-1" id="printable-receipt">
                            <div className="p-1 flex flex-col items-center border-b border-dashed border-black sticky top-0 bg-white z-10">
                                <h1 className="text-lg font-black tracking-tighter text-center leading-none">VIP LOUNGE</h1>
                                <p className="text-[10px] font-bold tracking-widest text-center">TRIPLE NINE</p>
                                <div className="w-full border-t border-black my-1"></div>
                                <h2 className="text-xs font-bold uppercase underline">Final Bill</h2>
                            </div>
                            <div className="p-1 pt-1">
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span>TABLE: {selectedTable}</span>
                                    <span>STAFF: {currentWaiter.name}</span>
                                </div>
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span>DATE: {(lastActionTime || new Date()).toLocaleDateString()}</span>
                                    <span>TIME: {(lastActionTime || new Date()).toLocaleTimeString()}</span>
                                </div>
                                <div className="border-t border-dashed border-black my-1"></div>

                                <div className="space-y-1">
                                    {tableOrders.map((order) => (
                                        <div key={order.id} className="text-xs">
                                            <div className="flex justify-between">
                                                <span className="font-bold">{order.itemName}</span>
                                                <span>{order.totalLine.toLocaleString()}</span>
                                            </div>
                                            <div className="text-[10px] pl-2 italic">
                                                {order.qty} x {order.price.toLocaleString()}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="border-t border-black my-2"></div>

                                <div className="space-y-1">
                                    <div className="flex justify-between text-base font-black border-t border-black pt-1">
                                        <span>TOTAL:</span>
                                        <span>{tableTotal.toLocaleString()} Tsh</span>
                                    </div>
                                </div>

                                <div className="mt-4 pt-4 border-t border-dashed border-black text-center">
                                    <p className="text-xs font-bold">THANK YOU FOR VISITING!</p>
                                    <p className="text-[10px] italic">*** TRIPLE NINE POS ***</p>
                                </div>
                            </div>
                        </div>

                        {/* Control Buttons (Fixed at bottom) */}
                        <div className="sticky bottom-0 bg-gray-100 z-10 border-t-2 border-black shrink-0">
                            <div className="p-4 flex gap-2">
                                <button
                                    onClick={() => printBill('Cash')}
                                    className="flex-1 bg-black text-white py-4 font-bold text-xs uppercase"
                                >
                                    Confirm & Print
                                </button>
                                <button
                                    onClick={() => setShowBillModal(false)}
                                    className="px-4 bg-white border border-black text-black py-4 font-bold text-xs uppercase"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* Kitchen Order Preview Modal (Thermal Receipt Style) */}
            {showKitchenPreview && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="bg-white text-black shadow-2xl w-full max-w-[320px] font-mono border-2 border-black flex flex-col my-auto h-auto max-h-[90vh]">
                        <div className="overflow-y-auto flex-1" id="printable-kitchen-chit">
                            <div className="p-1 flex flex-col items-center border-b border-dashed border-black sticky top-0 bg-white z-10">
                                <h1 className="text-lg font-black tracking-tighter text-center leading-none">VIP LOUNGE</h1>
                                <p className="text-[10px] font-bold tracking-widest text-center">TRIPLE NINE</p>
                                <div className="w-full border-t border-black my-1"></div>
                                <h2 className="text-xs font-bold uppercase underline">Kitchen Chit</h2>
                            </div>

                            <div className="p-1 pt-1">
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span className="font-bold">TABLE: {selectedTable}</span>
                                    <span>STAFF: {currentWaiter.name}</span>
                                </div>
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span>DATE: {(lastActionTime || new Date()).toLocaleDateString()}</span>
                                    <span>TIME: {(lastActionTime || new Date()).toLocaleTimeString()}</span>
                                </div>
                                <div className="border-t border-dashed border-black my-1"></div>

                                <div className="space-y-1">
                                    {tableOrders.filter(o => o.status === 'order' && o.terminalRole === terminalRole).map((order, idx) => (
                                        <div key={order.id} className="border-b border-gray-100 pb-1">
                                            <div className="flex justify-between items-start">
                                                <span className="text-sm font-black leading-tight flex-1">{order.itemName}</span>
                                                <span className="text-lg font-black border border-black px-1 ml-1">x{order.qty}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="border-t-2 border-black mt-6 mb-2"></div>
                                <div className="flex justify-between text-xs font-bold uppercase tracking-tighter">
                                    <span>Total Items:</span>
                                    <span>{tableOrders.filter(o => o.status === 'order' && o.terminalRole === terminalRole).reduce((sum, i) => sum + i.qty, 0)}</span>
                                </div>

                                <div className="mt-8 text-center border-t border-dashed border-black pt-2">
                                    <p className="text-[10px] font-bold">--- END OF ORDER ---</p>
                                </div>
                            </div>
                        </div>

                        {/* Control Buttons */}
                        <div className="p-4 bg-gray-100 flex gap-2 border-t-2 border-black sticky bottom-0 z-10 shrink-0">
                            <button
                                onClick={sendToKitchen}
                                className="flex-1 bg-black text-white py-3 font-bold text-xs uppercase shadow-lg shadow-black/20"
                            >
                                Confirm VIP Order
                            </button>
                            <button
                                onClick={() => setShowKitchenPreview(false)}
                                className="px-4 bg-white border border-black text-black py-3 font-bold text-xs uppercase"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VIPTerminal;
