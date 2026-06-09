import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBoxes,
    faFilter,
    faFilePdf,
    faSearch,
    faCalendarAlt,
    faCoins,
    faArrowUp,
    faArrowDown,
    faMinus,
    faPlus,
    faStore,
    faCocktail,
    faUtensils,
    faChevronRight,
    faChevronDown,
    faTimes
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface BarStockItem {
    item_name: string;
    store_qty: number;
    buying_price: number;
    open_reg: number;
    open_vip: number;
    transfer_reg: number;
    transfer_vip: number;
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
    item_name: string;
    price_regular: number;
    price_vip: number;
    purchase_price: number;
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

const GlobalStock: React.FC = () => {
    const [barData, setBarData] = useState<BarStockItem[]>([]);
    const [kitchenData, setKitchenData] = useState<KitchenStockItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [view, setView] = useState<'BAR' | 'KITCHEN'>('BAR');
    const [terminalFilter, setTerminalFilter] = useState<'BOTH' | 'REGULAR' | 'VIP'>('BOTH');
    const [kitchenTerminalFilter, setKitchenTerminalFilter] = useState<'BOTH' | 'REGULAR' | 'VIP'>('BOTH');
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const [selectedBarItem, setSelectedBarItem] = useState<BarStockItem | null>(null);
    const [selectedKitchenItem, setSelectedKitchenItem] = useState<KitchenStockItem | null>(null);

    const [isAddFoodOpen, setIsAddFoodOpen] = useState(false);
    const [addFoodName, setAddFoodName] = useState('');
    const [addFoodPurchasePrice, setAddFoodPurchasePrice] = useState('');
    const [addFoodSellPrice, setAddFoodSellPrice] = useState('');
    const [addFoodVipSellPrice, setAddFoodVipSellPrice] = useState('');
    const [addFoodSaving, setAddFoodSaving] = useState(false);
    const [addFoodError, setAddFoodError] = useState<string | null>(null);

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

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.admin}/inventory/global-summary?startDate=${startDate}&endDate=${endDate}`);
            const result = await res.json();
            if (result.success) {
                setBarData(result.bar);
                setKitchenData(result.kitchen);
            } else {
                setError(result.error || 'Failed to load global summary');
            }
        } catch (error) {
            console.error('Failed to fetch global stock:', error);
            setError('Cannot reach backend global summary endpoint');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [startDate, endDate]);

    const handleExportPDF = () => {
        const title = view === 'BAR' ? 'Global Bar Stock Report' : 'Global Kitchen Stock Report';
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

        if (view === 'BAR') {
            const barExportMetrics = (item: BarStockItem) => {
                if (terminalFilter === 'REGULAR') {
                    return {
                        open: item.open_reg || 0,
                        transfer: item.transfer_reg || 0,
                        total: item.total_reg_qty || 0,
                        sold: item.sold_reg || 0,
                        revenue: item.revenue_reg || 0,
                        cost: item.cost_reg || 0,
                        profit: item.profit_reg || 0,
                        remaining: item.remaining_reg || 0
                    };
                }
                if (terminalFilter === 'VIP') {
                    return {
                        open: item.open_vip || 0,
                        transfer: item.transfer_vip || 0,
                        total: item.total_vip_qty || 0,
                        sold: item.sold_vip || 0,
                        revenue: item.revenue_vip || 0,
                        cost: item.cost_vip || 0,
                        profit: item.profit_vip || 0,
                        remaining: item.remaining_vip || 0
                    };
                }
                return {
                    open: (item.open_reg || 0) + (item.open_vip || 0),
                    transfer: (item.transfer_reg || 0) + (item.transfer_vip || 0),
                    total: (item.total_reg_qty || 0) + (item.total_vip_qty || 0),
                    sold: (item.sold_reg || 0) + (item.sold_vip || 0),
                    revenue: (item.revenue_reg || 0) + (item.revenue_vip || 0),
                    cost: (item.cost_reg || 0) + (item.cost_vip || 0),
                    profit: (item.profit_reg || 0) + (item.profit_vip || 0),
                    remaining: (item.remaining_reg || 0) + (item.remaining_vip || 0)
                };
            };

            const cols = ['Item', 'Store Qty', 'Buy @', 'Sell (Reg)', 'Sell (VIP)', 'Opening', 'Transfers', 'Total', 'Sold', 'Revenue', 'Cost', 'Profit', 'Remaining'];
            const rows = filteredBar.map((i) => {
                const m = barExportMetrics(i);
                return [
                    i.item_name,
                    makeNum(i.store_qty),
                    makeNum(i.buying_price),
                    makeNum(i.price_reg),
                    makeNum(i.price_vip),
                    makeNum(m.open),
                    makeNum(m.transfer),
                    makeNum(m.total),
                    makeNum(m.sold),
                    makeNum(m.revenue),
                    makeNum(m.cost),
                    makeNum(m.profit),
                    makeNum(m.remaining)
                ];
            });

            const open = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.openReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.openVip
                    : barTotalsByTerminal.openReg + barTotalsByTerminal.openVip;
            const transfer = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.transferReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.transferVip
                    : barTotalsByTerminal.transferReg + barTotalsByTerminal.transferVip;
            const total = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.totalReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.totalVip
                    : barTotalsByTerminal.totalReg + barTotalsByTerminal.totalVip;
            const sold = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.soldReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.soldVip
                    : barTotalsByTerminal.soldReg + barTotalsByTerminal.soldVip;
            const revenue = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.revenueReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.revenueVip
                    : barTotalsByTerminal.revenueReg + barTotalsByTerminal.revenueVip;
            const cost = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.costReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.costVip
                    : barTotalsByTerminal.costReg + barTotalsByTerminal.costVip;
            const profit = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.profitReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.profitVip
                    : barTotalsByTerminal.profitReg + barTotalsByTerminal.profitVip;
            const remaining = terminalFilter === 'REGULAR'
                ? barTotalsByTerminal.remainingReg
                : terminalFilter === 'VIP'
                    ? barTotalsByTerminal.remainingVip
                    : barTotalsByTerminal.remainingReg + barTotalsByTerminal.remainingVip;

            const avgBuy = barTotals.storeQty > 0 ? Math.round(barTotals.stockValue / barTotals.storeQty) : 0;
            const totalsRow: (string | number)[] = [
                'TOTAL',
                makeNum(barTotals.storeQty),
                makeNum(avgBuy),
                '',
                '',
                makeNum(open),
                makeNum(transfer),
                makeNum(total),
                makeNum(sold),
                makeNum(revenue),
                makeNum(cost),
                makeNum(profit),
                makeNum(remaining)
            ];

            const totalTitleRow = [
                {
                    content: `TOTAL SUMMARY (Store Qty: SUM, Buy @: AVG)  (Stock Value: ${makeMoney(barTotals.stockValue)})`,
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
                styles: { fontSize: 8, cellPadding: 3 },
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

            const cols = ['Item Name', 'Buy @', 'Sell (Reg)', 'Sell (VIP)', 'Qty Sold', 'Revenue', 'Cost', 'Profit'];
            const rows = filteredKitchen.map((i) => {
                const m = kitchenExportMetrics(i);
                return [
                    i.item_name,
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
                makeNum(kitchenTotals.sold),
                makeNum(kitchenTotals.revenue),
                makeNum(kitchenTotals.cost),
                makeNum(kitchenTotals.profit)
            ];

            const totalTitleRow = [
                {
                    content: 'TOTAL SUMMARY (Qty Sold / Revenue / Cost / Profit follow the selected filter)',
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
                styles: { fontSize: 9, cellPadding: 3 },
                headStyles: { fillColor: [234, 88, 12], textColor: 255 },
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
        }

        const fileName = `${title.replace(/\s+/g, '_')}_${startDate}_to_${endDate}.pdf`;
        downloadPdf(doc, fileName);
    };

    const filteredBar = barData.filter(item =>
        item.item_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredKitchen = kitchenData.filter(item => {
        const matches = item.item_name.toLowerCase().includes(searchTerm.toLowerCase());
        if (!matches) return false;
        if (kitchenTerminalFilter === 'REGULAR') return (item.sold_reg || 0) > 0;
        if (kitchenTerminalFilter === 'VIP') return (item.sold_vip || 0) > 0;
        return true;
    });

    const barTotals = filteredBar.reduce(
        (acc, i) => {
            acc.storeQty += i.store_qty || 0;
            acc.sold += (i.sold_reg || 0) + (i.sold_vip || 0);
            acc.transfers += (i.transfer_reg || 0) + (i.transfer_vip || 0);
            acc.revenue += (i.revenue_reg || 0) + (i.revenue_vip || 0);
            acc.profit += (i.profit_reg || 0) + (i.profit_vip || 0);
            acc.stockValue += (i.store_qty || 0) * (i.buying_price || 0);
            return acc;
        },
        { storeQty: 0, sold: 0, transfers: 0, revenue: 0, profit: 0, stockValue: 0 }
    );

    const barTotalsByTerminal = filteredBar.reduce(
        (acc, i) => {
            acc.openReg += i.open_reg || 0;
            acc.transferReg += i.transfer_reg || 0;
            acc.totalReg += i.total_reg_qty || 0;
            acc.soldReg += i.sold_reg || 0;
            acc.revenueReg += i.revenue_reg || 0;
            acc.costReg += i.cost_reg || 0;
            acc.profitReg += i.profit_reg || 0;
            acc.remainingReg += i.remaining_reg || 0;

            acc.openVip += i.open_vip || 0;
            acc.transferVip += i.transfer_vip || 0;
            acc.totalVip += i.total_vip_qty || 0;
            acc.soldVip += i.sold_vip || 0;
            acc.revenueVip += i.revenue_vip || 0;
            acc.costVip += i.cost_vip || 0;
            acc.profitVip += i.profit_vip || 0;
            acc.remainingVip += i.remaining_vip || 0;
            return acc;
        },
        {
            openReg: 0, transferReg: 0, totalReg: 0, soldReg: 0, revenueReg: 0, costReg: 0, profitReg: 0, remainingReg: 0,
            openVip: 0, transferVip: 0, totalVip: 0, soldVip: 0, revenueVip: 0, costVip: 0, profitVip: 0, remainingVip: 0
        }
    );

    const avgSellPriceAll = barTotals.sold > 0 ? Math.round(barTotals.revenue / barTotals.sold) : 0;

    const kitchenTotals = filteredKitchen.reduce(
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

    const selectedBarTerminalBlock = (t: 'REGULAR' | 'VIP') => {
        if (!selectedBarItem) return null;
        const isReg = t === 'REGULAR';
        const open = isReg ? selectedBarItem.open_reg : selectedBarItem.open_vip;
        const transfer = isReg ? selectedBarItem.transfer_reg : selectedBarItem.transfer_vip;
        const sold = isReg ? selectedBarItem.sold_reg : selectedBarItem.sold_vip;
        const revenue = isReg ? selectedBarItem.revenue_reg : selectedBarItem.revenue_vip;
        const profit = isReg ? selectedBarItem.profit_reg : selectedBarItem.profit_vip;
        const remaining = isReg ? selectedBarItem.remaining_reg : selectedBarItem.remaining_vip;

        const badge = isReg ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-purple-50 text-purple-700 border-purple-100';
        const title = isReg ? 'REGULAR BAR' : 'VIP BAR';

        return (
            <div className={`rounded-2xl border p-4 ${badge}`}>
                <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold tracking-widest">{title}</div>
                    <div className="text-xs font-bold">Open: {open}</div>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-3">
                    <div className="bg-white/60 rounded-xl p-3 border border-white">
                        <div className="text-[11px] font-bold text-gray-500">Transfers</div>
                        <div className="text-lg font-mono font-extrabold">+{transfer}</div>
                    </div>
                    <div className="bg-white/60 rounded-xl p-3 border border-white">
                        <div className="text-[11px] font-bold text-gray-500">Sold</div>
                        <div className="text-lg font-mono font-extrabold">-{sold}</div>
                    </div>
                    <div className="bg-white/60 rounded-xl p-3 border border-white">
                        <div className="text-[11px] font-bold text-gray-500">Revenue</div>
                        <div className="text-sm font-mono font-extrabold">Tsh {revenue.toLocaleString()}</div>
                    </div>
                    <div className="bg-white/60 rounded-xl p-3 border border-white">
                        <div className="text-[11px] font-bold text-gray-500">Profit</div>
                        <div className="text-sm font-mono font-extrabold">Tsh {profit.toLocaleString()}</div>
                    </div>
                </div>
                <div className="mt-3 bg-white/70 rounded-xl p-3 border border-white flex items-center justify-between">
                    <div className="text-[11px] font-bold text-gray-500">Remaining</div>
                    <div className="text-xl font-mono font-extrabold">{remaining}</div>
                </div>
            </div>
        );
    };

    const barDetailContent = selectedBarItem ? (
        <>
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-5 text-white">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <p className="text-indigo-200 text-xs font-bold uppercase">Selected Item</p>
                        <h3 className="text-xl font-bold mt-1 truncate">{selectedBarItem.item_name}</h3>
                        <p className="text-indigo-200 text-xs mt-2">Period: {startDate} to {endDate}</p>
                    </div>
                    <button onClick={() => setSelectedBarItem(null)} className="p-2 hover:bg-white/20 rounded-lg">
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                </div>
            </div>

            <div className="p-4 border-b border-gray-100 grid grid-cols-2 gap-3">
                <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-[11px] text-gray-400 font-bold uppercase">Store Qty</p>
                    <p className="text-2xl font-mono font-extrabold text-gray-800 mt-1">{selectedBarItem.store_qty}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-[11px] text-gray-400 font-bold uppercase">Stock Value</p>
                    <p className="text-lg font-mono font-extrabold text-gray-800 mt-1">Tsh {(selectedBarItem.store_qty * selectedBarItem.buying_price).toLocaleString()}</p>
                </div>
            </div>

            <div className="px-4 pb-4">
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                        <div className="text-[11px] font-bold text-gray-500">BUY (per unit)</div>
                        <div className="text-sm font-mono font-extrabold">Tsh {selectedBarItem.buying_price.toLocaleString()}</div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                        <div className="text-[11px] font-bold text-gray-500">AVG SELL (period)</div>
                        <div className="text-sm font-mono font-extrabold">Tsh {(
                            ((selectedBarItem.revenue_reg || 0) + (selectedBarItem.revenue_vip || 0)) > 0 && ((selectedBarItem.sold_reg || 0) + (selectedBarItem.sold_vip || 0)) > 0
                                ? Math.round(((selectedBarItem.revenue_reg || 0) + (selectedBarItem.revenue_vip || 0)) / ((selectedBarItem.sold_reg || 0) + (selectedBarItem.sold_vip || 0)))
                                : 0
                        ).toLocaleString()}</div>
                    </div>
                    <div className="mt-2 text-[11px] font-semibold text-indigo-700">
                        If AVG SELL is lower than BUY, profit becomes negative (often because BUY price was entered per crate instead of per bottle).
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? selectedBarTerminalBlock('REGULAR') : null}
                {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? selectedBarTerminalBlock('VIP') : null}
            </div>
        </>
    ) : null;

    const kitchenDetailContent = selectedKitchenItem ? (
        <>
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-5 text-white">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <p className="text-orange-200 text-xs font-bold uppercase">Selected Item</p>
                        <h3 className="text-xl font-bold mt-1 truncate">{selectedKitchenItem.item_name}</h3>
                        <p className="text-orange-200 text-xs mt-2">Period: {startDate} to {endDate}</p>
                    </div>
                    <button onClick={() => setSelectedKitchenItem(null)} className="p-2 hover:bg-white/20 rounded-lg">
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                </div>
            </div>

            <div className="p-4 space-y-3">
                <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
                    <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-gray-500 uppercase">Buy / Sell</div>
                        <div className="text-sm font-mono font-extrabold">Tsh {(selectedKitchenItem.purchase_price || 0).toLocaleString()} / {(selectedKitchenItem.price_regular || 0).toLocaleString()} / {(selectedKitchenItem.price_vip || 0).toLocaleString()}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-3">
                        <div className="bg-white rounded-xl p-3 border border-orange-100">
                            <div className="text-[11px] font-bold text-gray-500">Sold</div>
                            <div className="text-2xl font-mono font-extrabold text-blue-700">{kitchenMetrics(selectedKitchenItem).sold}</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-orange-100">
                            <div className="text-[11px] font-bold text-gray-500">Revenue</div>
                            <div className="text-sm font-mono font-extrabold text-green-700">Tsh {kitchenMetrics(selectedKitchenItem).amount.toLocaleString()}</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-orange-100">
                            <div className="text-[11px] font-bold text-gray-500">Cost</div>
                            <div className="text-sm font-mono font-extrabold text-gray-800">Tsh {kitchenMetrics(selectedKitchenItem).cost.toLocaleString()}</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-orange-100">
                            <div className="text-[11px] font-bold text-gray-500">Profit</div>
                            <div className={`text-sm font-mono font-extrabold ${kitchenMetrics(selectedKitchenItem).profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>Tsh {kitchenMetrics(selectedKitchenItem).profit.toLocaleString()}</div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    ) : null;

    const handleCreateFood = async () => {
        const name = addFoodName.trim();
        if (!name) {
            setAddFoodError('Food name is required');
            return;
        }

        const sell = Number(addFoodSellPrice);
        const sellVip = addFoodVipSellPrice.trim() === '' ? 0 : Number(addFoodVipSellPrice);
        const buy = addFoodPurchasePrice.trim() === '' ? 0 : Number(addFoodPurchasePrice);

        if (!Number.isFinite(sell) || sell <= 0) {
            setAddFoodError('Selling price must be a positive number');
            return;
        }

        if (!Number.isFinite(buy) || buy < 0) {
            setAddFoodError('Purchase price must be a valid number');
            return;
        }

        if (!Number.isFinite(sellVip) || sellVip < 0) {
            setAddFoodError('VIP selling price must be a valid number');
            return;
        }

        setAddFoodSaving(true);
        setAddFoodError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.admin}/foods`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    purchase_price: buy,
                    sell_price_regular: sell,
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

    return (
        <div className="flex flex-col lg:flex-row h-full gap-6">
            <div className="flex-1 space-y-6">
                {/* Header Area */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl lg:text-3xl font-bold text-gray-800 flex items-center">
                            <FontAwesomeIcon icon={faBoxes} className="mr-3 text-indigo-600" />
                            Global Stock Summary
                        </h2>
                        <p className="text-gray-500 mt-1">Unified view of Store, Bar, and Kitchen</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {view === 'KITCHEN' ? (
                            <button onClick={() => { setIsAddFoodOpen(true); setAddFoodError(null); }} className="bg-orange-50 text-orange-700 px-4 py-2 rounded-xl font-bold hover:bg-orange-100 transition-all flex items-center gap-2 border border-orange-100">
                                <FontAwesomeIcon icon={faPlus} /> Add Food
                            </button>
                        ) : null}
                        <button onClick={handleExportPDF} className="bg-red-50 text-red-600 px-4 py-2 rounded-xl font-bold hover:bg-red-100 transition-all flex items-center gap-2 border border-red-100">
                            <FontAwesomeIcon icon={faFilePdf} /> PDF Export
                        </button>
                    </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4 border-t pt-6">
                    <div className="flex bg-gray-100 p-1 rounded-xl">
                        <button onClick={() => { setView('BAR'); setSelectedKitchenItem(null); }} className={`px-6 py-2 rounded-lg font-bold transition-all ${view === 'BAR' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                            <FontAwesomeIcon icon={faCocktail} className="mr-2" /> Bar items
                        </button>
                        <button onClick={() => { setView('KITCHEN'); setSelectedBarItem(null); }} className={`px-6 py-2 rounded-lg font-bold transition-all ${view === 'KITCHEN' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                            <FontAwesomeIcon icon={faUtensils} className="mr-2" /> Kitchen items
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        <FontAwesomeIcon icon={faCalendarAlt} className="text-gray-400" />
                        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                        <span className="text-gray-400">to</span>
                        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                    </div>

                    <div className="relative flex-1 min-w-[200px]">
                        <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Search item..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg outline-none" />
                    </div>
                </div>
            </div>

            {error ? (
                <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-xl p-3 text-sm font-semibold">
                    {error}
                </div>
            ) : null}

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Items</p>
                            <p className="text-3xl font-bold text-gray-800 mt-1">
                                {view === 'BAR' ? filteredBar.length : filteredKitchen.length}
                            </p>
                        </div>
                        <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faBoxes} className="text-indigo-600 text-xl" />
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Sold Qty</p>
                            <p className="text-3xl font-bold text-gray-800 mt-1">
                                {view === 'BAR' ? barTotals.sold.toLocaleString() : kitchenTotals.sold.toLocaleString()}
                            </p>
                        </div>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${view === 'BAR' ? 'bg-blue-100' : 'bg-orange-100'}`}>
                            <FontAwesomeIcon icon={view === 'BAR' ? faCocktail : faUtensils} className={`text-xl ${view === 'BAR' ? 'text-blue-600' : 'text-orange-600'}`} />
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Revenue</p>
                            <p className="text-2xl font-bold text-gray-800 mt-1">
                                Tsh {(view === 'BAR' ? barTotals.revenue : kitchenTotals.revenue).toLocaleString()}
                            </p>
                        </div>
                        <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                            <FontAwesomeIcon icon={faCoins} className="text-green-600 text-xl" />
                        </div>
                    </div>
                </div>

                <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-5 ${view === 'BAR' && barTotals.profit < 0 ? 'border-red-200 bg-red-50' : ''}`}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-gray-400 uppercase">Profit</p>
                            <p className={`text-2xl font-bold mt-1 ${(view === 'BAR' ? barTotals.profit : kitchenTotals.profit) < 0 ? 'text-red-700' : 'text-gray-800'}`}>
                                Tsh {(view === 'BAR' ? barTotals.profit : kitchenTotals.profit).toLocaleString()}
                            </p>
                        </div>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${(view === 'BAR' ? barTotals.profit : kitchenTotals.profit) < 0 ? 'bg-red-100' : 'bg-emerald-100'}`}>
                            <FontAwesomeIcon icon={(view === 'BAR' ? barTotals.profit : kitchenTotals.profit) < 0 ? faArrowDown : faArrowUp} className={`${(view === 'BAR' ? barTotals.profit : kitchenTotals.profit) < 0 ? 'text-red-600' : 'text-emerald-600'} text-xl`} />
                        </div>
                    </div>
                </div>
            </div>

            {view === 'BAR' && !loading && barTotals.profit < 0 ? (
                <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">
                    Profit is negative. Check Store buying prices (they must be per bottle/unit, not per crate). Avg sell (period): Tsh {avgSellPriceAll.toLocaleString()}.
                </div>
            ) : null}

            {view === 'BAR' ? (
                <div className="space-y-4">
                    {/* Bar Sub-Filter */}
                    <div className="flex gap-2">
                        {['BOTH', 'REGULAR', 'VIP'].map(t => (
                            <button key={t} onClick={() => setTerminalFilter(t as any)} className={`px-4 py-1 rounded-full text-xs font-bold border transition-all ${terminalFilter === t ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-200 hover:border-indigo-300'}`}>
                                {t}
                            </button>
                        ))}
                    </div>

                    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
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
                                            <th colSpan={8} className="px-3 py-4 text-xs font-bold uppercase text-center bg-indigo-700">Regular</th>
                                        ) : null}
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                            <th colSpan={8} className="px-3 py-4 text-xs font-bold uppercase text-center bg-purple-700">VIP</th>
                                        ) : null}
                                        <th rowSpan={2} className="px-3 py-4 text-xs font-bold uppercase text-center">Trend</th>
                                    </tr>
                                    <tr>
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                            <>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Opening</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Transfers</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Total</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Sold</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Revenue</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Cost</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Profit</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-indigo-800">Remaining</th>
                                            </>
                                        ) : null}
                                        {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                            <>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Opening</th>
                                                <th className="px-3 py-3 text-[11px] font-extrabold uppercase text-right bg-purple-800">Transfers</th>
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
                                        <tr><td colSpan={24} className="p-10 text-center text-gray-400 uppercase font-mono tracking-widest animate-pulse">Computing Global Inventory...</td></tr>
                                    ) : filteredBar.length === 0 ? (
                                        <tr><td colSpan={24} className="p-10 text-center text-gray-400">No data for this period</td></tr>
                                    ) : (
                                        filteredBar.map((item, idx) => (
                                            <tr
                                                key={idx}
                                                onClick={() => setSelectedBarItem(item)}
                                                className={`hover:bg-gray-50 transition-colors cursor-pointer ${selectedBarItem?.item_name === item.item_name ? 'bg-indigo-50' : ''}`}
                                            >
                                                <td className="px-4 py-3 font-bold text-gray-800 sticky left-0 bg-white shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                                                    <div className="flex items-center justify-between">
                                                        <span className="truncate">{item.item_name}</span>
                                                        <FontAwesomeIcon icon={selectedBarItem?.item_name === item.item_name ? faChevronDown : faChevronRight} className="text-gray-300 ml-2" />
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
                                        <tr className="bg-gray-200 border-t-2 border-gray-300">
                                            <td className="px-4 py-2 text-[11px] font-extrabold text-gray-700 uppercase tracking-wider sticky left-0 bg-gray-200">
                                                Item
                                            </td>
                                            <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">
                                                Store Qty
                                            </td>
                                            <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">
                                                Buy @
                                            </td>
                                            <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">
                                                Sell (Reg)
                                            </td>
                                            <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">
                                                Sell (VIP)
                                            </td>

                                            {(terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? (
                                                <>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Open</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Trans</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Total</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Sold</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Rev</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Cost</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Profit</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">Reg Rem</td>
                                                </>
                                            ) : null}

                                            {(terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? (
                                                <>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Open</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Trans</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Total</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Sold</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Rev</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Cost</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Profit</td>
                                                    <td className="px-3 py-2 text-right text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">VIP Rem</td>
                                                </>
                                            ) : null}

                                            <td className="px-3 py-2 text-center text-[11px] font-extrabold text-gray-700 uppercase tracking-wider">
                                                Trend
                                            </td>
                                        </tr>
                                        <tr className="bg-gray-100 border-t-2 border-gray-200">
                                            <td
                                                colSpan={
                                                    5 +
                                                    ((terminalFilter === 'BOTH' || terminalFilter === 'REGULAR') ? 8 : 0) +
                                                    ((terminalFilter === 'BOTH' || terminalFilter === 'VIP') ? 8 : 0) +
                                                    1
                                                }
                                                className="px-4 py-2 text-xs font-extrabold text-gray-600 tracking-widest"
                                            >
                                                TOTAL SUMMARY (Store Qty: SUM, Buy @: AVG)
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
                    {/* Kitchen Sub-Filter */}
                    <div className="flex gap-2">
                        {['BOTH', 'REGULAR', 'VIP'].map(t => (
                            <button key={t} onClick={() => setKitchenTerminalFilter(t as any)} className={`px-4 py-1 rounded-full text-xs font-bold border transition-all ${kitchenTerminalFilter === t ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-gray-500 border-gray-200 hover:border-orange-300'}`}>
                                {t}
                            </button>
                        ))}
                    </div>

                    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left min-w-[980px]">
                            <thead className="bg-orange-600 text-white">
                                <tr>
                                    <th className="px-6 py-4">Food Item</th>
                                    <th className="px-6 py-4 text-right">Buy @</th>
                                    <th className="px-6 py-4 text-right">Sell (Reg)</th>
                                    <th className="px-6 py-4 text-right">Sell (VIP)</th>
                                    <th className="px-6 py-4 text-right">Qty Sold</th>
                                    <th className="px-6 py-4 text-right">Revenue</th>
                                    <th className="px-6 py-4 text-right">Cost</th>
                                    <th className="px-6 py-4 text-right">Profit</th>
                                    <th className="px-6 py-4 text-center">Trend</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr><td colSpan={9} className="p-10 text-center animate-pulse">Loading Kitchen Stats...</td></tr>
                                ) : filteredKitchen.length === 0 ? (
                                    <tr><td colSpan={9} className="p-10 text-center text-gray-400">No kitchen sales found</td></tr>
                                ) : (
                                    filteredKitchen.map((item, idx) => (
                                        (() => {
                                            const m = kitchenMetrics(item);
                                            return (
                                        <tr
                                            key={idx}
                                            onClick={() => setSelectedKitchenItem(item)}
                                            className={`hover:bg-orange-50/30 cursor-pointer ${selectedKitchenItem?.item_name === item.item_name ? 'bg-orange-50' : ''}`}
                                        >
                                            <td className="px-6 py-4 font-bold text-gray-800">{item.item_name}</td>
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
                                        </tr>
                                            );
                                        })()
                                    ))
                                )}
                            </tbody>
                            {!loading && filteredKitchen.length > 0 ? (
                                <tfoot>
                                    <tr className="bg-orange-200 border-t-2 border-orange-300">
                                        <td className="px-6 py-2 text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Food Item</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Buy @</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Sell (Reg)</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Sell (VIP)</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Qty Sold</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Revenue</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Cost</td>
                                        <td className="px-6 py-2 text-right text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Profit</td>
                                        <td className="px-6 py-2 text-center text-[11px] font-extrabold text-orange-800 uppercase tracking-wider">Trend</td>
                                    </tr>
                                    <tr className="bg-orange-100 border-t-2 border-orange-200">
                                        <td colSpan={9} className="px-6 py-2 text-xs font-extrabold text-orange-700 tracking-widest">
                                            TOTAL SUMMARY (Qty Sold / Revenue / Cost / Profit follow filter)
                                        </td>
                                    </tr>
                                    <tr className="bg-orange-50 border-t-2 border-orange-200">
                                        <td className="px-6 py-4 font-extrabold text-orange-900">TOTAL</td>
                                        <td className="px-6 py-4" />
                                        <td className="px-6 py-4" />
                                        <td className="px-6 py-4" />
                                        <td className="px-6 py-4 text-right font-mono font-extrabold text-blue-700">{kitchenTotals.sold.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right font-mono font-extrabold text-green-700">Tsh {kitchenTotals.revenue.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right font-mono font-extrabold text-gray-800">Tsh {kitchenTotals.cost.toLocaleString()}</td>
                                        <td className={`px-6 py-4 text-right font-mono font-black ${kitchenTotals.profit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>Tsh {kitchenTotals.profit.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-center font-bold text-gray-400">—</td>
                                    </tr>
                                </tfoot>
                            ) : null}
                        </table>
                    </div>
                </div>
                </div>
            )}
            </div>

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
                                    <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-sm font-semibold">
                                        {addFoodError}
                                    </div>
                                ) : null}

                                <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">Food name</div>
                                    <input value={addFoodName} onChange={(e) => setAddFoodName(e.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none" placeholder="e.g. Chicken Wings" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 mb-1">Purchase price (optional)</div>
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
                                <button onClick={() => setIsAddFoodOpen(false)} disabled={addFoodSaving} className="px-4 py-2 rounded-xl font-bold border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                                    Cancel
                                </button>
                                <button onClick={handleCreateFood} disabled={addFoodSaving} className="px-5 py-2 rounded-xl font-bold bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50">
                                    {addFoodSaving ? 'Saving...' : 'Save Food'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            {/* Desktop Side Panel */}
            {view === 'BAR' && selectedBarItem ? (
                <div className="hidden lg:flex w-[420px] bg-white rounded-2xl shadow-lg border border-gray-200 flex-col overflow-hidden">
                    {barDetailContent}
                </div>
            ) : null}

            {view === 'KITCHEN' && selectedKitchenItem ? (
                <div className="hidden lg:flex w-[420px] bg-white rounded-2xl shadow-lg border border-gray-200 flex-col overflow-hidden">
                    {kitchenDetailContent}
                </div>
            ) : null}

            {/* Mobile Bottom Sheet */}
            {view === 'BAR' && selectedBarItem ? (
                <div className="lg:hidden fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedBarItem(null)} />
                    <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden">
                        {barDetailContent}
                    </div>
                </div>
            ) : null}

            {view === 'KITCHEN' && selectedKitchenItem ? (
                <div className="lg:hidden fixed inset-0 z-50">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedKitchenItem(null)} />
                    <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden">
                        {kitchenDetailContent}
                    </div>
                </div>
            ) : null}
        </div>
    );
};

export default GlobalStock;
