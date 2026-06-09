import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarAlt, faUsers, faUserCheck, faMoneyBillWave, faExclamationTriangle, faTimes, faRedo, faCheckCircle, faPrint, faDownload, faList, faCheck, faTrash } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import { getBusinessDayRange } from '../../utils/businessDay';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CustomStockSummaryModal from '../../components/CustomStockSummaryModal';

interface MenuItem {
    id: number;
    name: string;
    category: string;
}

interface DailySheetRecord {
    id: number;
    timestamp: string;
    table_id: number;
    waiter_id: number;
    waiter_name: string;
    terminal_role: string;
    action_type: string;
    item_name: string;
    qty?: number;
    total_line: number;
    collected: number;
    collected_by: string | null;
    collected_at: string | null;
}

interface WaiterSummary {
    waiter_name: string;
    date: string;
    waiter_id: number;
    total_bills: number;
    collected_bills: number;
    pending_bills: number;
    total_revenue: number;
    collected_revenue: number;
    pending_revenue: number;
    records: DailySheetRecord[];
}

const CashierDailySheet: React.FC = () => {
    const location = useLocation();
    const [records, setRecords] = useState<DailySheetRecord[]>([]);
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
    // Initialize to current business day
    const businessDay = getBusinessDayRange();
    const [startDate, setStartDate] = useState(businessDay.start.slice(0, 10));
    const [endDate, setEndDate] = useState(businessDay.start.slice(0, 10));
    const [terminalFilter, setTerminalFilter] = useState('ALL');
    const [loading, setLoading] = useState(false);
    const [selectedWaiter, setSelectedWaiter] = useState<WaiterSummary | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportTarget, setReportTarget] = useState<'REGULAR' | 'VIP' | 'KITCHEN'>('REGULAR');
    const [reportBusy, setReportBusy] = useState(false);
    const [markAllBusy, setMarkAllBusy] = useState(false);
    const [includeBreakdown, setIncludeBreakdown] = useState(true);

    const [showCustomStockSummary, setShowCustomStockSummary] = useState(false);
    const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

    const cashierName = localStorage.getItem('cashier_name') || 'Cashier';
    const waiterData = JSON.parse(localStorage.getItem('waiter') || '{}');
    const cashierWaiterId = localStorage.getItem('cashier_waiter_id');
    const cashierIsGhost = localStorage.getItem('cashier_is_ghost');
    const isGhostUser = Number(waiterData?.is_ghost || cashierIsGhost || 0) === 1 || cashierName === 'Ghost Master';

    const getBusinessDateFromTimestamp = (timestamp: string): string => {
        if (!timestamp) return 'Various';
        const normalized = (timestamp.includes('T') ? timestamp.replace('T', ' ') : timestamp).slice(0, 19);
        const [datePart, timePart] = normalized.split(' ');
        if (!datePart || !timePart) return datePart || 'Various';
        if (timePart <= '05:59:00') {
            const d = new Date(`${datePart}T00:00:00Z`);
            if (Number.isNaN(d.getTime())) return datePart;
            d.setUTCDate(d.getUTCDate() - 1);
            const pad = (n: number) => String(n).padStart(2, '0');
            return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
        }
        return datePart;
    };

    const setQuickDate = (preset: 'today' | 'week' | 'month') => {
        const businessDay = getBusinessDayRange();
        const today = businessDay.start.slice(0, 10); // Business day date

        if (preset === 'today') {
            setStartDate(today);
            setEndDate(today);
        } else if (preset === 'week') {
            const weekAgo = new Date(businessDay.start);
            weekAgo.setDate(weekAgo.getDate() - 7);
            setStartDate(weekAgo.toISOString().split('T')[0]);
            setEndDate(today);
        } else if (preset === 'month') {
            const monthAgo = new Date(businessDay.start);
            monthAgo.setDate(monthAgo.getDate() - 30);
            setStartDate(monthAgo.toISOString().split('T')[0]);
            setEndDate(today);
        }
    };

    useEffect(() => {
        fetchRecords();
    }, [startDate, endDate, terminalFilter]);

    useEffect(() => {
        fetchMenuItems();
    }, []);

    useEffect(() => {
        const st: any = (location as any)?.state;
        if (st?.openCustomStockSummary) {
            setShowCustomStockSummary(true);
        }
    }, [location]);

    const fetchMenuItems = async () => {
        try {
            const [regularRes, vipRes, kitchenRes] = await Promise.all([
                fetch(`${API_ENDPOINTS.regular}/items`),
                fetch(`${API_ENDPOINTS.vip}/items`),
                fetch(`${API_ENDPOINTS.items}?requires_kitchen=1&terminal_role=KITCHEN`)
            ]);

            const regularData = await regularRes.json();
            const vipData = await vipRes.json();
            const kitchenData = await kitchenRes.json();

            const regularItems: MenuItem[] = regularData?.success ? (regularData.items || []) : [];
            const vipItems: MenuItem[] = vipData?.success ? (vipData.items || []) : [];
            const kitchenItems: MenuItem[] = kitchenData?.success ? (kitchenData.items || []) : [];

            const merged = [...regularItems, ...vipItems, ...kitchenItems];
            const seen = new Set<string>();
            const unique: MenuItem[] = [];
            for (const it of merged) {
                const key = String(it?.name || '').trim().toLowerCase();
                if (!key) continue;
                if (seen.has(key)) continue;
                seen.add(key);
                unique.push(it);
            }
            unique.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
            setMenuItems(unique);
        } catch (error) {
            console.error('Failed to fetch menu items for custom stock summary:', error);
        }
    };

    const fetchRecords = async () => {
        setLoading(true);
        console.log('📅 Fetching records with filters:', { startDate, endDate, terminalFilter });

        try {
            let url = `${API_ENDPOINTS.cashier}/v2/daily-sheet?`;
            const params = new URLSearchParams();
            params.append('startDate', startDate);
            params.append('endDate', endDate);
            params.append('terminal', terminalFilter);
            params.append('actionType', 'all');
            params.append('_t', Date.now().toString());

            const fullUrl = url + params.toString();
            console.log('🌐 Request URL:', fullUrl);

            const response = await fetch(fullUrl, {
                headers: {
                    'Cache-Control': 'no-cache',
                    'Pragma': 'no-cache'
                }
            });
            const data = await response.json();

            console.log('📊 Response:', data.success ? `${data.records.length} records` : 'Failed', data);

            if (data.success) {
                setRecords(data.records);
            }
        } catch (error) {
            console.error('Failed to fetch records:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleMarkCollected = async (id: number) => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/daily-sheet/${id}/mark-collected`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cashier_name: cashierName })
            });

            const data = await response.json();

            if (data.success) {
                await fetchRecords();
            } else {
                alert('Failed to mark as collected: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('Failed to mark as collected:', error);
        }
    };

    const handleUnmarkCollected = async (id: number) => {
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/daily-sheet/${id}/unmark-collected`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                await fetchRecords();
            }
        } catch (error) {
            console.error('Failed to unmark:', error);
        }
    };

    const handleGhostDeleteRecord = async (record: DailySheetRecord) => {
        if (!isGhostUser) return;
        const ok = window.confirm(`Delete ${record.item_name} from daily sheet? This will remove it from totals and keep an audit record.`);
        if (!ok) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/daily-sheet/${record.id}/ghost-delete`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ghost_waiter_id: waiterData?.id || cashierWaiterId,
                    ghost_name: waiterData?.name || cashierName,
                    reason: `Deleted ${record.item_name} from daily sheet`
                })
            });

            const data = await response.json();
            if (data.success) {
                setSelectedWaiter(null);
                await fetchRecords();
            } else {
                alert('Failed to delete record: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('Failed to delete daily sheet record:', error);
            alert('Network error while deleting record.');
        }
    };

    const handleMarkAllCollected = async () => {
        if (!selectedWaiter) return;
        setMarkAllBusy(true);
        try {
            const payload = {
                waiter_id: selectedWaiter.waiter_id,
                waiter_name: selectedWaiter.waiter_name,
                startDate: selectedWaiter.date,
                endDate: selectedWaiter.date,
                cashier_name: cashierName
            };
            console.log('🚀 Sending bulk mark-collected request:', payload);

            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/daily-sheet/bulk-mark-collected?t=${Date.now()}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'no-cache',
                    'Pragma': 'no-cache'
                },
                body: JSON.stringify(payload)
            });

            console.log('📡 Response status:', response.status, response.statusText);

            const data = await response.json();
            console.log('📊 Response data:', data);

            if (data.success) {
                // Refetch from server to ensure DB state is reflected
                await fetchRecords();
                if (selectedWaiter) {
                    // Re-select waiter to refresh their details
                    const refreshed = waiterSummaries.find(w => w.waiter_name === selectedWaiter.waiter_name && w.date === selectedWaiter.date);
                    if (refreshed) {
                        setSelectedWaiter(refreshed);
                    }
                }
                alert('All bills marked as collected successfully!');
            } else {
                alert('Failed to mark all as collected: ' + (data.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('❌ Failed to mark all as collected:', error);
            alert('Network error while marking all as collected. Please check your connection and try again.');
        } finally {
            setMarkAllBusy(false);
        }
    };

    const silentPrint = async (text: string, target: 'REGULAR' | 'VIP' | 'KITCHEN'): Promise<boolean> => {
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

    const buildDailySheetReceipt = (payload: {
        startDate: string;
        endDate: string;
        terminalFilter: string;
        totalBills: number;
        collectedBills: number;
        totalRevenue: number;
        collectedRevenue: number;
        waiters: WaiterSummary[];
        includeBreakdown?: boolean;
    }) => {
        const width = 47;
        const divider = '-'.repeat(width);
        const headerDivider = '='.repeat(width);

        const money = (n: number) => `Tsh ${Math.round(n || 0).toLocaleString()}`;
        const safe = (s: string, max: number = width) => String(s || '').slice(0, max);
        const padRight = (s: string, n: number) => {
            const str = safe(s, n);
            return (str + ' '.repeat(n)).slice(0, n);
        };
        const padLeft = (s: string, n: number) => {
            const str = safe(s, n);
            return (' '.repeat(n) + str).slice(-n);
        };

        const lines: string[] = [];
        lines.push(headerDivider);
        lines.push(safe('TRIPLE NINE VIBES LOUNGE'));
        lines.push(safe('DAILY SHEET REPORT'));
        lines.push(headerDivider);
        lines.push(safe(`PERIOD: ${payload.startDate} - ${payload.endDate}`));
        lines.push(safe(`TERMINAL: ${payload.terminalFilter}`));
        lines.push(divider);

        // KPI Table (simple 2-column)
        lines.push(safe('SUMMARY'));
        lines.push(divider);
        const kpiRows = [
            ['BILLS', `${payload.collectedBills}/${payload.totalBills}`],
            ['TOTAL', money(payload.totalRevenue)],
            ['COLL', money(payload.collectedRevenue)],
            ['PEND', money(payload.totalRevenue - payload.collectedRevenue)]
        ];
        kpiRows.forEach(([label, value]) => {
            const left = padRight(label, 12);
            const right = padLeft(value, 20);
            lines.push(left + right);
        });
        lines.push(divider);

        // Waiter Summary Table
        const sortedWaiters = payload.waiters
            .slice()
            .sort((a, b) => b.total_revenue - a.total_revenue);

        if (payload.includeBreakdown !== false) {
            lines.push(safe('WAITERS (Daily Breakdown)'));
            lines.push(divider);
            sortedWaiters.forEach((w) => {
                const nameStr = safe(w.waiter_name, 16);
                const dayStr = safe(w.date, 10);
                lines.push(padRight(nameStr, 20) + padLeft(dayStr, 12));

                const line2 = padRight(` REV:${money(w.total_revenue)}`, 16) + padLeft(`COLL:${money(w.collected_revenue)}`, 20);
                lines.push(line2);
                lines.push(divider);
            });
        }

        // Add Range Summary if multiple days
        if (payload.startDate !== payload.endDate) {
            lines.push(safe('PERIOD SUMMARY BY WAITER'));
            lines.push(divider);

            const rangeGroups = new Map<string, { total: number; coll: number; bills: number }>();
            payload.waiters.forEach(w => {
                const existing = rangeGroups.get(w.waiter_name) || { total: 0, coll: 0, bills: 0 };
                rangeGroups.set(w.waiter_name, {
                    total: existing.total + w.total_revenue,
                    coll: existing.coll + w.collected_revenue,
                    bills: existing.bills + w.total_bills
                });
            });

            Array.from(rangeGroups.entries())
                .sort((a, b) => b[1].total - a[1].total)
                .forEach(([name, data]) => {
                    const row1 = padRight(safe(name, 14), 14) + padLeft(money(data.total), 18);
                    lines.push(row1);
                    const row2 = padRight(` B:${data.bills}`, 8) + padRight(` C:${money(data.coll)}`, 12) + padLeft(` P:${money(data.total - data.coll)}`, 12);
                    lines.push(row2);
                    lines.push(divider);
                });
        }

        const top = sortedWaiters.length ? sortedWaiters[0] : null;
        if (top && payload.includeBreakdown !== false) {
            lines.push(safe('TOP PERFORMER'));
            lines.push(divider);
            lines.push(safe(String(top.waiter_name || '').toUpperCase()));
            lines.push(safe(`AMT: ${money(top.total_revenue)} | BILLS: ${top.total_bills}`));
            lines.push(divider);
        }

        lines.push(safe('TRIPLE NINE POS'));
        lines.push('\n\n\n');
        return lines.join('\n');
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

    const exportDailySheetPdf = (opts: {
        startDate: string;
        endDate: string;
        terminalFilter: string;
        waiters: WaiterSummary[];
        transactions: DailySheetRecord[];
        totals: { totalBills: number; collectedBills: number; totalRevenue: number; collectedRevenue: number };
        includeBreakdown?: boolean;
    }) => {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua);
        const iosWindow = isIOS ? window.open('', '_blank') : null;

        const title = 'Daily Sheet Report';
        const generatedAt = new Date().toLocaleString();

        const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();

        doc.setFillColor(13, 148, 136);
        doc.rect(0, 0, pageWidth, 70, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text('TRIPLE NINE', 40, 32);
        doc.setFontSize(12);
        doc.text(title.toUpperCase(), 40, 52);
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(9);
        doc.text(`Period: ${opts.startDate} to ${opts.endDate}`, 40, 90);
        doc.text(`Terminal: ${opts.terminalFilter}   Generated: ${generatedAt}`, 40, 104);

        const makeMoney = (v: number) => `Tsh ${Math.round(v || 0).toLocaleString()}`;
        const pendingBills = opts.totals.totalBills - opts.totals.collectedBills;
        const pendingRevenue = opts.totals.totalRevenue - opts.totals.collectedRevenue;

        autoTable(doc, {
            startY: 122,
            head: [['KPI', 'Value']],
            body: [
                ['Total Bills', String(opts.totals.totalBills)],
                ['Collected Bills', String(opts.totals.collectedBills)],
                ['Pending Bills', String(pendingBills)],
                ['Total Revenue', makeMoney(opts.totals.totalRevenue)],
                ['Collected Revenue', makeMoney(opts.totals.collectedRevenue)],
                ['Pending Revenue', makeMoney(pendingRevenue)]
            ],
            styles: { fontSize: 9, cellPadding: 5 },
            headStyles: { fillColor: [17, 24, 39], textColor: 255 }
        });

        // Add Range Summary Table if multiple days
        if (opts.startDate !== opts.endDate) {
            const yRange = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 30 : 250;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('WAITER SUMMARY (TOTAL FOR PERIOD)', 40, yRange - 8);

            const rangeMap = new Map<string, any>();
            opts.waiters.forEach(w => {
                const existing = rangeMap.get(w.waiter_name) || {
                    waiter_name: w.waiter_name,
                    total_bills: 0,
                    collected_bills: 0,
                    pending_bills: 0,
                    total_revenue: 0,
                    collected_revenue: 0,
                    pending_revenue: 0
                };
                rangeMap.set(w.waiter_name, {
                    waiter_name: w.waiter_name,
                    total_bills: existing.total_bills + w.total_bills,
                    collected_bills: existing.collected_bills + w.collected_bills,
                    pending_bills: existing.pending_bills + w.pending_bills,
                    total_revenue: existing.total_revenue + w.total_revenue,
                    collected_revenue: existing.collected_revenue + w.collected_revenue,
                    pending_revenue: existing.pending_revenue + w.pending_revenue
                });
            });

            const rangeData = Array.from(rangeMap.values()).sort((a, b) => b.total_revenue - a.total_revenue);

            autoTable(doc, {
                startY: yRange,
                head: [['Waiter Name', 'Bills', 'Coll.', 'Pend.', 'Total Revenue', 'Coll. Revenue', 'Pend. Revenue']],
                body: rangeData.map(r => [
                    r.waiter_name,
                    String(r.total_bills),
                    String(r.collected_bills),
                    String(r.pending_bills),
                    makeMoney(r.total_revenue),
                    makeMoney(r.collected_revenue),
                    makeMoney(r.pending_revenue)
                ]),
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [17, 24, 39], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });
        }

        if (opts.includeBreakdown !== false) {
            const y1 = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 30 : 250;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('WAITER DAILY BREAKDOWN', 40, y1 - 8);

            autoTable(doc, {
                startY: y1,
                head: [[
                    'Waiter',
                    'Date',
                    'Bills',
                    'Collected',
                    'Pending',
                    'Total',
                    'Collected',
                    'Pending'
                ]],
                body: opts.waiters.map((w) => [
                    w.waiter_name,
                    w.date,
                    String(w.total_bills),
                    String(w.collected_bills),
                    String(w.pending_bills),
                    makeMoney(w.total_revenue),
                    makeMoney(w.collected_revenue),
                    makeMoney(w.pending_revenue)
                ]),
                styles: { fontSize: 8, cellPadding: 4 },
                headStyles: { fillColor: [13, 148, 136], textColor: 255 },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 2) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });

            const y2 = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 30 : y1 + 200;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('TRANSACTIONS LOG', 40, y2 - 8);

            autoTable(doc, {
                startY: y2,
                head: [['Time', 'Table', 'Waiter', 'Terminal', 'Item', 'Qty', 'Amount', 'Status']],
                body: opts.transactions.map((r) => {
                    const time = r.timestamp.includes(' ') ? r.timestamp.split(' ')[1] : new Date(r.timestamp).toLocaleTimeString();
                    const qty = (r as any)?.qty !== undefined && (r as any)?.qty !== null ? Number((r as any).qty) : 1;
                    return [
                        time,
                        `T-${r.table_id}`,
                        r.waiter_name,
                        r.terminal_role,
                        r.item_name,
                        String(Number.isFinite(qty) && qty > 0 ? qty : 1),
                        makeMoney(r.total_line),
                        r.collected ? 'COLLECTED' : 'PENDING'
                    ];
                }),
                styles: { fontSize: 7, cellPadding: 3 },
                headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39] },
                didParseCell: (data: any) => {
                    if (data.section === 'body' && data.column.index >= 5) {
                        data.cell.styles.halign = 'right';
                    }
                }
            });
        }

        const fileName = `Daily_Sheet_${opts.startDate}_to_${opts.endDate}_${opts.terminalFilter}.pdf`;
        downloadPdf(doc, fileName, iosWindow);
    };

    const handleOpenReport = () => {
        setShowReportModal(true);
    };

    const handleDownloadPdf = async () => {
        setReportBusy(true);
        try {
            exportDailySheetPdf({
                startDate,
                endDate,
                terminalFilter,
                waiters: filteredWaiters,
                transactions: billRecords,
                totals: {
                    totalBills: billRecords.length,
                    collectedBills: collectedCount,
                    totalRevenue,
                    collectedRevenue
                },
                includeBreakdown
            });
            setShowReportModal(false);
        } finally {
            setReportBusy(false);
        }
    };

    const handlePrintReport = async () => {
        setReportBusy(true);
        try {
            const text = buildDailySheetReceipt({
                startDate,
                endDate,
                terminalFilter,
                totalBills: billRecords.length,
                collectedBills: collectedCount,
                totalRevenue,
                collectedRevenue,
                waiters: filteredWaiters,
                includeBreakdown
            });
            const ok = await silentPrint(text, reportTarget);
            if (ok) {
                setShowReportModal(false);
            }
        } finally {
            setReportBusy(false);
        }
    };

    const billRecords = records.filter(r => (r.action_type || '').toLowerCase() === 'kitchen_print');

    // Grouping logic for Waiter Table
    const waiterSummaries: WaiterSummary[] = [];
    const waiterGroups = new Map<string, DailySheetRecord[]>();

    billRecords.forEach(record => {
        const id = record.waiter_id || 0;
        const date = getBusinessDateFromTimestamp(record.timestamp);
        const key = `${id}|${date}`;
        if (!waiterGroups.has(key)) waiterGroups.set(key, []);
        waiterGroups.get(key)!.push(record);
    });

    waiterGroups.forEach((groupRecords, key) => {
        const [id, date] = key.split('|');
        const name = groupRecords[0].waiter_name || 'Unknown';
        const total_revenue = groupRecords.reduce((sum, r) => sum + r.total_line, 0);
        const collected_revenue = groupRecords.filter(r => r.collected === 1).reduce((sum, r) => sum + r.total_line, 0);

        waiterSummaries.push({
            waiter_name: name,
            date,
            waiter_id: Number(id),
            total_bills: groupRecords.length,
            collected_bills: groupRecords.filter(r => r.collected === 1).length,
            pending_bills: groupRecords.filter(r => r.collected === 0).length,
            total_revenue,
            collected_revenue,
            pending_revenue: total_revenue - collected_revenue,
            records: groupRecords
        });
    });

    // Sort by date (desc) then by name
    waiterSummaries.sort((a, b) => b.date.localeCompare(a.date) || a.waiter_name.localeCompare(b.waiter_name));

    const collectedCount = billRecords.filter(r => r.collected === 1).length;
    const totalRevenue = billRecords.reduce((sum, r) => sum + (r.total_line || 0), 0);
    const collectedRevenue = billRecords.filter(r => r.collected === 1).reduce((sum, r) => sum + (r.total_line || 0), 0);

    // Filter waiters by search query
    const filteredWaiters = waiterSummaries.filter(waiter =>
        waiter.waiter_name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Grouping logic for Range Totals (Aggregate by Waiter ID across entire period)
    const waiterRangeSummaries: WaiterSummary[] = [];
    const waiterRangeGroups = new Map<number, DailySheetRecord[]>();

    billRecords.forEach(record => {
        const id = record.waiter_id || 0;
        if (!waiterRangeGroups.has(id)) waiterRangeGroups.set(id, []);
        waiterRangeGroups.get(id)!.push(record);
    });

    waiterRangeGroups.forEach((groupRecords, id) => {
        const name = groupRecords[0].waiter_name || 'Unknown';
        const total_revenue = groupRecords.reduce((sum, r) => sum + r.total_line, 0);
        const collected_revenue = groupRecords.filter(r => r.collected === 1).reduce((sum, r) => sum + r.total_line, 0);

        waiterRangeSummaries.push({
            waiter_name: name,
            date: `${startDate} to ${endDate}`,
            waiter_id: id,
            total_bills: groupRecords.length,
            collected_bills: groupRecords.filter(r => r.collected === 1).length,
            pending_bills: groupRecords.filter(r => r.collected === 0).length,
            total_revenue,
            collected_revenue,
            pending_revenue: total_revenue - collected_revenue,
            records: groupRecords
        });
    });

    waiterRangeSummaries.sort((a, b) => b.total_revenue - a.total_revenue);

    return (
        <div className="space-y-6 pb-20">
            {/* Header & Controls */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Daily Sheet & Collections</h2>
                    <p className="text-gray-600 mt-1">Track and manage bill collections</p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <button
                        onClick={handleOpenReport}
                        className="px-4 py-2 rounded-xl font-semibold bg-gray-900 text-white hover:bg-gray-800 w-full sm:w-auto"
                    >
                        <FontAwesomeIcon icon={faDownload} className="mr-2" />
                        Report
                    </button>
                    <button
                        onClick={() => setViewMode('list')}
                        className={`px-4 py-2 rounded-xl font-semibold w-full sm:w-auto ${viewMode === 'list' ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                    >
                        <FontAwesomeIcon icon={faList} className="mr-2" />
                        Waiters List
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 shadow-sm">
                    <p className="text-sm text-blue-700 font-semibold">Total Bills</p>
                    <p className="text-3xl font-bold text-blue-900">{billRecords.length}</p>
                </div>
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 shadow-sm">
                    <p className="text-sm text-green-700 font-semibold">Collected</p>
                    <p className="text-3xl font-bold text-green-900">{collectedCount}</p>
                </div>
                <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 shadow-sm">
                    <p className="text-sm text-orange-700 font-semibold">Pending</p>
                    <p className="text-3xl font-bold text-orange-900">{billRecords.length - collectedCount}</p>
                </div>
                <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 shadow-sm">
                    <p className="text-sm text-purple-700 font-semibold">Total Revenue</p>
                    <p className="text-2xl font-bold text-purple-900">Tsh {totalRevenue.toLocaleString()}</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="mb-4 flex gap-2">
                    <button onClick={() => setQuickDate('today')} className="px-4 py-2 bg-teal-100 text-teal-700 rounded-lg text-sm font-semibold hover:bg-teal-200">Today</button>
                    <button onClick={() => setQuickDate('week')} className="px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200">This Week</button>
                    <button onClick={() => setQuickDate('month')} className="px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-semibold hover:bg-purple-200">This Month</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date</label>
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">End Date</label>
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Terminal</label>
                        <select value={terminalFilter} onChange={(e) => setTerminalFilter(e.target.value)} className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500">
                            <option value="ALL">All Terminals</option>
                            <option value="REGULAR">Regular Bar</option>
                            <option value="VIP">VIP Lounge</option>
                            <option value="KITCHEN">Kitchen</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Search Bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="🔍 Search waiters by name..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-5 py-3 pl-12 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100 text-lg"
                    />
                    <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 text-xl">
                        🔍
                    </span>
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

            {/* Period Summary Table (Only shown if multiple days) */}
            {startDate !== endDate && waiterRangeSummaries.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-gray-800">Period Summary by Waiter</h3>
                        <span className="px-3 py-1 bg-teal-100 text-teal-700 rounded-lg text-xs font-bold uppercase tracking-wider">
                            Aggregated: {startDate} to {endDate}
                        </span>
                    </div>
                    <div className="bg-white rounded-2xl shadow-lg border-2 border-teal-100 overflow-hidden">
                        {/* Mobile Cards for Period Summary */}
                        <div className="block md:hidden p-4 space-y-3">
                            {waiterRangeSummaries
                                .filter(w => w.waiter_name.toLowerCase().includes(searchQuery.toLowerCase()))
                                .map((waiter, idx) => (
                                    <div key={idx} className="border border-teal-50 rounded-xl p-4 bg-teal-50/30">
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center">
                                                <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center text-sm font-bold mr-3">
                                                    {waiter.waiter_name.charAt(0)}
                                                </div>
                                                <span className="font-bold text-gray-900">{waiter.waiter_name}</span>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs text-teal-700 font-semibold uppercase">Total</div>
                                                <div className="font-bold text-gray-900">Tsh {waiter.total_revenue.toLocaleString()}</div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                            <div className="bg-white rounded-lg p-2 text-center border border-blue-100">
                                                <div className="text-[10px] text-blue-700 font-bold uppercase">Bills</div>
                                                <div className="text-xs font-bold">{waiter.collected_bills}/{waiter.total_bills}</div>
                                            </div>
                                            <div className="bg-white rounded-lg p-2 text-center border border-green-100">
                                                <div className="text-[10px] text-green-700 font-bold uppercase">Coll.</div>
                                                <div className="text-xs font-bold text-green-600">{waiter.collected_revenue.toLocaleString()}</div>
                                            </div>
                                            <div className="bg-white rounded-lg p-2 text-center border border-orange-100">
                                                <div className="text-[10px] text-orange-700 font-bold uppercase">Pend.</div>
                                                <div className="text-xs font-bold text-orange-600">{waiter.pending_revenue.toLocaleString()}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                        </div>

                        {/* Desktop Table for Period Summary */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-teal-50 border-b border-teal-100">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-teal-700 uppercase tracking-wider">Waiter Name</th>
                                        <th className="px-6 py-4 text-center text-xs font-bold text-teal-700 uppercase tracking-wider">Bills</th>
                                        <th className="px-6 py-4 text-right text-xs font-bold text-teal-700 uppercase tracking-wider">Total Revenue</th>
                                        <th className="px-6 py-4 text-right text-xs font-bold text-teal-700 uppercase tracking-wider">Collected</th>
                                        <th className="px-6 py-4 text-right text-xs font-bold text-teal-700 uppercase tracking-wider">Pending</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-teal-50">
                                    {waiterRangeSummaries
                                        .filter(w => w.waiter_name.toLowerCase().includes(searchQuery.toLowerCase()))
                                        .map((waiter, idx) => (
                                            <tr key={idx} className="hover:bg-teal-50/50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center text-sm font-bold mr-3">
                                                            {waiter.waiter_name.charAt(0)}
                                                        </div>
                                                        <span className="font-bold text-gray-900">{waiter.waiter_name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="px-2 py-1 rounded-lg bg-blue-100 text-blue-800 font-bold text-sm">
                                                        {waiter.collected_bills} / {waiter.total_bills}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right text-lg font-bold text-gray-900">
                                                    Tsh {waiter.total_revenue.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-right text-green-600 font-bold">
                                                    Tsh {waiter.collected_revenue.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-right text-orange-600 font-bold">
                                                    Tsh {waiter.pending_revenue.toLocaleString()}
                                                </td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Waiter Summary Table Header */}
            <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-800">
                    {startDate === endDate ? 'Waiters Collection' : 'Daily Breakdown'}
                </h3>
            </div>
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                {/* Mobile Cards */}
                <div className="block md:hidden p-4 space-y-3">
                    {loading ? (
                        <div className="px-6 py-12 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div></div>
                    ) : filteredWaiters.length === 0 ? (
                        <div className="px-2 py-6 text-center text-gray-500">
                            {searchQuery ? '🔍 No waiters found matching your search' : 'No data found for selected period'}
                        </div>
                    ) : (
                        filteredWaiters.map((waiter, idx) => (
                            <button
                                key={idx}
                                onClick={() => setSelectedWaiter(waiter)}
                                className="w-full text-left border border-gray-200 rounded-2xl p-4 hover:bg-teal-50 transition-colors"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                        <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold mr-3">{waiter.waiter_name.charAt(0)}</div>
                                        <div>
                                            <div className="text-base font-bold text-gray-900">{waiter.waiter_name}</div>
                                            <div className="text-sm text-gray-600">{waiter.date}</div>
                                        </div>
                                    </div>
                                    <div className="text-sm font-bold text-gray-900">Tsh {waiter.total_revenue.toLocaleString()}</div>
                                </div>
                                <div className="mt-3 grid grid-cols-3 gap-2">
                                    <div className="bg-blue-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-blue-700 font-semibold">Bills</div>
                                        <div className="text-sm font-bold">{waiter.total_bills}</div>
                                    </div>
                                    <div className="bg-green-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-green-700 font-semibold">Collected</div>
                                        <div className="text-sm font-bold">{waiter.collected_bills}</div>
                                    </div>
                                    <div className="bg-orange-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-orange-700 font-semibold">Pending</div>
                                        <div className="text-sm font-bold">{waiter.pending_bills}</div>
                                    </div>
                                </div>
                            </button>
                        ))
                    )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Waiter Name</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Date</th>
                                <th className="px-6 py-4 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Bills (Collected/Total)</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Total Revenue</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Collected</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Pending</th>
                                <th className="px-6 py-4 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div></td></tr>
                            ) : filteredWaiters.length === 0 ? (
                                <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                    {searchQuery ? '🔍 No waiters found matching your search' : 'No data found for selected period'}
                                </td></tr>
                            ) : (
                                filteredWaiters.map((waiter, idx) => (
                                    <tr key={idx} className="hover:bg-teal-50 cursor-pointer transition-colors" onClick={() => setSelectedWaiter(waiter)}>
                                        <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center"><div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold mr-3">{waiter.waiter_name.charAt(0)}</div><span className="text-lg font-bold text-gray-900">{waiter.waiter_name}</span></div></td>
                                        <td className="px-6 py-4 whitespace-nowrap text-gray-600 font-medium">{waiter.date}</td>
                                        <td className="px-6 py-4 text-center"><span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 font-bold">{waiter.collected_bills} / {waiter.total_bills}</span></td>
                                        <td className="px-6 py-4 text-right text-lg font-bold text-gray-900">Tsh {waiter.total_revenue.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right text-green-600 font-bold">Tsh {waiter.collected_revenue.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right text-orange-600 font-bold">Tsh {waiter.pending_revenue.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-center">
                                            <button className="px-4 py-2 bg-teal-600 text-white rounded-lg font-bold shadow-sm hover:bg-teal-700">View Details</button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {selectedWaiter && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-5 bg-gray-900 text-white flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-xl font-bold">{selectedWaiter.waiter_name}</h3>
                                <p className="text-gray-300 text-sm">Business Date: {selectedWaiter.date}</p>
                            </div>
                            <button
                                onClick={() => setSelectedWaiter(null)}
                                className="p-2 rounded-lg hover:bg-white/10"
                            >
                                <FontAwesomeIcon icon={faTimes} />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                                    <div className="text-xs font-semibold text-blue-700">BILLS</div>
                                    <div className="text-2xl font-bold text-blue-900">{selectedWaiter.collected_bills} / {selectedWaiter.total_bills}</div>
                                </div>
                                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                                    <div className="text-xs font-semibold text-green-700">COLLECTED</div>
                                    <div className="text-2xl font-bold text-green-900">Tsh {selectedWaiter.collected_revenue.toLocaleString()}</div>
                                </div>
                                <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                                    <div className="text-xs font-semibold text-orange-700">PENDING</div>
                                    <div className="text-2xl font-bold text-orange-900">Tsh {selectedWaiter.pending_revenue.toLocaleString()}</div>
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between mb-3">
                                <div className="text-sm text-gray-600">Transactions: {selectedWaiter.records.length}</div>
                                <button
                                    onClick={handleMarkAllCollected}
                                    disabled={markAllBusy}
                                    className="px-4 py-2 rounded-xl font-semibold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
                                >
                                    <FontAwesomeIcon icon={faCheck} className="mr-2" />
                                    Mark All Collected
                                </button>
                            </div>

                            <div className="overflow-x-auto border border-gray-200 rounded-2xl">
                                <table className="w-full">
                                    <thead className="bg-gray-100 border-b border-gray-200">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Time</th>
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Table</th>
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Terminal</th>
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Item</th>
                                            <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Amount</th>
                                            <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                                            <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {selectedWaiter.records.map((r) => (
                                            <tr key={r.id} className="hover:bg-gray-50">
                                                <td className="px-4 py-3 text-sm text-gray-700">
                                                    {String(r.timestamp || '').includes(' ') ? String(r.timestamp).split(' ')[1] : new Date(r.timestamp).toLocaleTimeString()}
                                                </td>
                                                <td className="px-4 py-3 text-sm text-gray-700">T-{r.table_id}</td>
                                                <td className="px-4 py-3 text-sm text-gray-700">{r.terminal_role}</td>
                                                <td className="px-4 py-3 text-sm text-gray-700">{r.item_name}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">Tsh {Math.round(Number(r.total_line || 0)).toLocaleString()}</td>
                                                <td className="px-4 py-3 text-center">
                                                    {r.collected ? (
                                                        <span className="px-2 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800">COLLECTED</span>
                                                    ) : (
                                                        <span className="px-2 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-800">PENDING</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    {r.collected ? (
                                                        <button
                                                            onClick={() => handleUnmarkCollected(r.id)}
                                                            className="px-3 py-1 rounded-lg text-xs font-bold bg-gray-200 text-gray-800 hover:bg-gray-300"
                                                        >
                                                            Unmark
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleMarkCollected(r.id)}
                                                            className="px-3 py-1 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700"
                                                        >
                                                            Mark
                                                        </button>
                                                    )}
                                                    {isGhostUser && (
                                                        <button
                                                            onClick={() => handleGhostDeleteRecord(r)}
                                                            className="ml-2 px-3 py-1 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700"
                                                        >
                                                            <FontAwesomeIcon icon={faTrash} className="mr-1" />
                                                            Delete
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showReportModal && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
                        <div className="p-5 bg-gray-900 text-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-xl font-bold">Daily Sheet Report</h3>
                                    <p className="text-gray-300 text-sm">Choose where to print or download PDF</p>
                                </div>
                                <button
                                    onClick={() => setShowReportModal(false)}
                                    className="p-2 rounded-lg hover:bg-white/10"
                                >
                                    <FontAwesomeIcon icon={faTimes} />
                                </button>
                            </div>
                        </div>

                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Print Target</label>
                                <select
                                    value={reportTarget}
                                    onChange={(e) => setReportTarget(e.target.value as any)}
                                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                >
                                    <option value="REGULAR">Regular Bar</option>
                                    <option value="VIP">VIP Lounge</option>
                                    <option value="KITCHEN">Kitchen</option>
                                </select>
                            </div>

                            {startDate !== endDate && (
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                                    <label className="flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={includeBreakdown}
                                            onChange={(e) => setIncludeBreakdown(e.target.checked)}
                                            className="w-5 h-5 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
                                        />
                                        <span className="ml-3 text-sm font-semibold text-gray-700">Include Daily Breakdown & Logs</span>
                                    </label>
                                    <p className="mt-1 ml-8 text-xs text-gray-500">
                                        If unchecked, only the Period Summary by Waiter will be printed.
                                    </p>
                                </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-3">
                                <button
                                    onClick={handlePrintReport}
                                    disabled={reportBusy}
                                    className="flex-1 px-4 py-3 rounded-xl font-semibold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
                                >
                                    <FontAwesomeIcon icon={faPrint} className="mr-2" />
                                    Print
                                </button>
                                  {/* Waiter Summary Table Header */}
                                <button
                                    onClick={handleDownloadPdf}
                                    disabled={reportBusy}
                                    className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50"
                                >
                                    <FontAwesomeIcon icon={faDownload} className="mr-2" />
                                    Download PDF
                                </button>

                            </div>
                        </div>
                    </div>
                </div>
            )}

            <CustomStockSummaryModal
                open={showCustomStockSummary}
                onClose={() => setShowCustomStockSummary(false)}
                items={menuItems}
                silentPrint={silentPrint}
            />
        </div>
    );
};

export default CashierDailySheet;
