import React, { useState, useEffect, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxOpen, faBottleWater, faUtensils, faSearch, faCalendarAlt, faRedo, faPlus, faEdit, faTrash, faChartLine, faArrowUp, faArrowDown, faMinus, faWineBottle, faFilePdf, faToggleOn, faToggleOff, faTimes } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import { getBusinessDayRange } from '../../utils/businessDay';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface BarStockItem {
    store_item_id?: number | null;
    regular_item_id?: number | null;
    vip_item_id?: number | null;
    item_name: string;
    reg_is_available?: number | null;
    vip_is_available?: number | null;
    store_qty: number;
    buying_price: number;
    open_reg: number;
    open_vip: number;
    transfer_reg: number;
    transfer_vip: number;
    exchange_reg?: number;
    exchange_vip?: number;
    total_reg_qty: number;
    total_vip_qty: number;
    sold_reg: number;
    sold_vip: number;
    price_reg: number;
    price_vip: number;
    amount_reg: number;
    amount_vip: number;
    cost_reg: number;
    cost_vip: number;
    revenue_reg: number;
    revenue_vip: number;
    profit_reg: number;
    profit_vip: number;
    trend: 'up' | 'down' | 'stable';
    remaining_reg: number;
    remaining_vip: number;
}

interface KitchenStockItem {
    id: number;
    item_name: string;
    purchase_price: number;
    price_regular: number;
    price_vip: number;
    is_available: number;

    sold_reg: number;
    sold_vip: number;
    amount_reg: number;
    amount_vip: number;
    cost_reg: number;
    cost_vip: number;
    profit_reg: number;
    profit_vip: number;

    sold: number;
    amount: number;
    cost: number;
    profit: number;
    trend: 'up' | 'down' | 'stable';
}

const downloadPdf = (doc: jsPDF, fileName: string, iosWindow?: Window | null) => {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua);

    if (isIOS) {
        const pdfBlob = doc.output('blob');
        const url = URL.createObjectURL(pdfBlob);
        if (iosWindow && !iosWindow.closed) {
            try {
                iosWindow.location.href = url;
            } catch {
                window.open(url, '_blank');
            }
        } else {
            window.open(url, '_blank');
        }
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

const CashierStockSummary: React.FC = () => {
    const [barData, setBarData] = useState<BarStockItem[]>([]);
    const [kitchenData, setKitchenData] = useState<KitchenStockItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [view, setView] = useState<'BAR' | 'KITCHEN'>('BAR');
    const [terminalFilter, setTerminalFilter] = useState<'BOTH' | 'REGULAR' | 'VIP'>('BOTH');
    const [kitchenTerminalFilter, setKitchenTerminalFilter] = useState<'BOTH' | 'REGULAR' | 'VIP'>('BOTH');
    const [showHiddenBar, setShowHiddenBar] = useState(false);
    const [barAvailabilitySaving, setBarAvailabilitySaving] = useState<string | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    // Initialize to current business day
    const businessDay = getBusinessDayRange();
    const [startDate, setStartDate] = useState(businessDay.start.slice(0, 10));
    const [endDate, setEndDate] = useState(businessDay.start.slice(0, 10));

    const [isAddFoodOpen, setIsAddFoodOpen] = useState(false);
    const [addFoodName, setAddFoodName] = useState('');
    const [addFoodPurchasePrice, setAddFoodPurchasePrice] = useState('');
    const [addFoodSellPrice, setAddFoodSellPrice] = useState('');
    const [addFoodVipSellPrice, setAddFoodVipSellPrice] = useState('');
    const [addFoodSaving, setAddFoodSaving] = useState(false);
    const [addFoodError, setAddFoodError] = useState<string | null>(null);

    const [selectedFood, setSelectedFood] = useState<KitchenStockItem | null>(null);
    const [isEditFoodOpen, setIsEditFoodOpen] = useState(false);
    const [editFoodSaving, setEditFoodSaving] = useState(false);
    const [editFoodError, setEditFoodError] = useState<string | null>(null);
    const [editFoodForm, setEditFoodForm] = useState({ name: '', purchase_price: '', sell_price_regular: '', sell_price_vip: '', is_available: true });
    const [resettingPrices, setResettingPrices] = useState(false);
    const [resettingStock, setResettingStock] = useState(false);

    const [isTransferOpen, setIsTransferOpen] = useState(false);
    const [transferItem, setTransferItem] = useState<BarStockItem | null>(null);
    const [transferSaving, setTransferSaving] = useState(false);
    const [transferError, setTransferError] = useState<string | null>(null);
    const [transferMode, setTransferMode] = useState<'STORE' | 'EXCHANGE'>('STORE');
    const [transferForm, setTransferForm] = useState<{ action: 'TRANSFER' | 'RETURN'; target_terminal: 'REGULAR' | 'VIP'; qty: string }>({
        action: 'TRANSFER',
        target_terminal: 'REGULAR',
        qty: '1'
    });
    const [exchangeForm, setExchangeForm] = useState<{ from_terminal: 'REGULAR' | 'VIP'; to_terminal: 'REGULAR' | 'VIP'; qty: string }>({
        from_terminal: 'REGULAR',
        to_terminal: 'VIP',
        qty: '1'
    });

    const [isStoreAdjustOpen, setIsStoreAdjustOpen] = useState(false);
    const [storeAdjustItem, setStoreAdjustItem] = useState<BarStockItem | null>(null);
    const [storeAdjustSaving, setStoreAdjustSaving] = useState(false);
    const [storeAdjustError, setStoreAdjustError] = useState<string | null>(null);
    const [storeAdjustForm, setStoreAdjustForm] = useState<{ direction: 'ADD' | 'DEDUCT'; qty: string; reason: string }>({
        direction: 'ADD',
        qty: '1',
        reason: ''
    });

    const [isBarItemOpen, setIsBarItemOpen] = useState(false);
    const [barItemSaving, setBarItemSaving] = useState(false);
    const [barItemError, setBarItemError] = useState<string | null>(null);
    const [barItemEditing, setBarItemEditing] = useState(false);
    const [barItemOriginalName, setBarItemOriginalName] = useState<string>('');
    const [barItemForm, setBarItemForm] = useState({
        name: '',
        category: '',
        purchase_price: '',
        sell_price_regular: '',
        sell_price_vip: ''
    });

    const formatNum = (v: any) => (Number(v || 0)).toLocaleString();
    const formatMoney = (v: any) => `Tsh ${formatNum(v)}`;

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.cashier}/stock/global-summary?startDate=${startDate}&endDate=${endDate}`);
            const result = await res.json();
            if (result.success) {
                setBarData(result.bar || []);
                setKitchenData(result.kitchen || []);
            } else {
                setError(result.error || 'Failed to load stock summary');
            }
        } catch (e) {
            console.error('Cashier stock summary fetch error:', e);
            setError('Cannot reach backend stock summary endpoint');
        } finally {
            setLoading(false);
        }
    };

    const handleStoreAdjust = async () => {
        if (!storeAdjustItem) return;

        const storeItemId = storeAdjustItem.store_item_id;
        if (!storeItemId) {
            setStoreAdjustError('Cannot update Store: missing Store item id for this product.');
            return;
        }

        const qty = Number(storeAdjustForm.qty);
        if (!Number.isFinite(qty) || qty <= 0) {
            setStoreAdjustError('Quantity must be a positive number.');
            return;
        }

        const adjustment = storeAdjustForm.direction === 'DEDUCT' ? -qty : qty;
        if (adjustment < 0 && qty > (storeAdjustItem.store_qty || 0)) {
            setStoreAdjustError(`Cannot deduct more than available in Store. Available: ${formatNum(storeAdjustItem.store_qty || 0)}`);
            return;
        }

        setStoreAdjustSaving(true);
        setStoreAdjustError(null);
        try {
            const r = await fetch(API_ENDPOINTS.store + `/items/${storeItemId}/adjust-stock`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    adjustment,
                    sender_name: 'CASHIER',
                    reason: storeAdjustForm.reason
                })
            });
            const d = await r.json();
            if (!d.success) {
                setStoreAdjustError(d.error || 'Store update failed');
                return;
            }
            setIsStoreAdjustOpen(false);
            setStoreAdjustItem(null);
            await fetchData();
        } catch (e) {
            console.error('Store adjust error:', e);
            setStoreAdjustError('Network error while updating Store stock.');
        } finally {
            setStoreAdjustSaving(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 3000000000000); // Refresh every 30 seconds
        return () => clearInterval(interval);
    }, [startDate, endDate]);

    const openTransfer = (item: BarStockItem) => {
        setTransferItem(item);
        setTransferError(null);
        setTransferMode('STORE');
        const defaultTerminal: 'REGULAR' | 'VIP' = terminalFilter === 'VIP' ? 'VIP' : 'REGULAR';
        setTransferForm({ action: 'TRANSFER', target_terminal: defaultTerminal, qty: '1' });
        const defaultFrom: 'REGULAR' | 'VIP' = terminalFilter === 'VIP' ? 'VIP' : 'REGULAR';
        const defaultTo: 'REGULAR' | 'VIP' = defaultFrom === 'REGULAR' ? 'VIP' : 'REGULAR';
        setExchangeForm({ from_terminal: defaultFrom, to_terminal: defaultTo, qty: '1' });
        setIsTransferOpen(true);
    };

    const openStoreAdjust = (item: BarStockItem) => {
        setStoreAdjustItem(item);
        setStoreAdjustError(null);
        setStoreAdjustForm({ direction: 'ADD', qty: '1', reason: '' });
        setIsStoreAdjustOpen(true);
    };

    const openBarItem = (item?: BarStockItem) => {
        setBarItemError(null);
        if (item) {
            setBarItemEditing(true);
            setBarItemOriginalName(item.item_name || '');
            setBarItemForm({
                name: item.item_name || '',
                category: '',
                purchase_price: String(item.buying_price ?? ''),
                sell_price_regular: String(item.price_reg ?? ''),
                sell_price_vip: String(item.price_vip ?? '')
            });
        } else {
            setBarItemEditing(false);
            setBarItemOriginalName('');
            setBarItemForm({ name: '', category: '', purchase_price: '', sell_price_regular: '', sell_price_vip: '' });
        }
        setIsBarItemOpen(true);
    };

    const handleSaveBarItem = async () => {
        const name = String(barItemForm.name || '').trim();
        if (!name) {
            setBarItemError('Item name is required.');
            return;
        }

        const sellReg = Number(barItemForm.sell_price_regular);
        if (!Number.isFinite(sellReg) || sellReg < 0) {
            setBarItemError('Regular sell price must be a valid number.');
            return;
        }

        const buy = barItemForm.purchase_price === '' ? 0 : Number(barItemForm.purchase_price);
        if (!Number.isFinite(buy) || buy < 0) {
            setBarItemError('Purchase price must be a valid number.');
            return;
        }

        const vip = barItemForm.sell_price_vip === '' ? sellReg : Number(barItemForm.sell_price_vip);
        if (!Number.isFinite(vip) || vip < 0) {
            setBarItemError('VIP sell price must be a valid number.');
            return;
        }

        setBarItemSaving(true);
        setBarItemError(null);
        try {
            const resp = await fetch(`${API_ENDPOINTS.cashier}/inventory/bar-item`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    original_name: barItemEditing ? barItemOriginalName : undefined,
                    name,
                    category: barItemForm.category,
                    purchase_price: buy,
                    sell_price_regular: sellReg,
                    sell_price_vip: vip
                })
            });
            const data = await resp.json();
            if (!data.success) {
                setBarItemError(data.error || 'Failed to save item');
                return;
            }
            setIsBarItemOpen(false);
            await fetchData();
        } catch (e) {
            console.error('Bar item save error:', e);
            setBarItemError('Network error while saving bar item.');
        } finally {
            setBarItemSaving(false);
        }
    };

    const handleTransfer = async () => {
        if (!transferItem) return;

        if (transferMode === 'EXCHANGE') {
            const qty = Number(exchangeForm.qty);
            if (!Number.isFinite(qty) || qty <= 0) {
                setTransferError('Quantity must be a positive number.');
                return;
            }

            const from = exchangeForm.from_terminal;
            const to = exchangeForm.to_terminal;
            if (from === to) {
                setTransferError('From and To terminals must be different.');
                return;
            }

            if (!transferItem.regular_item_id || !transferItem.vip_item_id) {
                setTransferError('Cannot exchange: item must exist in BOTH REGULAR and VIP terminals. Add it to the missing terminal first.');
                return;
            }

            const available = from === 'REGULAR' ? Number(transferItem.remaining_reg || 0) : Number(transferItem.remaining_vip || 0);
            if (qty > available) {
                setTransferError(`Not enough stock in ${from}. Available: ${formatNum(available)}`);
                return;
            }

            setTransferSaving(true);
            setTransferError(null);
            try {
                const r = await fetch(API_ENDPOINTS.cashier + '/stock/exchange', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        item_name: transferItem.item_name,
                        from_terminal: from,
                        to_terminal: to,
                        qty,
                        sender_name: 'CASHIER'
                    })
                });
                const d = await r.json();
                if (!d.success) {
                    setTransferError(d.error || 'Exchange failed');
                    return;
                }
                setIsTransferOpen(false);
                setTransferItem(null);
                await fetchData();
            } catch (e) {
                console.error('Exchange error:', e);
                setTransferError('Network error while exchanging stock.');
            } finally {
                setTransferSaving(false);
            }
            return;
        }

        const storeItemId = transferItem.store_item_id;
        if (!storeItemId) {
            setTransferError('Cannot transfer: missing Store item id for this product.');
            return;
        }

        const qty = Number(transferForm.qty);
        if (!Number.isFinite(qty) || qty <= 0) {
            setTransferError('Quantity must be a positive number.');
            return;
        }

        const targetItemId = transferForm.target_terminal === 'REGULAR' ? transferItem.regular_item_id : transferItem.vip_item_id;
        if (!targetItemId) {
            setTransferError(`Cannot transfer: target item id missing for ${transferForm.target_terminal}. Add this item to that terminal first.`);
            return;
        }

        if (transferForm.action === 'TRANSFER' && qty > Number(transferItem.store_qty || 0)) {
            setTransferError(`Not enough stock in Store. Available: ${formatNum(transferItem.store_qty || 0)}`);
            return;
        }

        setTransferSaving(true);
        setTransferError(null);
        try {
            const endpoint = transferForm.action === 'RETURN' ? '/transfer/return' : '/transfer';
            const r = await fetch(API_ENDPOINTS.store + endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    store_item_id: storeItemId,
                    target_terminal: transferForm.target_terminal,
                    target_item_id: targetItemId,
                    qty,
                    sender_name: 'CASHIER'
                })
            });
            const d = await r.json();
            if (!d.success) {
                setTransferError(d.error || 'Transfer failed');
                return;
            }
            setIsTransferOpen(false);
            setTransferItem(null);
            await fetchData();
        } catch (e) {
            console.error('Transfer error:', e);
            setTransferError('Network error while transferring stock.');
        } finally {
            setTransferSaving(false);
        }
    };

    const handleResetDrinkPrices = async () => {
        if (!window.confirm('Set purchase price to 0 for all drinks (BEVERAGES, SOFT DRINKS, JUICES, WATER, ENERGY DRINKS, BEER, SPIRITS, WINE, COCKTAILS, DRINKS)?')) return;
        setResettingPrices(true);
        try {
            const r = await fetch(API_ENDPOINTS.cashier + '/stock/reset-drink-prices', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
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

    const handleResetTerminalStock = async () => {
        if (!window.confirm('Reset all opening stock to 0? This will clear the opening stock values and start fresh. This action cannot be undone!')) return;
        setResettingStock(true);
        try {
            const r = await fetch(API_ENDPOINTS.cashier + '/stock/reset-opening-stock', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
            const d = await r.json();
            if (d.success) {
                alert(`Reset opening stock for ${d.updated} items. Opening stock will now start from 0.`);
                fetchData();
            } else {
                alert('Failed to reset opening stock: ' + (d.error || 'Unknown error'));
            }
        } catch (e) {
            console.error('Reset opening stock error:', e);
            alert('Network error while resetting opening stock.');
        } finally {
            setResettingStock(false);
        }
    };

    const kitchenMetrics = (i: KitchenStockItem) => {
        if (kitchenTerminalFilter === 'REGULAR') {
            return {
                sold: i.sold_reg || 0,
                amount: i.amount_reg || 0,
                cost: i.cost_reg || 0,
                profit: i.profit_reg || 0
            };
        }
        if (kitchenTerminalFilter === 'VIP') {
            return {
                sold: i.sold_vip || 0,
                amount: i.amount_vip || 0,
                cost: i.cost_vip || 0,
                profit: i.profit_vip || 0
            };
        }
        return {
            sold: i.sold || 0,
            amount: i.amount || 0,
            cost: i.cost || 0,
            profit: i.profit || 0
        };
    };

    const filteredBar = useMemo(() => {
        return barData.filter((i) => {
            const matches = i.item_name.toLowerCase().includes(searchTerm.toLowerCase());
            if (!matches) return false;

            if (showHiddenBar) return true;

            const regAvail = i.reg_is_available === undefined || i.reg_is_available === null ? 1 : (Number(i.reg_is_available) ? 1 : 0);
            const vipAvail = i.vip_is_available === undefined || i.vip_is_available === null ? 1 : (Number(i.vip_is_available) ? 1 : 0);
            if (terminalFilter === 'REGULAR') return regAvail === 1;
            if (terminalFilter === 'VIP') return vipAvail === 1;
            return regAvail === 1 || vipAvail === 1;
        });
    }, [barData, searchTerm, showHiddenBar, terminalFilter]);

    const toggleBarAvailability = async (item: BarStockItem) => {
        const regAvail = item.reg_is_available === undefined || item.reg_is_available === null ? 1 : (Number(item.reg_is_available) ? 1 : 0);
        const vipAvail = item.vip_is_available === undefined || item.vip_is_available === null ? 1 : (Number(item.vip_is_available) ? 1 : 0);
        const current = regAvail === 1 || vipAvail === 1 ? 1 : 0;
        const next = current ? 0 : 1;

        setBarAvailabilitySaving(item.item_name);
        try {
            const resp = await fetch(`${API_ENDPOINTS.cashier}/inventory/bar-item/availability`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: item.item_name, is_available: next })
            });
            const result = await resp.json();
            if (!result.success) {
                alert(result.error || 'Failed to update availability');
                return;
            }
            await fetchData();
        } catch (e) {
            console.error('Toggle bar availability error:', e);
            alert('Network error while updating availability.');
        } finally {
            setBarAvailabilitySaving(null);
        }
    };

    const filteredKitchen = useMemo(() => {
        return kitchenData.filter((i) => {
            const matches = i.item_name.toLowerCase().includes(searchTerm.toLowerCase());
            if (!matches) return false;
            if (kitchenTerminalFilter === 'REGULAR') return (i.sold_reg || 0) > 0;
            if (kitchenTerminalFilter === 'VIP') return (i.sold_vip || 0) > 0;
            return true;
        });
    }, [kitchenData, searchTerm, kitchenTerminalFilter]);

    const barTotals = useMemo(() => {
        return filteredBar.reduce(
            (acc, i) => {
                acc.storeQty += i.store_qty || 0;
                acc.sold += (i.sold_reg || 0) + (i.sold_vip || 0);
                acc.revenue += (i.revenue_reg || 0) + (i.revenue_vip || 0);
                acc.profit += (i.profit_reg || 0) + (i.profit_vip || 0);
                acc.stockValue += (i.store_qty || 0) * (i.buying_price || 0);
                return acc;
            },
            { storeQty: 0, sold: 0, revenue: 0, profit: 0, stockValue: 0 }
        );
    }, [filteredBar]);

    const barTotalsByTerminal = useMemo(() => {
        return filteredBar.reduce(
            (acc, i) => {
                acc.openReg += i.open_reg || 0;
                acc.transferReg += i.transfer_reg || 0;
                acc.exchangeReg += i.exchange_reg || 0;
                acc.totalReg += i.total_reg_qty || 0;
                acc.soldReg += i.sold_reg || 0;
                acc.revenueReg += i.revenue_reg || 0;
                acc.costReg += i.cost_reg || 0;
                acc.profitReg += i.profit_reg || 0;
                acc.remainingReg += i.remaining_reg || 0;

                acc.openVip += i.open_vip || 0;
                acc.transferVip += i.transfer_vip || 0;
                acc.exchangeVip += i.exchange_vip || 0;
                acc.totalVip += i.total_vip_qty || 0;
                acc.soldVip += i.sold_vip || 0;
                acc.revenueVip += i.revenue_vip || 0;
                acc.costVip += i.cost_vip || 0;
                acc.profitVip += i.profit_vip || 0;
                acc.remainingVip += i.remaining_vip || 0;

                return acc;
            },
            {
                openReg: 0,
                transferReg: 0,
                exchangeReg: 0,
                totalReg: 0,
                soldReg: 0,
                revenueReg: 0,
                costReg: 0,
                profitReg: 0,
                remainingReg: 0,
                openVip: 0,
                transferVip: 0,
                exchangeVip: 0,
                totalVip: 0,
                soldVip: 0,
                revenueVip: 0,
                costVip: 0,
                profitVip: 0,
                remainingVip: 0
            }
        );
    }, [filteredBar]);

    const kitchenTotals = useMemo(() => {
        return filteredKitchen.reduce(
            (acc, i) => {
                const m = kitchenMetrics(i);
                acc.sold += m.sold;
                acc.revenue += m.amount;
                acc.cost += m.cost;
                acc.profit += m.profit;
                return acc;
            },
            { sold: 0, revenue: 0, cost: 0, profit: 0 }
        );
    }, [filteredKitchen, kitchenTerminalFilter]);

    const barMetrics = (item: BarStockItem, filter: 'BOTH' | 'REGULAR' | 'VIP') => {
        if (filter === 'REGULAR') {
            return {
                sold: Number(item.sold_reg || 0),
                revenue: Number(item.revenue_reg || 0),
                profit: Number(item.profit_reg || 0),
                remaining: Number(item.remaining_reg || 0)
            };
        }
        if (filter === 'VIP') {
            return {
                sold: Number(item.sold_vip || 0),
                revenue: Number(item.revenue_vip || 0),
                profit: Number(item.profit_vip || 0),
                remaining: Number(item.remaining_vip || 0)
            };
        }
        return {
            sold: Number(item.sold_reg || 0) + Number(item.sold_vip || 0),
            revenue: Number(item.revenue_reg || 0) + Number(item.revenue_vip || 0),
            profit: Number(item.profit_reg || 0) + Number(item.profit_vip || 0),
            remaining: Number(item.remaining_reg || 0) + Number(item.remaining_vip || 0)
        };
    };

    const openEditFood = (item: KitchenStockItem) => {
        setSelectedFood(item);
        setEditFoodError(null);
        setEditFoodForm({
            name: item.item_name,
            purchase_price: String(item.purchase_price || 0),
            sell_price_regular: String(item.price_regular || 0),
            sell_price_vip: String(item.price_vip || 0),
            is_available: !!item.is_available
        });
        setIsEditFoodOpen(true);
    };

    const handleUpdateFood = async () => {
        if (!selectedFood) return;

        const name = String(editFoodForm.name || '').trim();
        const buy = editFoodForm.purchase_price.trim() === '' ? 0 : Number(editFoodForm.purchase_price);
        const sellReg = Number(editFoodForm.sell_price_regular);
        const sellVip = editFoodForm.sell_price_vip.trim() === '' ? 0 : Number(editFoodForm.sell_price_vip);

        if (!name) {
            setEditFoodError('Food name is required');
            return;
        }
        if (!Number.isFinite(buy) || buy < 0) {
            setEditFoodError('Purchase price must be a valid number');
            return;
        }
        if (!Number.isFinite(sellReg) || sellReg <= 0) {
            setEditFoodError('Regular selling price must be a positive number');
            return;
        }
        if (!Number.isFinite(sellVip) || sellVip < 0) {
            setEditFoodError('VIP selling price must be a valid number');
            return;
        }

        setEditFoodSaving(true);
        setEditFoodError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.cashier}/foods/${selectedFood.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    purchase_price: buy,
                    sell_price_regular: sellReg,
                    sell_price_vip: sellVip,
                    is_available: editFoodForm.is_available ? 1 : 0
                })
            });
            const result = await res.json();
            if (!result.success) {
                setEditFoodError(result.error || 'Failed to update food');
                return;
            }
            setIsEditFoodOpen(false);
            setSelectedFood(null);
            await fetchData();
        } catch (e) {
            console.error('Update food error:', e);
            setEditFoodError('Cannot reach backend food update endpoint');
        } finally {
            setEditFoodSaving(false);
        }
    };

    const handleCreateFood = async () => {
        const name = addFoodName.trim();
        if (!name) {
            setAddFoodError('Food name is required');
            return;
        }

        const buy = addFoodPurchasePrice.trim() === '' ? 0 : Number(addFoodPurchasePrice);
        const sellReg = Number(addFoodSellPrice);
        const sellVip = addFoodVipSellPrice.trim() === '' ? 0 : Number(addFoodVipSellPrice);

        if (!Number.isFinite(buy) || buy < 0) {
            setAddFoodError('Purchase price must be a valid number');
            return;
        }
        if (!Number.isFinite(sellReg) || sellReg <= 0) {
            setAddFoodError('Regular selling price must be a positive number');
            return;
        }
        if (!Number.isFinite(sellVip) || sellVip < 0) {
            setAddFoodError('VIP selling price must be a valid number');
            return;
        }

        setAddFoodSaving(true);
        setAddFoodError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.cashier}/foods`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    purchase_price: buy,
                    sell_price_regular: sellReg,
                    sell_price_vip: sellVip
                })
            });
            const result = await res.json();
            if (!result.success) {
                setAddFoodError(result.error || 'Failed to create food');
                return;
            }
            setIsAddFoodOpen(false);
            setAddFoodName('');
            setAddFoodPurchasePrice('');
            setAddFoodSellPrice('');
            setAddFoodVipSellPrice('');
            await fetchData();
        } catch (e) {
            console.error('Create food error:', e);
            setAddFoodError('Cannot reach backend food create endpoint');
        } finally {
            setAddFoodSaving(false);
        }
    };

    const handleExportPDF = async () => {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua);

        // Important for iOS / some mobile browsers: opening a new tab after awaits may be blocked.
        // So we pre-open it immediately on click (user gesture), then set its URL once the PDF is ready.
        const iosWindow = isIOS ? window.open('', '_blank') : null;

        const title = view === 'BAR' ? 'Cashier Bar Stock Report' : 'Cashier Kitchen Stock Report';
        const generatedAt = new Date().toLocaleString();
        const filterLabel = view === 'BAR' ? terminalFilter : kitchenTerminalFilter;

        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
        doc.setFontSize(12);
        doc.text(title, 40, 36);
        doc.setFontSize(9);
        doc.text(`Period: ${startDate} to ${endDate}`, 40, 52);
        doc.text(`Filter: ${filterLabel}   Generated: ${generatedAt}`, 40, 66);

        const makeNum = (v: any) => (Number(v || 0)).toLocaleString();
        const makeMoney = (v: any) => `Tsh ${makeNum(v)}`;

        const toDateStr = (d: Date) => {
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}`;
        };
        const addDays = (d: Date, days: number) => {
            const nd = new Date(d);
            nd.setDate(nd.getDate() + days);
            return nd;
        };
        const parseDate = (s: string) => new Date(`${s}T00:00:00`);

        const start = parseDate(startDate);
        const end = parseDate(endDate);
        const durationDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / (24 * 3600 * 1000)) + 1);
        const prevEnd = addDays(start, -1);
        const prevStart = addDays(prevEnd, -(durationDays - 1));
        const prevStartDate = toDateStr(prevStart);
        const prevEndDate = toDateStr(prevEnd);

        let prevBar: BarStockItem[] = [];
        let prevKitchen: KitchenStockItem[] = [];
        try {
            const prevRes = await fetch(`${API_ENDPOINTS.cashier}/stock/global-summary?startDate=${prevStartDate}&endDate=${prevEndDate}`);
            const prevResult = await prevRes.json();
            if (prevResult?.success) {
                prevBar = prevResult.bar || [];
                prevKitchen = prevResult.kitchen || [];
            }
        } catch (e) {
            console.warn('Previous period fetch failed:', e);
        }

        type DailyPoint = { date: string; value: number };

        const getDateList = (startStr: string, endStr: string) => {
            const s = parseDate(startStr);
            const e = parseDate(endStr);
            const n = Math.max(1, Math.floor((e.getTime() - s.getTime()) / (24 * 3600 * 1000)) + 1);
            const out: string[] = [];
            for (let i = 0; i < n; i++) {
                out.push(toDateStr(addDays(s, i)));
            }
            return out;
        };

        const safeFetchJson = async (url: string) => {
            try {
                const r = await fetch(url);
                return await r.json();
            } catch {
                return null;
            }
        };

        const sumRevenueFor = (summary: any) => {
            if (!summary?.success) return 0;
            if (view === 'BAR') {
                const items: BarStockItem[] = summary.bar || [];
                return items.reduce((acc, it) => acc + barMetricsForFilter(it, terminalFilter).revenue, 0);
            }
            const items: KitchenStockItem[] = summary.kitchen || [];
            return items.reduce((acc, it) => acc + kitchenMetricsForFilter(it, kitchenTerminalFilter).revenue, 0);
        };

        const buildDailySeries = async (startStr: string, endStr: string): Promise<DailyPoint[]> => {
            const dates = getDateList(startStr, endStr);
            const maxPoints = 14;
            const step = dates.length <= maxPoints ? 1 : Math.ceil(dates.length / maxPoints);
            const sampled = dates.filter((_, idx) => idx % step === 0);

            const series: DailyPoint[] = [];
            for (const d of sampled) {
                const u = `${API_ENDPOINTS.cashier}/stock/global-summary?startDate=${d}&endDate=${d}`;
                const j = await safeFetchJson(u);
                series.push({ date: d, value: sumRevenueFor(j) });
            }
            return series;
        };

        const buildTeamStats = async () => {
            const terminalParam = view === 'BAR'
                ? (terminalFilter === 'BOTH' ? 'ALL' : terminalFilter)
                : (kitchenTerminalFilter === 'BOTH' ? 'ALL' : kitchenTerminalFilter);

            const u = `${API_ENDPOINTS.cashier}/v2/daily-sheet?startDate=${startDate}&endDate=${endDate}&terminal=${terminalParam}&actionType=all`;
            const j = await safeFetchJson(u);
            const records = (j?.success ? (j.records || []) : []) as any[];

            const byWaiter = new Map<string, { waiter: string; bills: number; revenue: number; collectedBills: number; collectedRevenue: number }>();
            for (const r of records) {
                const waiter = String(r.waiter_name || 'UNKNOWN').trim() || 'UNKNOWN';
                const amount = Number(r.total_line || 0);
                const collected = Number(r.collected || 0) === 1;
                const prev = byWaiter.get(waiter) || { waiter, bills: 0, revenue: 0, collectedBills: 0, collectedRevenue: 0 };
                prev.bills += 1;
                prev.revenue += amount;
                if (collected) {
                    prev.collectedBills += 1;
                    prev.collectedRevenue += amount;
                }
                byWaiter.set(waiter, prev);
            }

            const list = Array.from(byWaiter.values()).sort((a, b) => b.revenue - a.revenue);
            const totals = list.reduce(
                (acc, w) => {
                    acc.bills += w.bills;
                    acc.revenue += w.revenue;
                    acc.collectedBills += w.collectedBills;
                    acc.collectedRevenue += w.collectedRevenue;
                    return acc;
                },
                { bills: 0, revenue: 0, collectedBills: 0, collectedRevenue: 0 }
            );

            return { totals, top: list.slice(0, 3) };
        };

        const drawLineChart = (opts: {
            x: number;
            y: number;
            w: number;
            h: number;
            title: string;
            seriesA: DailyPoint[];
            seriesB?: DailyPoint[];
        }) => {
            const { x, y, w, h, title, seriesA, seriesB } = opts;
            const pad = 28;
            const ix = x + pad;
            const iy = y + pad;
            const iw = w - pad * 2;
            const ih = h - pad * 2;

            const all = [...seriesA, ...(seriesB || [])];
            const max = Math.max(1, ...all.map(p => Number(p.value || 0)));

            doc.setDrawColor(209, 213, 219);
            doc.rect(x, y, w, h);
            doc.setFontSize(10);
            doc.text(title, x + 10, y + 16);

            doc.setDrawColor(229, 231, 235);
            doc.line(ix, iy + ih, ix + iw, iy + ih);
            doc.line(ix, iy, ix, iy + ih);

            const toX = (idx: number, n: number) => ix + (n <= 1 ? 0 : (idx / (n - 1)) * iw);
            const toY = (val: number) => iy + ih - (val / max) * ih;

            const drawSeries = (s: DailyPoint[], rgb: [number, number, number]) => {
                if (!s.length) return;
                doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
                doc.setLineWidth(1.5);
                for (let i = 1; i < s.length; i++) {
                    const x1 = toX(i - 1, s.length);
                    const y1 = toY(Number(s[i - 1].value || 0));
                    const x2 = toX(i, s.length);
                    const y2 = toY(Number(s[i].value || 0));
                    doc.line(x1, y1, x2, y2);
                }
                doc.setFillColor(rgb[0], rgb[1], rgb[2]);
                for (let i = 0; i < s.length; i++) {
                    const cx = toX(i, s.length);
                    const cy = toY(Number(s[i].value || 0));
                    doc.circle(cx, cy, 2, 'F');
                }
                doc.setLineWidth(1);
            };

            drawSeries(seriesA, [13, 148, 136]);
            if (seriesB && seriesB.length) {
                drawSeries(seriesB, [124, 58, 237]);
            }

            doc.setFontSize(8);
            doc.setTextColor(107, 114, 128);
            const labels = seriesA.map(p => p.date.slice(5));
            const lastIdx = labels.length - 1;
            if (labels.length) {
                doc.text(labels[0], ix, iy + ih + 14);
                if (lastIdx > 0) {
                    doc.text(labels[lastIdx], ix + iw - doc.getTextWidth(labels[lastIdx]), iy + ih + 14);
                }
            }

            doc.setTextColor(0, 0, 0);
            doc.setFillColor(13, 148, 136);
            doc.rect(x + 12, y + h - 18, 10, 10, 'F');
            doc.setFontSize(8);
            doc.text('Current', x + 26, y + h - 10);
            if (seriesB && seriesB.length) {
                doc.setFillColor(124, 58, 237);
                doc.rect(x + 70, y + h - 18, 10, 10, 'F');
                doc.text('Previous', x + 84, y + h - 10);
            }
        };

        const barMetricsForFilter = (item: BarStockItem, filter: 'BOTH' | 'REGULAR' | 'VIP') => {
            if (filter === 'REGULAR') {
                return {
                    sold: Number(item.sold_reg || 0),
                    revenue: Number(item.revenue_reg || 0),
                    cost: Number(item.cost_reg || 0),
                    profit: Number(item.profit_reg || 0),
                    remaining: Number(item.remaining_reg || 0)
                };
            }
            if (filter === 'VIP') {
                return {
                    sold: Number(item.sold_vip || 0),
                    revenue: Number(item.revenue_vip || 0),
                    cost: Number(item.cost_vip || 0),
                    profit: Number(item.profit_vip || 0),
                    remaining: Number(item.remaining_vip || 0)
                };
            }
            return {
                sold: Number(item.sold_reg || 0) + Number(item.sold_vip || 0),
                revenue: Number(item.revenue_reg || 0) + Number(item.revenue_vip || 0),
                cost: Number(item.cost_reg || 0) + Number(item.cost_vip || 0),
                profit: Number(item.profit_reg || 0) + Number(item.profit_vip || 0),
                remaining: Number(item.remaining_reg || 0) + Number(item.remaining_vip || 0)
            };
        };

        const kitchenMetricsForFilter = (item: KitchenStockItem, filter: 'BOTH' | 'REGULAR' | 'VIP') => {
            if (filter === 'REGULAR') {
                return {
                    sold: Number(item.sold_reg || 0),
                    revenue: Number(item.amount_reg || 0),
                    cost: Number(item.cost_reg || 0),
                    profit: Number(item.profit_reg || 0)
                };
            }
            if (filter === 'VIP') {
                return {
                    sold: Number(item.sold_vip || 0),
                    revenue: Number(item.amount_vip || 0),
                    cost: Number(item.cost_vip || 0),
                    profit: Number(item.profit_vip || 0)
                };
            }
            return {
                sold: Number(item.sold || 0),
                revenue: Number(item.amount || 0),
                cost: Number(item.cost || 0),
                profit: Number(item.profit || 0)
            };
        };

        const pct = (current: number, previous: number) => {
            if (!Number.isFinite(current) || !Number.isFinite(previous)) return 0;
            if (previous === 0) return current === 0 ? 0 : 100;
            return ((current - previous) / Math.abs(previous)) * 100;
        };

        const formatPct = (p: number) => {
            const sign = p > 0 ? '+' : '';
            return `${sign}${p.toFixed(1)}%`;
        };

        const addTextBlock = (text: string, y: number) => {
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const maxWidth = pageWidth - 80;
            const lines = doc.splitTextToSize(text, maxWidth);
            const lineHeight = 12;
            const needed = lines.length * lineHeight;
            let cursorY = y;

            if (cursorY + needed > pageHeight - 40) {
                doc.addPage();
                cursorY = 40;
            }

            doc.text(lines, 40, cursorY);
            return cursorY + needed;
        };

        const drawSectionHeader = (label: string, y: number, rgb: [number, number, number]) => {
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(rgb[0], rgb[1], rgb[2]);
            doc.rect(40, y, pageWidth - 80, 26, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(11);
            doc.text(label, 52, y + 17);
            doc.setTextColor(0, 0, 0);
            return y + 34;
        };

        if (view === 'BAR') {
            const cols: string[] = ['Item', 'Store Qty', 'Buy @', 'Sell (Reg)', 'Sell (VIP)'];
            if (terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') {
                cols.push('Reg Open', 'Reg Trans', 'Reg Exch', 'Reg Total', 'Reg Sold', 'Reg Rev', 'Reg Cost', 'Reg Profit', 'Reg Rem');
            }
            if (terminalFilter === 'BOTH' || terminalFilter === 'VIP') {
                cols.push('VIP Open', 'VIP Trans', 'VIP Exch', 'VIP Total', 'VIP Sold', 'VIP Rev', 'VIP Cost', 'VIP Profit', 'VIP Rem');
            }

            const rows = filteredBar.map((i) => {
                const r: (string | number)[] = [
                    i.item_name,
                    makeNum(i.store_qty),
                    makeNum(i.buying_price),
                    makeNum(i.price_reg),
                    makeNum(i.price_vip)
                ];

                if (terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') {
                    r.push(
                        makeNum(i.open_reg),
                        makeNum(i.transfer_reg),
                        makeNum(i.exchange_reg || 0),
                        makeNum(i.total_reg_qty),
                        makeNum(i.sold_reg),
                        makeNum(i.revenue_reg),
                        makeNum(i.cost_reg),
                        makeNum(i.profit_reg),
                        makeNum(i.remaining_reg)
                    );
                }
                if (terminalFilter === 'BOTH' || terminalFilter === 'VIP') {
                    r.push(
                        makeNum(i.open_vip),
                        makeNum(i.transfer_vip),
                        makeNum(i.exchange_vip || 0),
                        makeNum(i.total_vip_qty),
                        makeNum(i.sold_vip),
                        makeNum(i.revenue_vip),
                        makeNum(i.cost_vip),
                        makeNum(i.profit_vip),
                        makeNum(i.remaining_vip)
                    );
                }
                return r;
            });

            const avgBuy = barTotals.storeQty > 0 ? Math.round(barTotals.stockValue / barTotals.storeQty) : 0;
            const totalsRow: (string | number)[] = ['TOTAL', makeNum(barTotals.storeQty), makeNum(avgBuy), '', ''];
            if (terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') {
                totalsRow.push(
                    makeNum(barTotalsByTerminal.openReg),
                    makeNum(barTotalsByTerminal.transferReg),
                    makeNum(barTotalsByTerminal.exchangeReg),
                    makeNum(barTotalsByTerminal.totalReg),
                    makeNum(barTotalsByTerminal.soldReg),
                    makeNum(barTotalsByTerminal.revenueReg),
                    makeNum(barTotalsByTerminal.costReg),
                    makeNum(barTotalsByTerminal.profitReg),
                    makeNum(barTotalsByTerminal.remainingReg)
                );
            }
            if (terminalFilter === 'BOTH' || terminalFilter === 'VIP') {
                totalsRow.push(
                    makeNum(barTotalsByTerminal.openVip),
                    makeNum(barTotalsByTerminal.transferVip),
                    makeNum(barTotalsByTerminal.exchangeVip),
                    makeNum(barTotalsByTerminal.totalVip),
                    makeNum(barTotalsByTerminal.soldVip),
                    makeNum(barTotalsByTerminal.revenueVip),
                    makeNum(barTotalsByTerminal.costVip),
                    makeNum(barTotalsByTerminal.profitVip),
                    makeNum(barTotalsByTerminal.remainingVip)
                );
            }
            totalsRow.push('—');

            const totalTitleRow = [
                {
                    content: `TOTAL SUMMARY (Stock Value: ${makeMoney(barTotals.stockValue)})`,
                    colSpan: cols.length,
                    styles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold', halign: 'left' }
                }
            ];

            autoTable(doc, {
                startY: 84,
                head: [cols],
                body: rows,
                foot: [totalTitleRow as any, totalsRow as any],
                showFoot: 'lastPage',
                styles: { fontSize: 7, cellPadding: 3 },
                headStyles: { fillColor: [17, 24, 39], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index > 0) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index > 0) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'foot' && data.column.index > 0) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            const currentItems = barData || [];
            const prevByName = new Map<string, BarStockItem>((prevBar || []).map((p) => [p.item_name, p]));
            const totalsNow = currentItems.reduce(
                (acc, it) => {
                    const m = barMetricsForFilter(it, terminalFilter);
                    acc.sold += m.sold;
                    acc.revenue += m.revenue;
                    acc.cost += m.cost;
                    acc.profit += m.profit;
                    return acc;
                },
                { sold: 0, revenue: 0, cost: 0, profit: 0 }
            );
            const totalsPrev = (prevBar || []).reduce(
                (acc, it) => {
                    const m = barMetricsForFilter(it, terminalFilter);
                    acc.sold += m.sold;
                    acc.revenue += m.revenue;
                    acc.cost += m.cost;
                    acc.profit += m.profit;
                    return acc;
                },
                { sold: 0, revenue: 0, cost: 0, profit: 0 }
            );

            const topItems = currentItems
                .map((it) => {
                    const m = barMetricsForFilter(it, terminalFilter);
                    const prev = prevByName.get(it.item_name);
                    const pm = prev ? barMetricsForFilter(prev, terminalFilter) : { sold: 0, revenue: 0, cost: 0, profit: 0, remaining: 0 };
                    return {
                        name: it.item_name,
                        sold: m.sold,
                        revenue: m.revenue,
                        profit: m.profit,
                        remaining: m.remaining,
                        soldPct: pct(m.sold, pm.sold),
                        revPct: pct(m.revenue, pm.revenue),
                        profitPct: pct(m.profit, pm.profit)
                    };
                })
                .sort((a, b) => b.revenue - a.revenue)
                .slice(0, 5);

            const restock = currentItems
                .map((it) => {
                    const m = barMetricsForFilter(it, terminalFilter);
                    return { name: it.item_name, sold: m.sold, remaining: m.remaining };
                })
                .filter((x) => x.sold > 0)
                .sort((a, b) => (a.remaining - b.remaining) || (b.sold - a.sold))
                .slice(0, 5);

            const marginNow = totalsNow.revenue > 0 ? (totalsNow.profit / totalsNow.revenue) * 100 : 0;
            const marginPrev = totalsPrev.revenue > 0 ? (totalsPrev.profit / totalsPrev.revenue) * 100 : 0;

            const insight = [
                `AI Insights — BAR`,
                `Period: ${startDate} to ${endDate}`,
                `Previous: ${prevStartDate} to ${prevEndDate}`,
                `Terminal: ${terminalFilter}`
            ].join('\n');

            doc.addPage();
            let y = 40;

            y = drawSectionHeader('INSIGHTS REPORT — SALES • STOCK • TEAM', y, [13, 148, 136]);
            doc.setFontSize(9);
            y = addTextBlock(insight, y);

            const team = await buildTeamStats();
            const pageWidth = doc.internal.pageSize.getWidth();
            y = y + 6;

            const kpiRows = [
                ['Qty Sold', makeNum(totalsNow.sold), makeNum(totalsPrev.sold), formatPct(pct(totalsNow.sold, totalsPrev.sold))],
                ['Revenue', makeMoney(totalsNow.revenue), makeMoney(totalsPrev.revenue), formatPct(pct(totalsNow.revenue, totalsPrev.revenue))],
                ['Profit', makeMoney(totalsNow.profit), makeMoney(totalsPrev.profit), formatPct(pct(totalsNow.profit, totalsPrev.profit))],
                ['Profit Margin', `${marginNow.toFixed(1)}%`, `${marginPrev.toFixed(1)}%`, formatPct(marginNow - marginPrev)]
            ];

            autoTable(doc, {
                startY: y + 8,
                head: [['Metric', 'Current', 'Previous', 'Change']],
                body: kpiRows,
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [13, 148, 136], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            const afterKpi = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : y + 120;

            const pageHeight = doc.internal.pageSize.getHeight();
            let congratsY = afterKpi;
            if (congratsY + 60 > pageHeight - 40) {
                doc.addPage();
                congratsY = 40;
            }

            const winners = team.top;
            const congratsLines = winners.length
                ? [
                    'Congratulations to the Top Performers!',
                    ...winners.map((w, idx) => `${idx + 1}. ${w.waiter}`)
                ]
                : ['No team performance data for this period.'];

            doc.setFillColor(240, 253, 250);
            doc.rect(40, congratsY, pageWidth - 80, 52, 'F');
            doc.setTextColor(13, 148, 136);
            doc.setFontSize(10);
            doc.text('TEAM HIGHLIGHT', 52, congratsY + 18);
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(9);
            doc.text(doc.splitTextToSize(congratsLines.join('\n'), pageWidth - 104), 52, congratsY + 34);

            const afterTeam = congratsY + 62;

            autoTable(doc, {
                startY: afterTeam,
                head: [['Top Products', 'Revenue', 'Δ Revenue', 'Profit', 'Δ Profit']],
                body: topItems.map((t) => [t.name, makeMoney(t.revenue), formatPct(t.revPct), makeMoney(t.profit), formatPct(t.profitPct)]),
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [17, 24, 39], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            let afterTop = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : afterKpi + 120;

            const riskItems = currentItems
                .map((it) => {
                    const m = barMetricsForFilter(it, terminalFilter);
                    const margin = m.revenue > 0 ? (m.profit / m.revenue) * 100 : 0;
                    return { name: it.item_name, revenue: m.revenue, profit: m.profit, margin };
                })
                .filter((x) => x.revenue > 0 && (x.profit < 0 || x.margin < 15))
                .sort((a, b) => (a.margin - b.margin) || (a.profit - b.profit))
                .slice(0, 8);

            if (riskItems.length) {
                afterTop = drawSectionHeader('ALERT — LOW MARGIN / LOSS', afterTop, [220, 38, 38]);
                autoTable(doc, {
                    startY: afterTop + 6,
                    head: [['Item', 'Revenue', 'Profit', 'Margin']],
                    body: riskItems.map((r) => [r.name, makeMoney(r.revenue), makeMoney(r.profit), `${r.margin.toFixed(1)}%`]),
                    styles: { fontSize: 8, cellPadding: 4 },
                    headStyles: { fillColor: [220, 38, 38], textColor: 255 },
                    didParseCell: (data: any) => {
                        if (data.section === 'body' && data.column.index >= 1) {
                            data.cell.styles.halign = 'right';
                        }
                        if (data.section === 'head' && data.column.index >= 1) {
                            data.cell.styles.halign = 'right';
                        }
                    }
                });
                afterTop = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : afterTop + 120;
            }

            const recTitle = 'Decision Recommendations';
            const recLines = restock.length
                ? [
                    'Priority: restock products that are selling fast but have low remaining quantity.',
                    ...restock.map((r) => `- ${r.name}: remaining ${makeNum(r.remaining)}, sold ${makeNum(r.sold)} (restock soon)`)
                ]
                : ['No urgent restock recommendations for this period.'];

            let recY = afterTop;
            if (recY + 90 > pageHeight - 40) {
                doc.addPage();
                recY = 40;
            }
            doc.setFillColor(240, 253, 250);
            doc.rect(40, recY, pageWidth - 80, 78, 'F');
            doc.setTextColor(13, 148, 136);
            doc.setFontSize(10);
            doc.text(recTitle, 52, recY + 18);
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(9);
            doc.text(doc.splitTextToSize(recLines.join('\n'), pageWidth - 104), 52, recY + 34);
        } else {
            const kitchenExportMetrics = (item: KitchenStockItem) => {
                if (kitchenTerminalFilter === 'REGULAR') {
                    return { sold: item.sold_reg || 0, amount: item.amount_reg || 0, cost: item.cost_reg || 0, profit: item.profit_reg || 0 };
                }
                if (kitchenTerminalFilter === 'VIP') {
                    return { sold: item.sold_vip || 0, amount: item.amount_vip || 0, cost: item.cost_vip || 0, profit: item.profit_vip || 0 };
                }
                return { sold: item.sold || 0, amount: item.amount || 0, cost: item.cost || 0, profit: item.profit || 0 };
            };

            const cols = ['Item Name', 'Available', 'Buy @', 'Sell (Reg)', 'Sell (VIP)', 'Qty Sold', 'Revenue', 'Cost', 'Profit'];
            const rows = filteredKitchen.map((i) => {
                const m = kitchenExportMetrics(i);
                return [
                    i.item_name,
                    i.is_available ? 'YES' : 'NO',
                    makeNum(i.purchase_price),
                    makeNum(i.price_regular),
                    makeNum(i.price_vip),
                    makeNum(m.sold),
                    makeNum(m.amount),
                    makeNum(m.cost),
                    makeNum(m.profit)
                ];
            });

            const totalsRow: (string | number)[] = [
                'TOTAL',
                '',
                '',
                '',
                '',
                makeNum(kitchenTotals.sold),
                makeNum(kitchenTotals.revenue),
                makeNum(kitchenTotals.cost),
                makeNum(kitchenTotals.profit)
            ];

            const totalTitleRow = [
                {
                    content: 'TOTAL SUMMARY',
                    colSpan: cols.length,
                    styles: { fillColor: [255, 247, 237], textColor: [124, 45, 18], fontStyle: 'bold', halign: 'left' }
                }
            ];

            autoTable(doc, {
                startY: 84,
                head: [cols],
                body: rows,
                foot: [totalTitleRow as any, totalsRow as any],
                showFoot: 'lastPage',
                styles: { fontSize: 8, cellPadding: 3 },
                headStyles: { fillColor: [234, 88, 12], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 2) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index >= 2) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'foot' && data.column.index >= 2) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            const currentItems = kitchenData || [];
            const prevByName = new Map<string, KitchenStockItem>((prevKitchen || []).map((p) => [p.item_name, p]));
            const totalsNow = currentItems.reduce(
                (acc, it) => {
                    const m = kitchenMetricsForFilter(it, kitchenTerminalFilter);
                    acc.sold += m.sold;
                    acc.revenue += m.revenue;
                    acc.cost += m.cost;
                    acc.profit += m.profit;
                    return acc;
                },
                { sold: 0, revenue: 0, cost: 0, profit: 0 }
            );
            const totalsPrev = (prevKitchen || []).reduce(
                (acc, it) => {
                    const m = kitchenMetricsForFilter(it, kitchenTerminalFilter);
                    acc.sold += m.sold;
                    acc.revenue += m.revenue;
                    acc.cost += m.cost;
                    acc.profit += m.profit;
                    return acc;
                },
                { sold: 0, revenue: 0, cost: 0, profit: 0 }
            );

            const topItems = currentItems
                .map((it) => {
                    const m = kitchenMetricsForFilter(it, kitchenTerminalFilter);
                    const prev = prevByName.get(it.item_name);
                    const pm = prev ? kitchenMetricsForFilter(prev, kitchenTerminalFilter) : { sold: 0, revenue: 0, cost: 0, profit: 0 };
                    return {
                        name: it.item_name,
                        available: !!it.is_available,
                        sold: m.sold,
                        revenue: m.revenue,
                        profit: m.profit,
                        soldPct: pct(m.sold, pm.sold),
                        revPct: pct(m.revenue, pm.revenue),
                        profitPct: pct(m.profit, pm.profit)
                    };
                })
                .sort((a, b) => b.revenue - a.revenue)
                .slice(0, 5);

            const marginNow = totalsNow.revenue > 0 ? (totalsNow.profit / totalsNow.revenue) * 100 : 0;
            const marginPrev = totalsPrev.revenue > 0 ? (totalsPrev.profit / totalsPrev.revenue) * 100 : 0;

            const inactiveButSelling = currentItems
                .filter((it) => !it.is_available)
                .map((it) => {
                    const m = kitchenMetricsForFilter(it, kitchenTerminalFilter);
                    return { name: it.item_name, sold: m.sold };
                })
                .filter((x) => x.sold > 0)
                .sort((a, b) => b.sold - a.sold)
                .slice(0, 5);

            const insight = [
                `AI Insights — KITCHEN`,
                `Period: ${startDate} to ${endDate}`,
                `Previous: ${prevStartDate} to ${prevEndDate}`,
                `Terminal: ${kitchenTerminalFilter}`
            ].join('\n');

            doc.addPage();
            let y = 40;

            y = drawSectionHeader('INSIGHTS REPORT — SALES • STOCK • TEAM', y, [234, 88, 12]);
            doc.setFontSize(9);
            y = addTextBlock(insight, y);

            const team = await buildTeamStats();
            const pageWidth = doc.internal.pageSize.getWidth();
            y = y + 6;

            const kpiRows = [
                ['Qty Sold', makeNum(totalsNow.sold), makeNum(totalsPrev.sold), formatPct(pct(totalsNow.sold, totalsPrev.sold))],
                ['Revenue', makeMoney(totalsNow.revenue), makeMoney(totalsPrev.revenue), formatPct(pct(totalsNow.revenue, totalsPrev.revenue))],
                ['Profit', makeMoney(totalsNow.profit), makeMoney(totalsPrev.profit), formatPct(pct(totalsNow.profit, totalsPrev.profit))],
                ['Profit Margin', `${marginNow.toFixed(1)}%`, `${marginPrev.toFixed(1)}%`, formatPct(marginNow - marginPrev)]
            ];

            autoTable(doc, {
                startY: y + 8,
                head: [['Metric', 'Current', 'Previous', 'Change']],
                body: kpiRows,
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [234, 88, 12], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            const afterKpi = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : y + 120;

            const pageHeight = doc.internal.pageSize.getHeight();
            let congratsY = afterKpi;
            if (congratsY + 60 > pageHeight - 40) {
                doc.addPage();
                congratsY = 40;
            }

            const winners = team.top;
            const congratsLines = winners.length
                ? [
                    'Congratulations to the Top Performers!',
                    ...winners.map((w, idx) => `${idx + 1}. ${w.waiter}`)
                ]
                : ['No team performance data for this period.'];

            doc.setFillColor(255, 247, 237);
            doc.rect(40, congratsY, pageWidth - 80, 52, 'F');
            doc.setTextColor(234, 88, 12);
            doc.setFontSize(10);
            doc.text('TEAM HIGHLIGHT', 52, congratsY + 18);
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(9);
            doc.text(doc.splitTextToSize(congratsLines.join('\n'), pageWidth - 104), 52, congratsY + 34);

            const afterTeam = congratsY + 62;

            autoTable(doc, {
                startY: afterTeam,
                head: [['Top Foods', 'Revenue', 'Δ Revenue', 'Profit', 'Δ Profit']],
                body: topItems.map((t) => [t.name + (t.available ? '' : ' (UNAVAILABLE)'), makeMoney(t.revenue), formatPct(t.revPct), makeMoney(t.profit), formatPct(t.profitPct)]),
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [17, 24, 39], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                    if (data.section === 'head' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            let afterTop = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : afterKpi + 120;

            const riskItems = currentItems
                .map((it) => {
                    const m = kitchenMetricsForFilter(it, kitchenTerminalFilter);
                    const margin = m.revenue > 0 ? (m.profit / m.revenue) * 100 : 0;
                    return { name: it.item_name + (it.is_available ? '' : ' (UNAVAILABLE)'), revenue: m.revenue, profit: m.profit, margin };
                })
                .filter((x) => x.revenue > 0 && (x.profit < 0 || x.margin < 15))
                .sort((a, b) => (a.margin - b.margin) || (a.profit - b.profit))
                .slice(0, 8);

            if (riskItems.length) {
                afterTop = drawSectionHeader('ALERT — LOW MARGIN / LOSS', afterTop, [220, 38, 38]);
                autoTable(doc, {
                    startY: afterTop + 6,
                    head: [['Item', 'Revenue', 'Profit', 'Margin']],
                    body: riskItems.map((r) => [r.name, makeMoney(r.revenue), makeMoney(r.profit), `${r.margin.toFixed(1)}%`]),
                    styles: { fontSize: 8, cellPadding: 4 },
                    headStyles: { fillColor: [220, 38, 38], textColor: 255 },
                    didParseCell: (data: any) => {
                        if (data.section === 'body' && data.column.index >= 1) {
                            data.cell.styles.halign = 'right';
                        }
                        if (data.section === 'head' && data.column.index >= 1) {
                            data.cell.styles.halign = 'right';
                        }
                    }
                });
                afterTop = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : afterTop + 120;
            }

            const recTitle = 'Decision Recommendations';
            const recLines = inactiveButSelling.length
                ? [
                    'Priority: investigate items marked as unavailable but still showing sales.',
                    ...inactiveButSelling.map((x) => `- ${x.name}: sold ${makeNum(x.sold)} (fix availability or data source)`)
                ]
                : ['No unavailable items appear to be selling in this period.'];

            let recY = afterTop;
            if (recY + 90 > pageHeight - 40) {
                doc.addPage();
                recY = 40;
            }
            doc.setFillColor(255, 247, 237);
            doc.rect(40, recY, pageWidth - 80, 78, 'F');
            doc.setTextColor(234, 88, 12);
            doc.setFontSize(10);
            doc.text(recTitle, 52, recY + 18);
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(9);
            doc.text(doc.splitTextToSize(recLines.join('\n'), pageWidth - 104), 52, recY + 34);
        }

        const fileName = `${title.replace(/\s+/g, '_')}_${startDate}_to_${endDate}.pdf`;
        downloadPdf(doc, fileName, iosWindow);
    };

    return (
        <div className="space-y-6 pb-24">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={view === 'BAR' ? faWineBottle : faUtensils} className="mr-3 text-teal-600" />
                            Stock Summary
                        </h2>
                        <p className="text-gray-500 mt-1">Cashier view of Bar & Kitchen performance</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {view === 'KITCHEN' ? (
                            <button
                                onClick={() => {
                                    setIsAddFoodOpen(true);
                                    setAddFoodError(null);
                                }}
                                className="bg-orange-50 text-orange-700 px-4 py-2 rounded-xl font-bold hover:bg-orange-100 transition-all flex items-center gap-2 border border-orange-100"
                            >
                                <FontAwesomeIcon icon={faPlus} /> Add Food
                            </button>
                        ) : (
                            <button
                                onClick={() => openBarItem()}
                                className="bg-teal-50 text-teal-700 px-4 py-2 rounded-xl font-bold hover:bg-teal-100 transition-all flex items-center gap-2 border border-teal-100"
                            >
                                <FontAwesomeIcon icon={faPlus} /> Add Item
                            </button>
                        )}
                        <button
                            onClick={handleExportPDF}
                            className="bg-red-50 text-red-600 px-4 py-2 rounded-xl font-bold hover:bg-red-100 transition-all flex items-center gap-2 border border-red-100"
                        >
                            <FontAwesomeIcon icon={faFilePdf} /> PDF Export
                        </button>
                    </div>
                </div>

                <div className="mt-5 sm:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-3 border-t pt-5 sm:pt-6">
                    <div className="lg:col-span-3">
                        <div className="flex bg-gray-100 p-1 rounded-xl w-fit">
                            <button
                                onClick={() => setView('BAR')}
                                className={`px-6 py-2 rounded-lg font-bold transition-all ${view === 'BAR' ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Bar
                            </button>
                            <button
                                onClick={() => setView('KITCHEN')}
                                className={`px-6 py-2 rounded-lg font-bold transition-all ${view === 'KITCHEN' ? 'bg-white text-orange-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Kitchen
                            </button>
                        </div>
                    </div>

                    <div className="lg:col-span-6">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <FontAwesomeIcon icon={faCalendarAlt} className="text-gray-400" />
                            <div className="grid grid-cols-2 sm:flex sm:flex-1 gap-2">
                                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button onClick={fetchData} title="Refresh now" className="p-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors">
                                    <FontAwesomeIcon icon={faRedo} className={loading ? 'animate-spin' : ''} />
                                </button>
                                <button onClick={handleResetDrinkPrices} disabled={resettingPrices} title="Reset all drink purchase prices to 0" className="px-3 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 text-sm font-bold">
                                    <FontAwesomeIcon icon={faRedo} className={resettingPrices ? 'animate-spin mr-1' : 'mr-1'} />
                                    <span className="hidden sm:inline">Reset Drink Prices</span>
                                    <span className="sm:hidden">Reset Prices</span>
                                </button>
                                <button onClick={handleResetTerminalStock} disabled={resettingStock} title="Reset all opening stock to 0 for fresh start" className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 text-sm font-bold">
                                    <FontAwesomeIcon icon={faRedo} className={resettingStock ? 'animate-spin mr-1' : 'mr-1'} />
                                    <span className="hidden sm:inline">Reset Opening</span>
                                    <span className="sm:hidden">Reset Open</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="relative lg:col-span-3">
                        <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Search item..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {view === 'BAR' ? (
                    <>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Store Qty</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatNum(barTotals.storeQty)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Sold (qty)</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatNum(barTotals.sold)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Revenue</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatMoney(barTotals.revenue)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Profit</div>
                            <div className={`mt-1 text-lg font-extrabold ${barTotals.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{formatMoney(barTotals.profit)}</div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Qty Sold</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatNum(kitchenTotals.sold)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Revenue</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatMoney(kitchenTotals.revenue)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Cost</div>
                            <div className="mt-1 text-lg font-extrabold text-gray-900">{formatMoney(kitchenTotals.cost)}</div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 p-4">
                            <div className="text-xs font-bold text-gray-500">Profit</div>
                            <div className={`mt-1 text-lg font-extrabold ${kitchenTotals.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{formatMoney(kitchenTotals.profit)}</div>
                        </div>
                    </>
                )}
            </div>

            {error ? (
                <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-3 text-sm font-semibold">
                    {error}
                </div>
            ) : null}

            {isBarItemOpen ? (
                <div className="fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => (barItemSaving ? null : setIsBarItemOpen(false))} />
                    <div className="absolute inset-x-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center">
                        <div className="bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl w-full lg:max-w-xl max-h-[90vh] overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="text-xs font-extrabold tracking-widest text-teal-600">BAR</div>
                                    <div className="text-xl font-bold text-gray-900">{barItemEditing ? 'Edit Bar Item' : 'Add Bar Item'}</div>
                                </div>
                                <button onClick={() => (barItemSaving ? null : setIsBarItemOpen(false))} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                {barItemError ? (
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">{barItemError}</div>
                                ) : null}

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Item name</div>
                                    <input
                                        value={barItemForm.name}
                                        onChange={(e) => setBarItemForm((p) => ({ ...p, name: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                        placeholder="e.g. Kilimanjaro"
                                        disabled={barItemSaving}
                                    />
                                </div>

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Category (optional)</div>
                                    <input
                                        value={barItemForm.category}
                                        onChange={(e) => setBarItemForm((p) => ({ ...p, category: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                        placeholder="e.g. BEER"
                                        disabled={barItemSaving}
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Purchase price</div>
                                        <input
                                            value={barItemForm.purchase_price}
                                            onChange={(e) => setBarItemForm((p) => ({ ...p, purchase_price: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                            inputMode="numeric"
                                            placeholder="0"
                                            disabled={barItemSaving}
                                        />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Sell price (Regular)</div>
                                        <input
                                            value={barItemForm.sell_price_regular}
                                            onChange={(e) => setBarItemForm((p) => ({ ...p, sell_price_regular: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                            inputMode="numeric"
                                            placeholder="0"
                                            disabled={barItemSaving}
                                        />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Sell price (VIP)</div>
                                        <input
                                            value={barItemForm.sell_price_vip}
                                            onChange={(e) => setBarItemForm((p) => ({ ...p, sell_price_vip: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                            inputMode="numeric"
                                            placeholder="(same as Regular)"
                                            disabled={barItemSaving}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 border-t border-gray-100 flex items-center justify-end gap-2">
                                <button onClick={() => setIsBarItemOpen(false)} disabled={barItemSaving} className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                                <button onClick={handleSaveBarItem} disabled={barItemSaving} className="px-5 py-2 rounded-xl font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50">{barItemSaving ? 'Saving...' : 'Save'}</button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {view === 'BAR' ? (
                <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 overflow-x-auto">
                        {['BOTH', 'REGULAR', 'VIP'].map((t) => (
                            <button
                                key={t}
                                onClick={() => setTerminalFilter(t as any)}
                                className={`px-4 py-1 rounded-full text-xs font-bold border transition-all ${terminalFilter === t ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-gray-500 border-gray-200 hover:border-teal-300'}`}
                            >
                                {t}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => setShowHiddenBar((p) => !p)}
                            className={`px-4 py-1 rounded-full text-xs font-bold border transition-all ${showHiddenBar ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}
                        >
                            <FontAwesomeIcon icon={showHiddenBar ? faToggleOn : faToggleOff} className="mr-2" /> Hidden
                        </button>
                    </div>

                    <div className="md:hidden space-y-3">
                        {loading ? (
                            <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center text-gray-400 uppercase font-mono tracking-widest animate-pulse">Computing...</div>
                        ) : filteredBar.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center text-gray-400">No data for this period</div>
                        ) : (
                            filteredBar.map((item, idx) => {
                                const m = barMetrics(item, terminalFilter);
                                const transferDisabled = !item.store_item_id;
                                const storeAdjustDisabled = !item.store_item_id;
                                return (
                                    <div key={idx} className="bg-white rounded-2xl border border-gray-100 p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="text-sm font-extrabold text-gray-900 truncate">{item.item_name}</div>
                                                <div className="mt-1 text-xs font-bold text-gray-500">Store: {formatNum(item.store_qty)} • Remaining: {formatNum(m.remaining)}</div>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <div className="text-xs font-bold text-gray-500">Sold</div>
                                                <div className="text-sm font-extrabold text-gray-900">{formatNum(m.sold)}</div>
                                            </div>
                                        </div>

                                        <div className="mt-3">
                                            <button
                                                type="button"
                                                onClick={() => openTransfer(item)}
                                                disabled={transferDisabled}
                                                className="w-full px-4 py-2 rounded-xl font-bold bg-teal-50 text-teal-700 border border-teal-100 hover:bg-teal-100 disabled:opacity-50 disabled:hover:bg-teal-50"
                                            >
                                                <FontAwesomeIcon icon={faPlus} className="mr-2" /> Transfer
                                            </button>
                                        </div>

                                        <div className="mt-2">
                                            <button
                                                type="button"
                                                onClick={() => openStoreAdjust(item)}
                                                disabled={storeAdjustDisabled}
                                                className="w-full px-4 py-2 rounded-xl font-bold bg-gray-50 text-gray-700 border border-gray-100 hover:bg-gray-100 disabled:opacity-50 disabled:hover:bg-gray-50"
                                            >
                                                <FontAwesomeIcon icon={faBottleWater} className="mr-2" /> Store +/-
                                            </button>
                                        </div>

                                        <div className="mt-2">
                                            <button
                                                type="button"
                                                onClick={() => openBarItem(item)}
                                                className="w-full px-4 py-2 rounded-xl font-bold bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
                                            >
                                                <FontAwesomeIcon icon={faEdit} className="mr-2" /> Edit
                                            </button>
                                        </div>

                                        <div className="mt-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleBarAvailability(item)}
                                                disabled={barAvailabilitySaving === item.item_name}
                                                className="w-full px-4 py-2 rounded-xl font-bold bg-red-50 text-red-700 border border-red-100 hover:bg-red-100 disabled:opacity-50"
                                            >
                                                <FontAwesomeIcon icon={faTrash} className="mr-2" /> {(item.reg_is_available === undefined || item.reg_is_available === null ? 1 : (Number(item.reg_is_available) ? 1 : 0)) || (item.vip_is_available === undefined || item.vip_is_available === null ? 1 : (Number(item.vip_is_available) ? 1 : 0)) ? 'Hide' : 'Unhide'}
                                            </button>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2">
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Revenue</div>
                                                <div className="mt-1 text-sm font-extrabold text-gray-900">{formatMoney(m.revenue)}</div>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Profit</div>
                                                <div className={`mt-1 text-sm font-extrabold ${m.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{formatMoney(m.profit)}</div>
                                            </div>
                                        </div>

                                        {terminalFilter === 'BOTH' ? (
                                            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                                                <div className="rounded-xl border border-gray-100 p-3">
                                                    <div className="font-extrabold text-gray-700">Regular</div>
                                                    <div className="mt-1 text-gray-600">Sold: {formatNum(item.sold_reg)}</div>
                                                    <div className="text-gray-600">Rev: {formatMoney(item.revenue_reg)}</div>
                                                </div>
                                                <div className="rounded-xl border border-gray-100 p-3">
                                                    <div className="font-extrabold text-gray-700">VIP</div>
                                                    <div className="mt-1 text-gray-600">Sold: {formatNum(item.sold_vip)}</div>
                                                    <div className="text-gray-600">Rev: {formatMoney(item.revenue_vip)}</div>
                                                </div>
                                            </div>
                                        ) : null}

                                        <div className="mt-3 flex items-center justify-between">
                                            <div className="text-xs font-bold text-gray-500">Trend</div>
                                            <FontAwesomeIcon icon={item.trend === 'up' ? faArrowUp : item.trend === 'down' ? faArrowDown : faMinus} className={item.trend === 'up' ? 'text-green-500' : item.trend === 'down' ? 'text-red-500' : 'text-gray-300'} />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="hidden md:block bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[1400px]">
                                <thead className="bg-gray-900 text-white">
                                    <tr>
                                        <th rowSpan={2} className="px-4 py-4 text-xs font-bold uppercase sticky left-0 bg-gray-900 z-10 w-64">Item</th>
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-right bg-gray-800">Store Qty</th>
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-right bg-gray-800">Buy @</th>
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-right bg-gray-800">Sell (Reg)</th>
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-right bg-gray-800">Sell (VIP)</th>
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                            <th colSpan={9} className="px-3 py-4 text-xs font-bold uppercase text-center bg-teal-700">Regular</th>
                                        ) : null}
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                            <th colSpan={9} className="px-3 py-4 text-xs font-bold uppercase text-center bg-purple-700">VIP</th>
                                        ) : null}
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-center">Trend</th>
                                    </tr>
                                    <tr>
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                            <>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Opening</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Transfers</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Exchange</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Total</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Sold</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Revenue</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Cost</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Profit</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-teal-800">Remaining</th>
                                            </>
                                        ) : null}
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                            <>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Opening</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Transfers</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Exchange</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Total</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Sold</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Revenue</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Cost</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Profit</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Remaining</th>
                                            </>
                                        ) : null}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={24} className="p-10 text-center text-gray-400 uppercase font-mono tracking-widest animate-pulse">Computing...</td></tr>
                                    ) : filteredBar.length === 0 ? (
                                        <tr><td colSpan={24} className="p-10 text-center text-gray-400">No data for this period</td></tr>
                                    ) : (
                                        filteredBar.map((item, idx) => (
                                            <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-4 py-3 font-bold text-gray-800 sticky left-0 bg-white shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="min-w-0 truncate">{item.item_name}</div>
                                                        <div className="shrink-0 flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => openStoreAdjust(item)}
                                                                disabled={!item.store_item_id}
                                                                className="px-3 py-1 rounded-lg font-bold bg-gray-50 text-gray-700 border border-gray-100 hover:bg-gray-100 disabled:opacity-50 disabled:hover:bg-gray-50"
                                                                title="Adjust Store stock (+/-)"
                                                            >
                                                                <FontAwesomeIcon icon={faBottleWater} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openBarItem(item)}
                                                                className="px-3 py-1 rounded-lg font-bold bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
                                                                title="Edit"
                                                            >
                                                                <FontAwesomeIcon icon={faEdit} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleBarAvailability(item)}
                                                                disabled={barAvailabilitySaving === item.item_name}
                                                                className="px-3 py-1 rounded-lg font-bold bg-red-50 text-red-700 border border-red-100 hover:bg-red-100 disabled:opacity-50"
                                                                title={(item.reg_is_available === undefined || item.reg_is_available === null ? 1 : (Number(item.reg_is_available) ? 1 : 0)) || (item.vip_is_available === undefined || item.vip_is_available === null ? 1 : (Number(item.vip_is_available) ? 1 : 0)) ? 'Hide item' : 'Unhide item'}
                                                            >
                                                                <FontAwesomeIcon icon={faTrash} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openTransfer(item)}
                                                                disabled={!item.store_item_id}
                                                                className="px-3 py-1 rounded-lg font-bold bg-teal-50 text-teal-700 border border-teal-100 hover:bg-teal-100 disabled:opacity-50 disabled:hover:bg-teal-50"
                                                                title="Transfer to REGULAR/VIP"
                                                            >
                                                                <FontAwesomeIcon icon={faPlus} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-right font-mono font-bold text-gray-700 bg-gray-50">{(item.store_qty || 0).toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right font-mono text-xs bg-gray-50">Tsh {(item.buying_price || 0).toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right font-mono text-xs bg-gray-50">Tsh {(item.price_reg || 0).toLocaleString()}</td>
                                                <td className="px-3 py-3 text-right font-mono text-xs bg-gray-50">Tsh {(item.price_vip || 0).toLocaleString()}</td>

                                                {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                                    <>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.open_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.transfer_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.exchange_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.total_reg_qty || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs font-bold text-red-700">{(item.sold_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">Tsh {(item.revenue_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">Tsh {(item.cost_reg || 0).toLocaleString()}</td>
                                                        <td className={`px-3 py-3 text-right font-mono text-xs font-bold ${(item.profit_reg || 0) < 0 ? 'text-red-700' : 'text-green-700'}`}>Tsh {(item.profit_reg || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs font-bold">{(item.remaining_reg || 0).toLocaleString()}</td>
                                                    </>
                                                ) : null}

                                                {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                                    <>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.open_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.transfer_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.exchange_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">{(item.total_vip_qty || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs font-bold text-red-700">{(item.sold_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">Tsh {(item.revenue_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs">Tsh {(item.cost_vip || 0).toLocaleString()}</td>
                                                        <td className={`px-3 py-3 text-right font-mono text-xs font-bold ${(item.profit_vip || 0) < 0 ? 'text-red-700' : 'text-green-700'}`}>Tsh {(item.profit_vip || 0).toLocaleString()}</td>
                                                        <td className="px-3 py-3 text-right font-mono text-xs font-bold">{(item.remaining_vip || 0).toLocaleString()}</td>
                                                    </>
                                                ) : null}

                                                <td className="px-3 py-3 text-center">
                                                    <FontAwesomeIcon icon={item.trend === 'up' ? faArrowUp : item.trend === 'down' ? faArrowDown : faMinus} className={item.trend === 'up' ? 'text-green-500' : item.trend === 'down' ? 'text-red-500' : 'text-gray-300'} />
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                                {!loading && filteredBar.length > 0 ? (
                                    <tfoot>
                                        <tr className="bg-gray-100 border-t-2 border-gray-200">
                                            <td
                                                colSpan={
                                                    5 +
                                                    ((terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? 9 : 0) +
                                                    ((terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? 9 : 0) +
                                                    1
                                                }
                                                className="px-4 py-2 text-xs font-extrabold text-gray-600 tracking-widest"
                                            >
                                                TOTAL SUMMARY
                                            </td>
                                        </tr>
                                        <tr className="bg-gray-50 border-t-2 border-gray-200">
                                            <td className="px-4 py-3 font-extrabold text-gray-900 sticky left-0 bg-gray-50">TOTAL</td>
                                            <td className="px-3 py-3 text-right font-mono font-extrabold text-gray-900">{barTotals.storeQty.toLocaleString()}</td>
                                            <td className="px-3 py-3 text-right font-mono text-xs font-bold text-gray-700">Tsh {Math.round(barTotals.stockValue / (barTotals.storeQty || 1)).toLocaleString()}</td>
                                            <td className="px-3 py-3 bg-gray-50" />
                                            <td className="px-3 py-3 bg-gray-50" />

                                            {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                                <>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.openReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.transferReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.exchangeReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.totalReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-black text-red-700">{barTotalsByTerminal.soldReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">Tsh {barTotalsByTerminal.revenueReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">Tsh {barTotalsByTerminal.costReg.toLocaleString()}</td>
                                                    <td className={`px-3 py-3 text-right font-mono text-xs font-black ${barTotalsByTerminal.profitReg < 0 ? 'text-red-700' : 'text-green-700'}`}>Tsh {barTotalsByTerminal.profitReg.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-black">{barTotalsByTerminal.remainingReg.toLocaleString()}</td>
                                                </>
                                            ) : null}

                                            {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                                <>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.openVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.transferVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.exchangeVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">{barTotalsByTerminal.totalVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-black text-red-700">{barTotalsByTerminal.soldVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">Tsh {barTotalsByTerminal.revenueVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-bold">Tsh {barTotalsByTerminal.costVip.toLocaleString()}</td>
                                                    <td className={`px-3 py-3 text-right font-mono text-xs font-black ${barTotalsByTerminal.profitVip < 0 ? 'text-red-700' : 'text-green-700'}`}>Tsh {barTotalsByTerminal.profitVip.toLocaleString()}</td>
                                                    <td className="px-3 py-3 text-right font-mono text-xs font-black">{barTotalsByTerminal.remainingVip.toLocaleString()}</td>
                                                </>
                                            ) : null}

                                            <td className="px-3 py-3 text-center font-bold text-gray-400">—</td>
                                        </tr>
                                    </tfoot>
                                ) : null}
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 overflow-x-auto">
                        {['BOTH', 'REGULAR', 'VIP'].map((t) => (
                            <button
                                key={t}
                                onClick={() => setKitchenTerminalFilter(t as any)}
                                className={`px-4 py-1 rounded-full text-xs font-bold border transition-all ${kitchenTerminalFilter === t ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-gray-500 border-gray-200 hover:border-orange-300'}`}
                            >
                                {t}
                            </button>
                        ))}
                    </div>

                    <div className="md:hidden space-y-3">
                        {loading ? (
                            <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center text-gray-400 uppercase font-mono tracking-widest animate-pulse">Loading Kitchen Stats...</div>
                        ) : filteredKitchen.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center text-gray-400">No kitchen items found</div>
                        ) : (
                            filteredKitchen.map((item, idx) => {
                                const m = kitchenMetrics(item);
                                return (
                                    <div key={idx} className="bg-white rounded-2xl border border-gray-100 p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="text-sm font-extrabold text-gray-900 truncate">{item.item_name}</div>
                                                <div className="mt-1 flex flex-wrap gap-2">
                                                    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${item.is_available ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                                                        <FontAwesomeIcon icon={item.is_available ? faToggleOn : faToggleOff} />
                                                        {item.is_available ? 'YES' : 'NO'}
                                                    </span>
                                                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border bg-orange-50 text-orange-700 border-orange-200">
                                                        {kitchenTerminalFilter}
                                                    </span>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => openEditFood(item)}
                                                className="shrink-0 px-3 py-2 rounded-xl font-bold bg-orange-50 text-orange-700 border border-orange-100 hover:bg-orange-100"
                                            >
                                                Edit
                                            </button>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-2">
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Sold (qty)</div>
                                                <div className="mt-1 text-sm font-extrabold text-gray-900">{formatNum(m.sold)}</div>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Revenue</div>
                                                <div className="mt-1 text-sm font-extrabold text-gray-900">{formatMoney(m.amount)}</div>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Cost</div>
                                                <div className="mt-1 text-sm font-extrabold text-gray-900">{formatMoney(m.cost)}</div>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <div className="text-[11px] font-bold text-gray-500">Profit</div>
                                                <div className={`mt-1 text-sm font-extrabold ${m.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{formatMoney(m.profit)}</div>
                                            </div>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between">
                                            <div className="text-xs font-bold text-gray-500">Trend</div>
                                            <FontAwesomeIcon icon={item.trend === 'up' ? faArrowUp : item.trend === 'down' ? faArrowDown : faMinus} className={item.trend === 'up' ? 'text-green-500' : item.trend === 'down' ? 'text-red-500' : 'text-gray-300'} />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="hidden md:block bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left min-w-[1100px]">
                                <thead className="bg-orange-600 text-white">
                                    <tr>
                                        <th className="px-6 py-4">Food Item</th>
                                        <th className="px-6 py-4 text-center">Available</th>
                                        <th className="px-6 py-4 text-right">Buy @</th>
                                        <th className="px-6 py-4 text-right">Sell (Reg)</th>
                                        <th className="px-6 py-4 text-right">Sell (VIP)</th>
                                        <th className="px-6 py-4 text-right">Qty Sold</th>
                                        <th className="px-6 py-4 text-right">Revenue</th>
                                        <th className="px-6 py-4 text-right">Cost</th>
                                        <th className="px-6 py-4 text-right">Profit</th>
                                        <th className="px-6 py-4 text-center">Trend</th>
                                        <th className="px-6 py-4 text-center">Edit</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr><td colSpan={11} className="p-10 text-center animate-pulse">Loading Kitchen Stats...</td></tr>
                                    ) : filteredKitchen.length === 0 ? (
                                        <tr><td colSpan={11} className="p-10 text-center text-gray-400">No kitchen items found</td></tr>
                                    ) : (
                                        filteredKitchen.map((item, idx) => {
                                            const m = kitchenMetrics(item);
                                            return (
                                                <tr key={idx} className="hover:bg-orange-50/30">
                                                    <td className="px-6 py-4 font-bold text-gray-800">{item.item_name}</td>
                                                    <td className="px-6 py-4 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditFood(item)}
                                                            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${item.is_available ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}
                                                        >
                                                            <FontAwesomeIcon icon={item.is_available ? faToggleOn : faToggleOff} />
                                                            {item.is_available ? 'YES' : 'NO'}
                                                        </button>
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-mono">Tsh {(item.purchase_price || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right font-mono">Tsh {(item.price_regular || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right font-mono">Tsh {(item.price_vip || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right font-mono font-bold text-blue-700">{(m.sold || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right font-mono font-bold text-green-700">Tsh {(m.amount || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right font-mono">Tsh {(m.cost || 0).toLocaleString()}</td>
                                                    <td className={`px-6 py-4 text-right font-mono font-extrabold ${(m.profit || 0) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>Tsh {(m.profit || 0).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-center">
                                                        <FontAwesomeIcon icon={item.trend === 'up' ? faArrowUp : item.trend === 'down' ? faArrowDown : faMinus} className={item.trend === 'up' ? 'text-green-500' : item.trend === 'down' ? 'text-red-500' : 'text-gray-300'} />
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditFood(item)}
                                                            className="px-3 py-2 rounded-lg font-bold bg-orange-50 text-orange-700 border border-orange-100 hover:bg-orange-100"
                                                        >
                                                            Edit
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                                {!loading && filteredKitchen.length > 0 ? (
                                    <tfoot>
                                        <tr className="bg-orange-100 border-t-2 border-orange-200">
                                            <td colSpan={11} className="px-6 py-2 text-xs font-extrabold text-orange-700 tracking-widest">
                                                TOTAL SUMMARY
                                            </td>
                                        </tr>
                                        <tr className="bg-orange-50 border-t-2 border-orange-200">
                                            <td className="px-6 py-4 font-extrabold text-orange-900">TOTAL</td>
                                            <td className="px-6 py-4" />
                                            <td className="px-6 py-4" />
                                            <td className="px-6 py-4" />
                                            <td className="px-6 py-4" />
                                            <td className="px-6 py-4 text-right font-mono font-extrabold text-blue-700">{kitchenTotals.sold.toLocaleString()}</td>
                                            <td className="px-6 py-4 text-right font-mono font-extrabold text-green-700">Tsh {kitchenTotals.revenue.toLocaleString()}</td>
                                            <td className="px-6 py-4 text-right font-mono font-extrabold text-gray-800">Tsh {kitchenTotals.cost.toLocaleString()}</td>
                                            <td className={`px-6 py-4 text-right font-mono font-black ${kitchenTotals.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>Tsh {kitchenTotals.profit.toLocaleString()}</td>
                                            <td className="px-6 py-4 text-center font-bold text-gray-400">—</td>
                                            <td className="px-6 py-4" />
                                        </tr>
                                    </tfoot>
                                ) : null}
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {isAddFoodOpen ? (
                <div className="fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => (addFoodSaving ? null : setIsAddFoodOpen(false))} />
                    <div className="absolute inset-x-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center">
                        <div className="bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl w-full lg:max-w-xl max-h-[90vh] overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="text-xs font-extrabold tracking-widest text-orange-600">KITCHEN</div>
                                    <div className="text-xl font-bold text-gray-900">Add Food Variant</div>
                                </div>
                                <button onClick={() => (addFoodSaving ? null : setIsAddFoodOpen(false))} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                {addFoodError ? (
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">{addFoodError}</div>
                                ) : null}

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Food name</div>
                                    <input value={addFoodName} onChange={(e) => setAddFoodName(e.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" placeholder="e.g. Chicken Wings" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Purchase price</div>
                                        <input value={addFoodPurchasePrice} onChange={(e) => setAddFoodPurchasePrice(e.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" placeholder="0" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Selling price (Regular)</div>
                                        <input value={addFoodSellPrice} onChange={(e) => setAddFoodSellPrice(e.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" placeholder="5000" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Selling price (VIP)</div>
                                        <input value={addFoodVipSellPrice} onChange={(e) => setAddFoodVipSellPrice(e.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" placeholder="7000" />
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 border-t border-gray-100 flex items-center justify-end gap-2">
                                <button onClick={() => setIsAddFoodOpen(false)} disabled={addFoodSaving} className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                                <button onClick={handleCreateFood} disabled={addFoodSaving} className="px-5 py-2 rounded-xl font-bold bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50">{addFoodSaving ? 'Saving...' : 'Save Food'}</button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {isEditFoodOpen ? (
                <div className="fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => (editFoodSaving ? null : setIsEditFoodOpen(false))} />
                    <div className="absolute inset-x-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center">
                        <div className="bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl w-full lg:max-w-xl max-h-[90vh] overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="text-xs font-extrabold tracking-widest text-orange-600">KITCHEN</div>
                                    <div className="text-xl font-bold text-gray-900">Edit Food</div>
                                </div>
                                <button onClick={() => (editFoodSaving ? null : setIsEditFoodOpen(false))} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                {editFoodError ? (
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">{editFoodError}</div>
                                ) : null}

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Food name</div>
                                    <input value={editFoodForm.name} onChange={(e) => setEditFoodForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" placeholder="Food name" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Purchase price</div>
                                        <input value={editFoodForm.purchase_price} onChange={(e) => setEditFoodForm((p) => ({ ...p, purchase_price: e.target.value }))} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Selling price (Regular)</div>
                                        <input value={editFoodForm.sell_price_regular} onChange={(e) => setEditFoodForm((p) => ({ ...p, sell_price_regular: e.target.value }))} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Selling price (VIP)</div>
                                        <input value={editFoodForm.sell_price_vip} onChange={(e) => setEditFoodForm((p) => ({ ...p, sell_price_vip: e.target.value }))} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" inputMode="numeric" />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between bg-orange-50 border border-orange-100 rounded-xl p-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500">Availability</div>
                                        <div className="text-sm font-extrabold text-gray-900">{editFoodForm.is_available ? 'Available' : 'Not Available'}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setEditFoodForm((p) => ({ ...p, is_available: !p.is_available }))}
                                        className={`px-4 py-2 rounded-xl font-bold border ${editFoodForm.is_available ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-200'}`}
                                    >
                                        <FontAwesomeIcon icon={editFoodForm.is_available ? faToggleOn : faToggleOff} className="mr-2" />
                                        Toggle
                                    </button>
                                </div>
                            </div>

                            <div className="p-5 border-t border-gray-100 flex items-center justify-end gap-2">
                                <button onClick={() => setIsEditFoodOpen(false)} disabled={editFoodSaving} className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                                <button onClick={handleUpdateFood} disabled={editFoodSaving} className="px-5 py-2 rounded-xl font-bold bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50">{editFoodSaving ? 'Saving...' : 'Save Changes'}</button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {isTransferOpen ? (
                <div className="fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => (transferSaving ? null : setIsTransferOpen(false))} />
                    <div className="absolute inset-x-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center">
                        <div className="bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl w-full lg:max-w-xl max-h-[90vh] overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="text-xs font-extrabold tracking-widest text-teal-600">BAR</div>
                                    <div className="text-xl font-bold text-gray-900">{transferMode === 'EXCHANGE' ? 'Exchange Stock' : 'Transfer / Return Stock'}</div>
                                    <div className="mt-1 text-sm font-bold text-gray-700 truncate max-w-[22rem]">{transferItem?.item_name || ''}</div>
                                </div>
                                <button onClick={() => (transferSaving ? null : setIsTransferOpen(false))} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                {transferError ? (
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">{transferError}</div>
                                ) : null}

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (transferSaving) return;
                                            setTransferError(null);
                                            setTransferMode('STORE');
                                        }}
                                        className={`px-4 py-2 rounded-xl font-bold border ${transferMode === 'STORE' ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                                    >
                                        Store Transfer
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (transferSaving) return;
                                            setTransferError(null);
                                            setTransferMode('EXCHANGE');
                                        }}
                                        className={`px-4 py-2 rounded-xl font-bold border ${transferMode === 'EXCHANGE' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
                                    >
                                        Terminal Exchange
                                    </button>
                                </div>

                                {transferMode === 'STORE' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">Action</div>
                                            <select
                                                value={transferForm.action}
                                                onChange={(e) => setTransferForm((p) => ({ ...p, action: e.target.value as any }))}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white"
                                                disabled={transferSaving}
                                            >
                                                <option value="TRANSFER">Transfer (Store → Bar)</option>
                                                <option value="RETURN">Return (Bar → Store)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">Target terminal</div>
                                            <select
                                                value={transferForm.target_terminal}
                                                onChange={(e) => setTransferForm((p) => ({ ...p, target_terminal: e.target.value as any }))}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white"
                                                disabled={transferSaving}
                                            >
                                                <option value="REGULAR">REGULAR</option>
                                                <option value="VIP">VIP</option>
                                            </select>
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">Quantity</div>
                                            <input
                                                value={transferForm.qty}
                                                onChange={(e) => setTransferForm((p) => ({ ...p, qty: e.target.value }))}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                                inputMode="numeric"
                                                disabled={transferSaving}
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">From terminal</div>
                                            <select
                                                value={exchangeForm.from_terminal}
                                                onChange={(e) => {
                                                    const nextFrom = e.target.value as any;
                                                    setExchangeForm((p) => ({ ...p, from_terminal: nextFrom, to_terminal: nextFrom === 'REGULAR' ? 'VIP' : 'REGULAR' }));
                                                }}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white"
                                                disabled={transferSaving}
                                            >
                                                <option value="REGULAR">REGULAR</option>
                                                <option value="VIP">VIP</option>
                                            </select>
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">To terminal</div>
                                            <select
                                                value={exchangeForm.to_terminal}
                                                onChange={(e) => setExchangeForm((p) => ({ ...p, to_terminal: e.target.value as any }))}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white"
                                                disabled={transferSaving}
                                            >
                                                <option value="REGULAR">REGULAR</option>
                                                <option value="VIP">VIP</option>
                                            </select>
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-gray-500 mb-1">Quantity</div>
                                            <input
                                                value={exchangeForm.qty}
                                                onChange={(e) => setExchangeForm((p) => ({ ...p, qty: e.target.value }))}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                                inputMode="numeric"
                                                disabled={transferSaving}
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 text-sm">
                                    {transferMode === 'STORE' ? (
                                        <>
                                            <div className="flex items-center justify-between">
                                                <div className="font-bold text-gray-700">Store available</div>
                                                <div className="font-extrabold text-gray-900">{formatNum(transferItem?.store_qty || 0)}</div>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between">
                                                <div className="font-bold text-gray-700">Terminal remaining (selected)</div>
                                                <div className="font-extrabold text-gray-900">
                                                    {formatNum(
                                                        transferForm.target_terminal === 'REGULAR'
                                                            ? (transferItem?.remaining_reg || 0)
                                                            : (transferItem?.remaining_vip || 0)
                                                    )}
                                                </div>
                                            </div>
                                            <div className="mt-1 text-xs text-gray-500">Transfers will change Transfers/Remaining but do not change Opening.</div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="flex items-center justify-between">
                                                <div className="font-bold text-gray-700">From terminal remaining</div>
                                                <div className="font-extrabold text-gray-900">
                                                    {formatNum(
                                                        exchangeForm.from_terminal === 'REGULAR'
                                                            ? (transferItem?.remaining_reg || 0)
                                                            : (transferItem?.remaining_vip || 0)
                                                    )}
                                                </div>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between">
                                                <div className="font-bold text-gray-700">To terminal remaining</div>
                                                <div className="font-extrabold text-gray-900">
                                                    {formatNum(
                                                        exchangeForm.to_terminal === 'REGULAR'
                                                            ? (transferItem?.remaining_reg || 0)
                                                            : (transferItem?.remaining_vip || 0)
                                                    )}
                                                </div>
                                            </div>
                                            <div className="mt-1 text-xs text-gray-500">Exchanges will be recorded in the Exchange column for this period.</div>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="p-5 border-t border-gray-100 flex items-center justify-end gap-2">
                                <button
                                    onClick={() => setIsTransferOpen(false)}
                                    disabled={transferSaving}
                                    className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleTransfer}
                                    disabled={transferSaving}
                                    className="px-5 py-2 rounded-xl font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
                                >
                                    {transferSaving ? 'Saving...' : (transferMode === 'EXCHANGE' ? 'Exchange' : (transferForm.action === 'RETURN' ? 'Return' : 'Transfer'))}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {isStoreAdjustOpen ? (
                <div className="fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => (storeAdjustSaving ? null : setIsStoreAdjustOpen(false))} />
                    <div className="absolute inset-x-0 bottom-0 lg:inset-0 lg:flex lg:items-center lg:justify-center">
                        <div className="bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl w-full lg:max-w-xl max-h-[90vh] overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="text-xs font-extrabold tracking-widest text-gray-600">STORE</div>
                                    <div className="text-xl font-bold text-gray-900">Adjust Store Stock</div>
                                    <div className="mt-1 text-sm font-bold text-gray-700 truncate max-w-[22rem]">{storeAdjustItem?.item_name || ''}</div>
                                </div>
                                <button onClick={() => (storeAdjustSaving ? null : setIsStoreAdjustOpen(false))} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                {storeAdjustError ? (
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">{storeAdjustError}</div>
                                ) : null}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Action</div>
                                        <select
                                            value={storeAdjustForm.direction}
                                            onChange={(e) => setStoreAdjustForm((p) => ({ ...p, direction: e.target.value as any }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none bg-white"
                                            disabled={storeAdjustSaving}
                                        >
                                            <option value="ADD">Add to Store</option>
                                            <option value="DEDUCT">Deduct from Store</option>
                                        </select>
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Quantity</div>
                                        <input
                                            value={storeAdjustForm.qty}
                                            onChange={(e) => setStoreAdjustForm((p) => ({ ...p, qty: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                            inputMode="numeric"
                                            disabled={storeAdjustSaving}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Reason (optional)</div>
                                    <input
                                        value={storeAdjustForm.reason}
                                        onChange={(e) => setStoreAdjustForm((p) => ({ ...p, reason: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none"
                                        disabled={storeAdjustSaving}
                                        placeholder="e.g. supplier delivery / correction"
                                    />
                                </div>

                                <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 text-sm">
                                    <div className="flex items-center justify-between">
                                        <div className="font-bold text-gray-700">Store available</div>
                                        <div className="font-extrabold text-gray-900">{formatNum(storeAdjustItem?.store_qty || 0)}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 border-t border-gray-100 flex items-center justify-end gap-2">
                                <button
                                    onClick={() => setIsStoreAdjustOpen(false)}
                                    disabled={storeAdjustSaving}
                                    className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleStoreAdjust}
                                    disabled={storeAdjustSaving}
                                    className="px-5 py-2 rounded-xl font-bold bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50"
                                >
                                    {storeAdjustSaving ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
};

export default CashierStockSummary;
