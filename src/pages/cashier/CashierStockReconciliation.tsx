import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarAlt, faFilePdf, faRedo, faSearch } from '@fortawesome/free-solid-svg-icons';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { API_ENDPOINTS } from '../../config/api';
import { getBusinessDayRange } from '../../utils/businessDay';

interface BarStockItem {
    store_item_id?: number | null;
    regular_item_id?: number | null;
    vip_item_id?: number | null;
    item_name: string;
    store_qty: number;
    buying_price: number;
    open_reg: number;
    open_vip: number;
    transfer_reg: number;
    transfer_vip: number;
    sold_reg: number;
    sold_vip: number;
    price_reg: number;
    price_vip: number;
}

type TerminalFilter = 'REGULAR' | 'VIP';

type EditableFields = {
    opening: string;
    transfers: string;
    sold: string;
};

type EditMap = Record<string, EditableFields>;

const formatNum = (v: any) => (Number(v || 0)).toLocaleString();
const formatMoney = (v: any) => `Tsh ${formatNum(v)}`;

const numOr0 = (v: any) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

const downloadBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
};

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
    } catch {
    }

    const pdfBlob = doc.output('blob');
    downloadBlob(pdfBlob, fileName);
};

const getPreviousBusinessDate = () => {
    const bd = getBusinessDayRange();
    const prev = new Date(bd.startDate);
    prev.setDate(prev.getDate() - 1);
    return prev.toISOString().slice(0, 10);
};

const storageKey = (startDate: string, endDate: string, terminal: TerminalFilter) => `cashier_reconcile_${startDate}_${endDate}_${terminal}`;

const CashierStockReconciliation: React.FC = () => {
    const [barData, setBarData] = useState<BarStockItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const defaultBusinessDate = useMemo(() => getPreviousBusinessDate(), []);
    const [startDate, setStartDate] = useState(defaultBusinessDate);
    const [endDate, setEndDate] = useState(defaultBusinessDate);

    const [terminalFilter, setTerminalFilter] = useState<TerminalFilter>('REGULAR');
    const [searchTerm, setSearchTerm] = useState('');

    const [edits, setEdits] = useState<EditMap>({});

    const loadEdits = useCallback(
        (terminal: TerminalFilter) => {
            try {
                const raw = localStorage.getItem(storageKey(startDate, endDate, terminal));
                if (!raw) return {};
                const parsed = JSON.parse(raw);
                return parsed && typeof parsed === 'object' ? (parsed as EditMap) : {};
            } catch {
                return {};
            }
        },
        [startDate, endDate]
    );

    useEffect(() => {
        setEdits(loadEdits(terminalFilter));
    }, [terminalFilter, loadEdits]);

    const persistEdits = (terminal: TerminalFilter, next: EditMap) => {
        try {
            localStorage.setItem(storageKey(startDate, endDate, terminal), JSON.stringify(next));
        } catch {
        }
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_ENDPOINTS.cashier}/stock/global-summary?startDate=${startDate}&endDate=${endDate}`);
            const result = await res.json();
            if (result.success) {
                setBarData(result.bar || []);
            } else {
                setError(result.error || 'Failed to load stock summary');
            }
        } catch (e) {
            console.error('Cashier reconciliation fetch error:', e);
            setError('Cannot reach backend stock summary endpoint');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const onChangeStartDate = (v: string) => {
        setStartDate(v);
        if (v && endDate && v > endDate) {
            setEndDate(v);
        }
    };

    const onChangeEndDate = (v: string) => {
        setEndDate(v);
        if (v && startDate && v < startDate) {
            setStartDate(v);
        }
    };

    const filteredBar = useMemo(() => {
        const s = searchTerm.trim().toLowerCase();
        const data = barData || [];
        if (!s) return data;
        return data.filter((i) => String(i.item_name || '').toLowerCase().includes(s));
    }, [barData, searchTerm]);

    const getBase = (item: BarStockItem) => {
        if (terminalFilter === 'VIP') {
            return {
                opening: numOr0(item.open_vip),
                transfers: numOr0(item.transfer_vip),
                sold: numOr0(item.sold_vip),
                price: numOr0(item.price_vip)
            };
        }

        return {
            opening: numOr0(item.open_reg),
            transfers: numOr0(item.transfer_reg),
            sold: numOr0(item.sold_reg),
            price: numOr0(item.price_reg)
        };
    };

    const computed = useMemo(() => {
        return filteredBar.map((item) => {
            const base = getBase(item);
            const key = item.item_name;
            const user = edits[key];

            const opening = user && user.opening !== undefined && user.opening !== '' ? numOr0(user.opening) : base.opening;
            const transfers = user && user.transfers !== undefined && user.transfers !== '' ? numOr0(user.transfers) : base.transfers;
            const sold = user && user.sold !== undefined && user.sold !== '' ? numOr0(user.sold) : base.sold;

            const total = opening + transfers;
            const remaining = total - sold;
            const revenue = sold * base.price;
            const cost = sold * numOr0(item.buying_price);
            const profit = revenue - cost;

            return {
                item,
                opening,
                transfers,
                total,
                sold,
                remaining,
                revenue,
                cost,
                profit
            };
        });
    }, [filteredBar, edits, terminalFilter]);

    const totals = useMemo(() => {
        return computed.reduce(
            (acc, r) => {
                acc.sold += r.sold;
                acc.revenue += r.revenue;
                acc.cost += r.cost;
                acc.profit += r.profit;
                return acc;
            },
            { sold: 0, revenue: 0, cost: 0, profit: 0 }
        );
    }, [computed]);

    const setField = (itemName: string, field: keyof EditableFields, value: string) => {
        const prev: EditableFields = edits[itemName] || { opening: '', transfers: '', sold: '' };
        const next: EditMap = {
            ...edits,
            [itemName]: {
                ...prev,
                [field]: value
            }
        };
        setEdits(next);
        persistEdits(terminalFilter, next);
    };

    const resetEdits = () => {
        setEdits({});
        persistEdits(terminalFilter, {});
    };

    const exportExcel = () => {
        const titleRows = [
            ['Date Range', startDate === endDate ? startDate : `${startDate} to ${endDate}`, 'Terminal', terminalFilter],
            []
        ];

        const headers = [
            'Item',
            'Buying Price',
            'Selling Price',
            'Opening',
            'Transfers',
            'Total',
            'Sold',
            'Remaining',
            'Revenue',
            'Cost',
            'Profit'
        ];

        const aoa: any[][] = [...titleRows, headers];

        computed.forEach((r) => {
            const base = getBase(r.item);
            aoa.push([
                r.item.item_name,
                numOr0(r.item.buying_price),
                numOr0(base.price),
                r.opening,
                r.transfers,
                null,
                r.sold,
                null,
                null,
                null,
                null
            ]);
        });

        aoa.push([]);
        aoa.push(['TOTAL', null, null, null, null, null, null, null, null, null, null]);

        const ws = XLSX.utils.aoa_to_sheet(aoa);

        const startDataRow = 4;
        const endDataRow = 3 + computed.length;
        for (let row = startDataRow; row <= endDataRow; row++) {
            ws[`F${row}`] = { t: 'n', f: `D${row}+E${row}` };
            ws[`H${row}`] = { t: 'n', f: `F${row}-G${row}` };
            ws[`I${row}`] = { t: 'n', f: `G${row}*C${row}` };
            ws[`J${row}`] = { t: 'n', f: `G${row}*B${row}` };
            ws[`K${row}`] = { t: 'n', f: `I${row}-J${row}` };
        }

        const totalsRow = 5 + computed.length;
        if (computed.length > 0) {
            ws[`G${totalsRow}`] = { t: 'n', f: `SUM(G${startDataRow}:G${endDataRow})` };
            ws[`I${totalsRow}`] = { t: 'n', f: `SUM(I${startDataRow}:I${endDataRow})` };
            ws[`J${totalsRow}`] = { t: 'n', f: `SUM(J${startDataRow}:J${endDataRow})` };
            ws[`K${totalsRow}`] = { t: 'n', f: `SUM(K${startDataRow}:K${endDataRow})` };
        } else {
            ws[`G${totalsRow}`] = { t: 'n', v: 0 };
            ws[`I${totalsRow}`] = { t: 'n', v: 0 };
            ws[`J${totalsRow}`] = { t: 'n', v: 0 };
            ws[`K${totalsRow}`] = { t: 'n', v: 0 };
        }

        const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:A1');
        const cols: { wch: number }[] = [];
        for (let c = range.s.c; c <= range.e.c; c++) {
            let max = 10;
            for (let r = range.s.r; r <= range.e.r; r++) {
                const cell = ws[XLSX.utils.encode_cell({ r, c })];
                if (!cell) continue;
                const text = cell.w || (cell.v !== undefined ? String(cell.v) : cell.f ? String(cell.f) : '');
                max = Math.max(max, Math.min(40, text.length + 2));
            }
            cols.push({ wch: max });
        }
        ws['!cols'] = cols;

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Reconciliation');

        const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
        const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const name = `Reconciliation_${startDate}_${endDate}_${terminalFilter}.xlsx`;
        downloadBlob(blob, name);
    };

    const exportPdf = async () => {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua);
        const iosWindow = isIOS ? window.open('', '_blank') : null;

        const title = 'Cashier Stock Reconciliation';
        const generatedAt = new Date().toLocaleString();

        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
        doc.setFontSize(12);
        doc.text(title, 40, 36);
        doc.setFontSize(9);
        doc.text(`Date Range: ${startDate === endDate ? startDate : `${startDate} to ${endDate}`}   Terminal: ${terminalFilter}   Generated: ${generatedAt}`, 40, 54);

        const cols = ['Item', 'Buying Price', 'Selling Price', 'Opening', 'Transfers', 'Total', 'Sold', 'Remaining', 'Revenue', 'Cost', 'Profit'];
        const rows = computed.map((r) => {
            const base = getBase(r.item);
            return [
                r.item.item_name,
                numOr0(r.item.buying_price),
                numOr0(base.price),
                r.opening,
                r.transfers,
                r.total,
                r.sold,
                r.remaining,
                r.revenue,
                r.cost,
                r.profit
            ];
        });

        autoTable(doc, {
            head: [cols],
            body: rows,
            startY: 72,
            styles: { fontSize: 8 },
            headStyles: { fillColor: [13, 148, 136] },
            alternateRowStyles: { fillColor: [248, 250, 252] }
        });

        const fileName = `Reconciliation_${startDate}_${endDate}_${terminalFilter}.pdf`;
        downloadPdf(doc, fileName, iosWindow);
    };

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
                <div className="bg-gradient-to-r from-teal-600 to-cyan-700 px-4 sm:px-6 py-6 text-white">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold">Reconciliation</h1>
                            <p className="text-teal-100 mt-1">Previous business day adjustments (export only)</p>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
                            <button
                                onClick={exportExcel}
                                className="bg-white/10 hover:bg-white/20 px-4 py-3 sm:py-2 rounded-xl font-bold transition-all border border-white/20 w-full sm:w-auto"
                            >
                                Excel Export
                            </button>
                            <button
                                onClick={exportPdf}
                                className="bg-white/10 hover:bg-white/20 px-4 py-3 sm:py-2 rounded-xl font-bold transition-all border border-white/20 flex items-center justify-center gap-2 w-full sm:w-auto"
                            >
                                <FontAwesomeIcon icon={faFilePdf} /> PDF Export
                            </button>
                        </div>
                    </div>

                    <div className="mt-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-3 flex items-start gap-3">
                                <FontAwesomeIcon icon={faCalendarAlt} />
                                <div>
                                    <div className="text-xs text-teal-100">Date Range</div>
                                    <div className="mt-2 flex flex-col sm:flex-row gap-2">
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => onChangeStartDate(e.target.value)}
                                            className="w-full sm:w-auto bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-sm font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-white/30"
                                        />
                                        <input
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => onChangeEndDate(e.target.value)}
                                            className="w-full sm:w-auto bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-sm font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-white/30"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white/10 border border-white/20 rounded-xl p-1 flex">
                                <button
                                    onClick={() => setTerminalFilter('REGULAR')}
                                    className={`px-4 py-2 rounded-lg font-bold transition-all ${terminalFilter === 'REGULAR' ? 'bg-white text-teal-700' : 'text-white hover:bg-white/10'}`}
                                >
                                    Regular
                                </button>
                                <button
                                    onClick={() => setTerminalFilter('VIP')}
                                    className={`px-4 py-2 rounded-lg font-bold transition-all ${terminalFilter === 'VIP' ? 'bg-white text-teal-700' : 'text-white hover:bg-white/10'}`}
                                >
                                    VIP
                                </button>
                            </div>

                            <button
                                onClick={fetchData}
                                className="bg-white/10 hover:bg-white/20 px-4 py-3 rounded-xl font-bold transition-all border border-white/20 flex items-center gap-2"
                            >
                                <FontAwesomeIcon icon={faRedo} /> Refresh
                            </button>

                            <button
                                onClick={resetEdits}
                                className="bg-white/10 hover:bg-white/20 px-4 py-3 rounded-xl font-bold transition-all border border-white/20"
                            >
                                Reset Edits
                            </button>
                        </div>

                        <div className="relative w-full lg:w-96">
                            <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70" />
                            <input
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search item..."
                                className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/10 border border-white/20 placeholder:text-white/60 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-white/40"
                            />
                        </div>
                    </div>
                </div>

                <div className="p-4 sm:p-6">
                    {error && (
                        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 font-semibold">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                            <div className="text-xs text-gray-500 font-bold">Qty Sold</div>
                            <div className="text-2xl font-extrabold text-gray-900 mt-1">{formatNum(totals.sold)}</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                            <div className="text-xs text-gray-500 font-bold">Revenue</div>
                            <div className="text-2xl font-extrabold text-gray-900 mt-1">{formatMoney(totals.revenue)}</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                            <div className="text-xs text-gray-500 font-bold">Cost</div>
                            <div className="text-2xl font-extrabold text-gray-900 mt-1">{formatMoney(totals.cost)}</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                            <div className="text-xs text-gray-500 font-bold">Profit</div>
                            <div className={`text-2xl font-extrabold mt-1 ${totals.profit < 0 ? 'text-red-600' : 'text-green-700'}`}>{formatMoney(totals.profit)}</div>
                        </div>
                    </div>

                    <div className="space-y-4 md:hidden">
                        {loading ? (
                            <div className="px-4 py-10 text-center text-gray-500 font-semibold border border-gray-200 rounded-2xl">Loading...</div>
                        ) : computed.length === 0 ? (
                            <div className="px-4 py-10 text-center text-gray-500 font-semibold border border-gray-200 rounded-2xl">No items</div>
                        ) : (
                            computed.map((r) => (
                                <div key={r.item.item_name} className="border border-gray-200 rounded-2xl overflow-hidden">
                                    <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                                        <div className="text-sm font-extrabold text-gray-900">{r.item.item_name}</div>
                                    </div>

                                    <div className="p-4 space-y-4">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Opening</div>
                                                <input
                                                    value={edits[r.item.item_name]?.opening ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'opening', e.target.value)}
                                                    placeholder={String(getBase(r.item).opening)}
                                                    inputMode="decimal"
                                                    className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Transfers</div>
                                                <input
                                                    value={edits[r.item.item_name]?.transfers ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'transfers', e.target.value)}
                                                    placeholder={String(getBase(r.item).transfers)}
                                                    inputMode="decimal"
                                                    className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Sold</div>
                                                <input
                                                    value={edits[r.item.item_name]?.sold ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'sold', e.target.value)}
                                                    placeholder={String(getBase(r.item).sold)}
                                                    inputMode="decimal"
                                                    className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Remaining</div>
                                                <div className={`mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border ${r.remaining < 0 ? 'border-red-200 bg-red-50 text-red-700' : 'border-gray-200 bg-gray-50 text-gray-900'}`}>
                                                    {formatNum(r.remaining)}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Total</div>
                                                <div className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 font-bold">{formatNum(r.total)}</div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Revenue</div>
                                                <div className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-900">{formatMoney(r.revenue)}</div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Cost</div>
                                                <div className="mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-900">{formatMoney(r.cost)}</div>
                                            </div>
                                            <div>
                                                <div className="text-[11px] font-extrabold text-gray-500">Profit</div>
                                                <div className={`mt-1 w-full text-right font-mono text-xs px-3 py-2 rounded-xl border ${r.profit < 0 ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-800'} font-bold`}>
                                                    {formatMoney(r.profit)}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-2xl">
                        <table className="min-w-full">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-extrabold text-gray-600">Item</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Opening</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Transfers</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Total</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Sold</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Remaining</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Revenue</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Cost</th>
                                    <th className="px-4 py-3 text-right text-xs font-extrabold text-gray-600">Profit</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={9} className="px-4 py-10 text-center text-gray-500 font-semibold">Loading...</td>
                                    </tr>
                                ) : computed.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="px-4 py-10 text-center text-gray-500 font-semibold">No items</td>
                                    </tr>
                                ) : (
                                    computed.map((r) => (
                                        <tr key={r.item.item_name} className="border-b border-gray-100 hover:bg-gray-50">
                                            <td className="px-4 py-3 text-sm font-extrabold text-gray-800">{r.item.item_name}</td>
                                            <td className="px-4 py-3 text-right">
                                                <input
                                                    value={edits[r.item.item_name]?.opening ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'opening', e.target.value)}
                                                    placeholder={String(getBase(r.item).opening)}
                                                    className="w-24 text-right font-mono text-xs px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <input
                                                    value={edits[r.item.item_name]?.transfers ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'transfers', e.target.value)}
                                                    placeholder={String(getBase(r.item).transfers)}
                                                    className="w-24 text-right font-mono text-xs px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs font-bold">{formatNum(r.total)}</td>
                                            <td className="px-4 py-3 text-right">
                                                <input
                                                    value={edits[r.item.item_name]?.sold ?? ''}
                                                    onChange={(e) => setField(r.item.item_name, 'sold', e.target.value)}
                                                    placeholder={String(getBase(r.item).sold)}
                                                    className="w-24 text-right font-mono text-xs px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-200"
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-right font-mono text-xs font-bold ${r.remaining < 0 ? 'text-red-700' : 'text-gray-900'}`}>{formatNum(r.remaining)}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs">{formatMoney(r.revenue)}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs">{formatMoney(r.cost)}</td>
                                            <td className={`px-4 py-3 text-right font-mono text-xs font-bold ${r.profit < 0 ? 'text-red-700' : 'text-green-700'}`}>{formatMoney(r.profit)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CashierStockReconciliation;
