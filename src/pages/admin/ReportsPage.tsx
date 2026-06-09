import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faFileAlt,
    faDownload,
    faCalendarAlt,
    faChartBar,
    faFileExcel,
    faFilePdf,
    faMoneyBill,
    faUsers,
    faBoxes,
    faClipboardList,
    faChartLine,
    faTable,
    faCoins,
    faTimes,
    faArrowLeft,
    faCalendarCheck,
    faChevronRight
} from '@fortawesome/free-solid-svg-icons';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';

interface ReportSection {
    id: string;
    title: string;
    description: string;
    icon: any;
    color: string;
    category: 'financial' | 'operations' | 'staff' | 'inventory';
}

const ReportsPage: React.FC = () => {
    const [selectedReport, setSelectedReport] = useState<string | null>(null);
    const [startDate, setStartDate] = useState(() => {
        const date = new Date();
        date.setDate(date.getDate() - 30);
        return date.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any>(null);
    const [terminalFilter, setTerminalFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, SOLD, NON-SOLD
    const [categoryFilter, setCategoryFilter] = useState('ALL'); // ALL, FOOD, DRINKS
    const [waiters, setWaiters] = useState<any[]>([]);
    const [waiterFilter, setWaiterFilter] = useState('ALL');
    const [auditStep, setAuditStep] = useState(1); // 1: Calendar, 2: Waiters, 3: Logs
    const [auditDate, setAuditDate] = useState<string | null>(null);
    const [auditWaiterId, setAuditWaiterId] = useState<string | null>(null);
    const reportDisplayRef = useRef<HTMLDivElement>(null);
    const [searchParams] = useSearchParams();
    const reportType = searchParams.get('type');

    const reportSections: ReportSection[] = [
        {
            id: 'comprehensive-financial',
            title: 'Comprehensive Financial Report',
            description: 'Complete financial overview: revenue, costs, profits by terminal',
            icon: faMoneyBill,
            color: 'from-green-500 to-green-600',
            category: 'financial'
        },
        {
            id: 'revenue-detailed',
            title: 'Detailed Revenue Analysis',
            description: 'Day-by-day revenue breakdown with terminal comparison',
            icon: faChartLine,
            color: 'from-blue-500 to-blue-600',
            category: 'financial'
        },
        {
            id: 'profit-margins',
            title: 'Profit & Margin Analysis',
            description: 'Item-level profit margins and profitability rankings',
            icon: faCoins,
            color: 'from-yellow-500 to-yellow-600',
            category: 'financial'
        },
        {
            id: 'sales-detailed',
            title: 'Detailed Sales Report',
            description: 'Complete order history with items sold and order values',
            icon: faChartBar,
            color: 'from-indigo-500 to-indigo-600',
            category: 'operations'
        },
        {
            id: 'terminal-performance',
            title: 'Terminal Performance',
            description: 'Compare Regular, VIP, and Kitchen terminals',
            icon: faTable,
            color: 'from-purple-500 to-purple-600',
            category: 'operations'
        },
        {
            id: 'staff-comprehensive',
            title: 'Staff Performance',
            description: 'Complete waiter performance with sales and efficiency',
            icon: faUsers,
            color: 'from-red-500 to-red-600',
            category: 'staff'
        },
        {
            id: 'inventory-comprehensive',
            title: 'Inventory Report',
            description: 'Complete stock status, profits, and turnover',
            icon: faBoxes,
            color: 'from-cyan-500 to-cyan-600',
            category: 'inventory'
        },
        {
            id: 'daily-sheet-audit',
            title: 'Datasheet Preview',
            description: 'Raw daily sheet transaction log for auditing',
            icon: faClipboardList,
            color: 'from-orange-500 to-orange-600',
            category: 'operations'
        }
    ];

    useEffect(() => {
        const fetchWaiters = async () => {
            try {
                const response = await fetch(`${API_ENDPOINTS.admin}/waiters`);
                const data = await response.json();
                if (data.success) {
                    setWaiters(data.waiters);
                }
            } catch (error) {
                console.error('Failed to fetch waiters:', error);
            }
        };
        fetchWaiters();
    }, []);

    const setQuickDate = (preset: 'today' | 'week' | 'month' | 'quarter') => {
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        const presetDays = {
            'today': 0,
            'week': 7,
            'month': 30,
            'quarter': 90
        };

        const daysAgo = new Date(today.getTime() - presetDays[preset] * 24 * 60 * 60 * 1000);
        setStartDate(daysAgo.toISOString().split('T')[0]);
        setEndDate(todayStr);
    };

    const generateReport = useCallback(async (reportId: string) => {
        if (!reportId) return;
        setLoading(true);
        setSelectedReport(reportId);

        try {
            const params = new URLSearchParams({
                startDate,
                endDate,
                terminal: terminalFilter,
                waiterId: waiterFilter
            });

            let endpoints: string[] = [];

            switch (reportId) {
                case 'comprehensive-financial':
                    endpoints = [
                        `/api/admin/analytics/revenue-report?${params}&groupBy=day`,
                        `/api/admin/analytics/terminal-performance?${params}`,
                        `/api/admin/inventory/drinks-profit?${params}`,
                        `/api/admin/analytics/dashboard-summary?${params}`
                    ];
                    break;
                case 'revenue-detailed':
                    endpoints = [
                        `/api/admin/analytics/revenue-report?${params}&groupBy=day`,
                        `/api/admin/analytics/terminal-performance?${params}`,
                        `/api/admin/analytics/dashboard-summary?${params}`
                    ];
                    break;
                case 'profit-margins':
                    endpoints = [`/api/admin/inventory/drinks-profit?${params}`];
                    break;
                case 'sales-detailed':
                    endpoints = [
                        `/api/admin/analytics/dashboard-summary?${params}`,
                        `/api/admin/analytics/terminal-performance?${params}`,
                        `/api/admin/analytics/revenue-report?${params}&groupBy=day`
                    ];
                    break;
                case 'terminal-performance':
                    endpoints = [
                        `/api/admin/analytics/terminal-performance?${params}`,
                        `/api/admin/analytics/dashboard-summary?${params}`
                    ];
                    break;
                case 'staff-comprehensive':
                    endpoints = [`/api/admin/analytics/waiter-performance?${params}`];
                    break;
                case 'inventory-comprehensive':
                    endpoints = [`/api/admin/inventory/drinks-profit?${params}`];
                    break;
                case 'daily-sheet-audit':
                    if (auditStep === 1) {
                        endpoints = [`/api/admin/analytics/daily-sheet-calendar?${params}`];
                    } else if (auditStep === 2) {
                        endpoints = [`/api/admin/analytics/daily-sheet-waiters?date=${auditDate}&terminal=${terminalFilter}`];
                    } else {
                        endpoints = [`/api/admin/analytics/daily-sheet-raw?startDate=${auditDate}&endDate=${auditDate}&terminal=${terminalFilter}&waiterId=${auditWaiterId}`];
                    }
                    break;
                default:
                    endpoints = [`/api/admin/analytics/dashboard-summary?${params}`];
            }

            const responses = await Promise.all(
                endpoints.map(endpoint => fetch(`${API_BASE_URL}${endpoint}`))
            );
            const results = await Promise.all(responses.map(r => r.json()));

            const combinedData: any = {};
            results.forEach((result, index) => {
                if (result.success) {
                    combinedData[`dataset${index}`] = result.data;
                }
            });

            setReportData(combinedData);

            // Scroll to report display
            setTimeout(() => {
                reportDisplayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 100);
        } catch (error) {
            console.error('Failed to generate report:', error);
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, terminalFilter, statusFilter, categoryFilter, waiterFilter, auditStep, auditDate, auditWaiterId]);

    // Reactive update: generate report whenever type, dates, or terminal changes
    useEffect(() => {
        if (reportType) {
            generateReport(reportType);
        } else {
            setSelectedReport(null);
            setReportData(null);
        }
    }, [reportType, generateReport, startDate, endDate, terminalFilter, waiterFilter, statusFilter, categoryFilter, auditStep, auditDate, auditWaiterId]);

    const generatePDF = () => {

        if (!reportData || !selectedReport) return;

        const reportTitle = reportSections.find(r => r.id === selectedReport)?.title || 'Report';

        // Create printable content
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;

        const reportHTML = document.getElementById('report-content')?.innerHTML || '';

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${reportTitle}</title>
                <style>
                    body { 
                        font-family: Arial, sans-serif; 
                        margin: 20px;
                        font-size: 12px;
                    }
                    h1 { color: #1e40af; border-bottom: 3px solid #1e40af; padding-bottom: 10px; }
                    h2 { color: #374151; margin-top: 20px; }
                    table { 
                        width: 100%; 
                        border-collapse: collapse; 
                        margin: 15px 0;
                        page-break-inside: avoid;
                    }
                    th, td { 
                        border: 1px solid #ddd; 
                        padding: 8px; 
                        text-align: left;
                    }
                    th { 
                        background-color: #f3f4f6; 
                        font-weight: bold;
                        color: #374151;
                    }
                    tr:nth-child(even) { background-color: #f9fafb; }
                    .header-info {
                        background: #eff6ff;
                        padding: 15px;
                        border-left: 4px solid #1e40af;
                        margin-bottom: 20px;
                    }
                    .summary-cards {
                        display: grid;
                        grid-template-columns: repeat(4, 1fr);
                        gap: 10px;
                        margin: 20px 0;
                    }
                    .summary-card {
                        border: 2px solid #e5e7eb;
                        padding: 10px;
                        border-radius: 8px;
                    }
                    .summary-card h4 {
                        margin: 0 0 5px 0;
                        font-size: 11px;
                        color: #6b7280;
                    }
                    .summary-card p {
                        margin: 0;
                        font-size: 18px;
                        font-weight: bold;
                        color: #111827;
                    }
                    .text-green { color: #059669; }
                    .text-red { color: #dc2626; }
                    .text-blue { color: #2563eb; }
                    @media print {
                        body { margin: 0; }
                        .no-print { display: none; }
                    }
                </style>
            </head>
            <body>
                <h1>📊 ${reportTitle}</h1>
                <div class="header-info">
                    <p><strong>Period:</strong> ${startDate} to ${endDate}</p>
                    <p><strong>Terminal:</strong> ${terminalFilter}</p>
                    <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
                </div>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    }
                </script>
            </body>
            </html>
        `);

        printWindow.document.close();
    };

    const downloadCSV = () => {
        if (!reportData) return;
        alert('CSV export will be implemented with backend support');
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">📊 CEO Reports & Analytics</h2>
                <p className="text-gray-600 mt-1">Comprehensive business surveillance dashboard</p>
            </div>

            {/* Date Range & Filters */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4">
                    <FontAwesomeIcon icon={faCalendarAlt} className="mr-2 text-blue-600" />
                    Report Configuration
                </h3>

                <div className="mb-6 flex flex-wrap gap-2">
                    <button onClick={() => setQuickDate('today')} className="flex-1 sm:flex-none px-4 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200 transition">
                        Today
                    </button>
                    <button onClick={() => setQuickDate('week')} className="flex-1 sm:flex-none px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-semibold hover:bg-purple-200 transition">
                        7 Days
                    </button>
                    <button onClick={() => setQuickDate('month')} className="flex-1 sm:flex-none px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-semibold hover:bg-green-200 transition">
                        30 Days
                    </button>
                    <button onClick={() => setQuickDate('quarter')} className="flex-1 sm:flex-none px-4 py-2 bg-orange-100 text-orange-700 rounded-lg text-sm font-semibold hover:bg-orange-200 transition">
                        90 Days
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Terminal</label>
                        <select
                            value={terminalFilter}
                            onChange={(e) => setTerminalFilter(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="ALL">All Terminals</option>
                            <option value="REGULAR">Regular Bar</option>
                            <option value="VIP">VIP Lounge</option>
                            <option value="KITCHEN">Kitchen</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Status</label>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="ALL">All Items</option>
                            <option value="SOLD">Sold Items</option>
                            <option value="NON-SOLD">Non-Sold Items</option>
                        </select>
                    </div>
                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-sm font-semibold text-gray-700 mb-2 font-mono uppercase tracking-wider">Waiter</label>
                        <select
                            value={waiterFilter}
                            onChange={(e) => setWaiterFilter(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                        >
                            <option value="ALL">All Staff</option>
                            {waiters.map(waiter => (
                                <option key={waiter.id} value={waiter.id}>{waiter.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Report Display Area - Shows immediately when generating */}
            <div ref={reportDisplayRef}>
                {loading && (
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-12 text-center">
                        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
                        <p className="text-gray-600 font-medium text-lg">Generating report...</p>
                    </div>
                )}

                {!loading && reportData && selectedReport && (
                    <div className="bg-white rounded-2xl shadow-xl border-2 border-blue-500 overflow-hidden">
                        {/* Report Header */}
                        <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-2xl font-bold">
                                        {reportSections.find(r => r.id === selectedReport)?.title}
                                    </h3>
                                    <p className="text-blue-100 mt-1">
                                        {startDate} to {endDate} | Terminal: {terminalFilter} | Waiter: {waiterFilter === 'ALL' ? 'ALL' : waiters.find(w => w.id.toString() === waiterFilter)?.name || waiterFilter}
                                    </p>
                                    <p className="text-blue-200 text-sm mt-1">
                                        Generated: {new Date().toLocaleString()}
                                    </p>
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        onClick={generatePDF}
                                        className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg font-semibold transition flex items-center gap-2"
                                    >
                                        <FontAwesomeIcon icon={faFilePdf} />
                                        PDF
                                    </button>
                                    <button
                                        onClick={downloadCSV}
                                        className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg font-semibold transition flex items-center gap-2"
                                    >
                                        <FontAwesomeIcon icon={faFileExcel} />
                                        Excel
                                    </button>
                                    <button
                                        onClick={() => {
                                            setSelectedReport(null);
                                            setReportData(null);
                                        }}
                                        className="px-3 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg transition"
                                    >
                                        <FontAwesomeIcon icon={faTimes} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Report Content */}
                        <div className="p-6" id="report-content">
                            {renderReportContent(selectedReport, reportData)}
                        </div>
                    </div>
                )}
            </div>

            {/* Help Text when no report selected */}
            {!loading && !reportData && (
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl p-8 text-center">
                    <div className="max-w-2xl mx-auto">
                        <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <FontAwesomeIcon icon={faFileAlt} className="text-white text-4xl" />
                        </div>
                        <h3 className="text-2xl font-bold text-blue-900 mb-3">Select a Report from Sidebar</h3>
                        <p className="text-blue-700 text-lg mb-4">
                            Click on any report type in the left sidebar menu to generate detailed analytics.
                        </p>
                        <div className="bg-white rounded-xl p-6 text-left">
                            <h4 className="font-bold text-gray-800 mb-3">Available Reports:</h4>
                            <ul className="space-y-2 text-gray-700">
                                <li className="flex items-start gap-2">
                                    <span className="text-green-600">📊</span>
                                    <div>
                                        <strong>Financial Overview</strong> - Complete financial analysis with revenue, costs, and profits
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-blue-600">📈</span>
                                    <div>
                                        <strong>Revenue Analysis</strong> - Daily revenue breakdown with terminal comparison
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-yellow-600">💰</span>
                                    <div>
                                        <strong>Profit & Margins</strong> - Item-level profitability rankings
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-indigo-600">📋</span>
                                    <div>
                                        <strong>Sales Report</strong> - Complete order history and sales trends
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-600">🖥️</span>
                                    <div>
                                        <strong>Terminal Performance</strong> - Compare Regular, VIP, and Kitchen terminals
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-red-600">👥</span>
                                    <div>
                                        <strong>Staff Performance</strong> - Waiter metrics and efficiency ratings
                                    </div>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-cyan-600">📦</span>
                                    <div>
                                        <strong>Inventory Report</strong> - Stock status, profits, and turnover
                                    </div>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    function renderReportContent(reportId: string, data: any) {
        const dataset0 = data.dataset0;
        const dataset1 = data.dataset1;
        const dataset2 = data.dataset2;
        const dataset3 = data.dataset3;

        // Common filter logic for item lists
        // Common filter logic for item lists
        const filterItems = (items: any[], isRawLog = false) => {
            if (!Array.isArray(items)) return [];
            return items.filter(item => {
                // Status filter
                if (!isRawLog) {
                    if (statusFilter === 'SOLD' && (item.sold_stock || item.units_sold || 0) <= 0) return false;
                    if (statusFilter === 'NON-SOLD' && (item.sold_stock || item.units_sold || 0) > 0) return false;
                } else {
                    // For raw logs, SOLD means bills/kitchen prints, NON-SOLD means just orders
                    if (statusFilter === 'SOLD' && !(item.action_type || '').includes('print')) return false;
                    if (statusFilter === 'NON-SOLD' && (item.action_type || '').includes('print')) return false;
                }

                // Category filter
                const category = (item.category || '').toUpperCase();
                if (categoryFilter === 'FOOD' && !category.includes('FOOD')) return false;
                if (categoryFilter === 'DRINKS' && category.includes('FOOD')) return false;

                return true;
            });
        };

        // Comprehensive Financial Report
        if (reportId === 'comprehensive-financial') {
            return (
                <div className="space-y-6">

                    {/* Summary Stats */}
                    {dataset3 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                                <p className="text-xs lg:text-sm text-green-700 font-bold uppercase tracking-wider">Total Revenue</p>
                                <p className="text-xl lg:text-2xl font-bold text-green-900 mt-1">Tsh {(dataset3.today?.totalRevenue || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                                <p className="text-xs lg:text-sm text-blue-700 font-bold uppercase tracking-wider">Total Orders</p>
                                <p className="text-xl lg:text-2xl font-bold text-blue-900 mt-1">{dataset3.today?.totalOrders || 0}</p>
                            </div>
                            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                                <p className="text-xs lg:text-sm text-purple-700 font-bold uppercase tracking-wider">Avg Order Value</p>
                                <p className="text-xl lg:text-2xl font-bold text-purple-900 mt-1">Tsh {(dataset3.today?.avgOrderValue || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 shadow-sm transition-transform hover:scale-[1.02]">
                                <p className="text-xs lg:text-sm text-orange-700 font-bold uppercase tracking-wider">Items Sold</p>
                                <p className="text-xl lg:text-2xl font-bold text-orange-900 mt-1">{dataset3.today?.totalItems || 0}</p>
                            </div>
                        </div>
                    )}

                    {/* Daily Revenue */}
                    {Array.isArray(dataset0) && dataset0.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Daily Revenue Breakdown</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-bold text-gray-700">DATE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">AVG ORDER</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dataset0.map((row: any, index: number) => (
                                            <tr key={index} className="hover:bg-gray-50">
                                                <td className="px-4 py-2">{row.period}</td>
                                                <td className="px-4 py-2 text-right font-mono">{row.orders}</td>
                                                <td className="px-4 py-2 text-right font-mono text-green-600 font-bold">Tsh {row.revenue.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-right font-mono">Tsh {Math.round(row.revenue / row.orders).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Terminal Performance */}
                    {Array.isArray(dataset1) && dataset1.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Terminal Performance</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-bold text-gray-700">TERMINAL</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">MARKET SHARE</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dataset1.map((terminal: any, index: number) => (
                                            <tr key={index} className="hover:bg-gray-50">
                                                <td className="px-4 py-2">
                                                    <span className={`px-2 py-1 rounded text-xs font-semibold ${terminal.terminal_role === 'REGULAR' ? 'bg-blue-100 text-blue-700' :
                                                        terminal.terminal_role === 'VIP' ? 'bg-purple-100 text-purple-700' :
                                                            'bg-green-100 text-green-700'
                                                        }`}>
                                                        {terminal.terminal_role}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2 text-right font-mono">{terminal.total_orders || 0}</td>
                                                <td className="px-4 py-2 text-right font-mono font-bold">Tsh {(terminal.total_revenue || 0).toLocaleString()}</td>
                                                <td className="px-4 py-2 text-right font-mono font-bold">{(terminal.revenue_percentage || 0).toFixed(1)}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Top Profitable Items - FIXED */}
                    {Array.isArray(dataset2) && dataset2.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Top Profitable Items</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-3 py-2 text-left font-bold text-gray-700">ITEM NAME</th>
                                            <th className="px-3 py-2 text-right font-bold text-gray-700">SOLD</th>
                                            <th className="px-3 py-2 text-right font-bold text-gray-700">COST</th>
                                            <th className="px-3 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                            <th className="px-3 py-2 text-right font-bold text-gray-700">PROFIT</th>
                                            <th className="px-3 py-2 text-right font-bold text-gray-700">MARGIN %</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {filterItems(dataset2 || [])
                                            .sort((a: any, b: any) => (b.profit || 0) - (a.profit || 0)) // Sort by profit
                                            .slice(0, 15)
                                            .map((item: any, index: number) => (
                                                <tr key={index} className="hover:bg-gray-50">
                                                    <td className="px-3 py-2 font-medium">{item.name}</td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold">{item.sold_stock || 0}</td>
                                                    <td className="px-3 py-2 text-right font-mono text-red-600">Tsh {(item.total_cost || 0).toLocaleString()}</td>
                                                    <td className="px-3 py-2 text-right font-mono text-blue-600">Tsh {(item.total_revenue || 0).toLocaleString()}</td>
                                                    <td className="px-3 py-2 text-right font-mono text-green-600 font-bold">Tsh {(item.profit || 0).toLocaleString()}</td>
                                                    <td className="px-3 py-2 text-right">
                                                        <span className={`px-2 py-1 rounded text-xs font-bold ${(item.profit_percentage || 0) >= 50 ? 'bg-green-100 text-green-700' :
                                                            (item.profit_percentage || 0) >= 30 ? 'bg-yellow-100 text-yellow-700' :
                                                                'bg-orange-100 text-orange-700'
                                                            }`}>
                                                            {(item.profit_percentage || 0).toFixed(1)}%
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        }
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            );
        }

        // Revenue Detailed Report - FIXED
        if (reportId === 'revenue-detailed') {
            return (
                <div className="space-y-6">
                    {dataset2 && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                                <p className="text-sm text-blue-700 font-semibold">Total Revenue</p>
                                <p className="text-2xl font-bold text-blue-900">Tsh {(dataset2.today?.totalRevenue || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                                <p className="text-sm text-green-700 font-semibold">Total Orders</p>
                                <p className="text-2xl font-bold text-green-900">{dataset2.today?.totalOrders || 0}</p>
                            </div>
                            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
                                <p className="text-sm text-purple-700 font-semibold">Avg Order Value</p>
                                <p className="text-2xl font-bold text-purple-900">Tsh {(dataset2.today?.avgOrderValue || 0).toLocaleString()}</p>
                            </div>
                        </div>
                    )}

                    {Array.isArray(dataset0) && dataset0.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Revenue by Date</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-bold text-gray-700">DATE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dataset0.map((row: any, index: number) => (
                                            <tr key={index} className="hover:bg-gray-50">
                                                <td className="px-4 py-2">{row.period}</td>
                                                <td className="px-4 py-2 text-right font-mono">{row.orders}</td>
                                                <td className="px-4 py-2 text-right font-mono text-green-600 font-bold">Tsh {row.revenue.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {Array.isArray(dataset1) && dataset1.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Terminal Breakdown</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-bold text-gray-700">TERMINAL</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">SHARE</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dataset1.map((terminal: any, index: number) => (
                                            <tr key={index} className="hover:bg-gray-50">
                                                <td className="px-4 py-2">
                                                    <span className={`px-2 py-1 rounded text-xs font-semibold ${terminal.terminal_role === 'REGULAR' ? 'bg-blue-100 text-blue-700' :
                                                        terminal.terminal_role === 'VIP' ? 'bg-purple-100 text-purple-700' :
                                                            'bg-green-100 text-green-700'
                                                        }`}>
                                                        {terminal.terminal_role}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2 text-right font-mono">{terminal.total_orders || 0}</td>
                                                <td className="px-4 py-2 text-right font-mono font-bold">Tsh {(terminal.total_revenue || 0).toLocaleString()}</td>
                                                <td className="px-4 py-2 text-right font-mono font-bold">{(terminal.revenue_percentage || 0).toFixed(1)}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            );
        }

        // Sales Detailed Report - FIXED
        if (reportId === 'sales-detailed') {
            return (
                <div className="space-y-6">
                    {dataset0 && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                            <div className="bg-indigo-50 border-2 border-indigo-200 rounded-xl p-4">
                                <p className="text-sm text-indigo-700 font-semibold">Total Orders</p>
                                <p className="text-2xl font-bold text-indigo-900">{dataset0.today?.totalOrders || 0}</p>
                            </div>
                            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                                <p className="text-sm text-green-700 font-semibold">Total Revenue</p>
                                <p className="text-2xl font-bold text-green-900">Tsh {(dataset0.today?.totalRevenue || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                                <p className="text-sm text-blue-700 font-semibold">Avg Order Value</p>
                                <p className="text-2xl font-bold text-blue-900">Tsh {(dataset0.today?.avgOrderValue || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
                                <p className="text-sm text-purple-700 font-semibold">Items Sold</p>
                                <p className="text-2xl font-bold text-purple-900">{dataset0.today?.totalItems || 0}</p>
                            </div>
                        </div>
                    )}

                    {Array.isArray(dataset2) && dataset2.length > 0 && (
                        <div>
                            <h5 className="text-lg font-bold text-gray-800 mb-3">Daily Sales Trend</h5>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-bold text-gray-700">DATE</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                            <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {dataset2.map((row: any, index: number) => (
                                            <tr key={index} className="hover:bg-gray-50">
                                                <td className="px-4 py-2">{row.period}</td>
                                                <td className="px-4 py-2 text-right font-mono">{row.orders}</td>
                                                <td className="px-4 py-2 text-right font-mono text-green-600 font-bold">Tsh {row.revenue.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            );
        }

        // Terminal Performance - FIXED
        if (reportId === 'terminal-performance') {
            return (
                <div className="space-y-6">
                    <h4 className="text-xl font-bold text-gray-800">Terminal Performance Comparison</h4>
                    {Array.isArray(dataset0) && dataset0.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-100">
                                    <tr>
                                        <th className="px-4 py-2 text-left font-bold text-gray-700">TERMINAL</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">TOTAL ORDERS</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">TOTAL REVENUE</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">AVG ORDER VALUE</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">MARKET SHARE</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {dataset0.map((terminal: any, index: number) => (
                                        <tr key={index} className="hover:bg-gray-50">
                                            <td className="px-4 py-2">
                                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${terminal.terminal_role === 'REGULAR' ? 'bg-blue-100 text-blue-700' :
                                                    terminal.terminal_role === 'VIP' ? 'bg-purple-100 text-purple-700' :
                                                        'bg-green-100 text-green-700'
                                                    }`}>
                                                    {terminal.terminal_role}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono text-lg font-bold">{terminal.total_orders || 0}</td>
                                            <td className="px-4 py-2 text-right font-mono text-lg font-bold text-green-600">
                                                Tsh {(terminal.total_revenue || 0).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono">
                                                Tsh {Math.round((terminal.total_revenue || 0) / (terminal.total_orders || 1)).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full font-bold text-sm">
                                                    {(terminal.revenue_percentage || 0).toFixed(1)}%
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            );
        }

        // Staff Reports
        if (reportId === 'staff-comprehensive') {
            return (
                <div className="space-y-6">
                    <h4 className="text-xl font-bold text-gray-800">Complete Staff Performance Analysis</h4>
                    {Array.isArray(dataset0) && dataset0.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-100">
                                    <tr>
                                        <th className="px-4 py-2 text-left font-bold text-gray-700">WAITER NAME</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">ORDERS</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">ITEMS SOLD</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">AVG ORDER</th>
                                        <th className="px-4 py-2 text-right font-bold text-gray-700">RATING</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {dataset0.map((waiter: any, index: number) => (
                                        <tr key={index} className="hover:bg-gray-50">
                                            <td className="px-4 py-2 font-bold text-gray-900">{waiter.waiter_name}</td>
                                            <td className="px-4 py-2 text-right font-mono">{waiter.total_orders || 0}</td>
                                            <td className="px-4 py-2 text-right font-mono">{waiter.total_items || 0}</td>
                                            <td className="px-4 py-2 text-right font-mono text-green-600 font-bold">
                                                Tsh {(waiter.total_revenue || 0).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono">
                                                Tsh {(waiter.avg_order_value || 0).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <span className={`px-3 py-1 rounded-full text-xs font-bold ${(waiter.total_revenue || 0) > 500000 ? 'bg-green-100 text-green-700' :
                                                    (waiter.total_revenue || 0) > 200000 ? 'bg-blue-100 text-blue-700' :
                                                        'bg-orange-100 text-orange-700'
                                                    }`}>
                                                    {(waiter.total_revenue || 0) > 500000 ? 'Excellent' :
                                                        (waiter.total_revenue || 0) > 200000 ? 'Good' : 'Average'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            );
        }

        // Inventory Reports
        if (reportId === 'inventory-comprehensive' || reportId === 'profit-margins') {
            const filteredInventory = filterItems(dataset0 || []);
            return (
                <div className="space-y-6">
                    <h4 className="text-xl font-bold text-gray-800">Complete Inventory & Profitability Analysis</h4>
                    {Array.isArray(dataset0) && dataset0.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-gray-100">
                                    <tr>
                                        <th className="px-2 py-2 text-left font-bold text-gray-700">ITEM</th>
                                        <th className="px-2 py-2 text-left font-bold text-gray-700">CATEGORY</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">STOCK</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">SOLD</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">BUY PRICE</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">SELL PRICE</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">COST</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">REVENUE</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">PROFIT</th>
                                        <th className="px-2 py-2 text-right font-bold text-gray-700">MARGIN</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {filteredInventory.map((item: any, index: number) => (
                                        <tr key={index} className="hover:bg-gray-50">
                                            <td className="px-2 py-2 font-medium text-sm">{item.name}</td>
                                            <td className="px-2 py-2 text-gray-600 text-xs">{item.category}</td>
                                            <td className="px-2 py-2 text-right font-mono text-orange-600 font-bold">{item.remaining_stock || 0}</td>
                                            <td className="px-2 py-2 text-right font-mono font-bold">{item.sold_stock || 0}</td>
                                            <td className="px-2 py-2 text-right font-mono text-gray-600">Tsh {(item.purchase_price || 0).toLocaleString()}</td>
                                            <td className="px-2 py-2 text-right font-mono">Tsh {(item.sell_price || 0).toLocaleString()}</td>
                                            <td className="px-2 py-2 text-right font-mono text-red-600">Tsh {(item.total_cost || 0).toLocaleString()}</td>
                                            <td className="px-2 py-2 text-right font-mono text-blue-600">Tsh {(item.total_revenue || 0).toLocaleString()}</td>
                                            <td className="px-2 py-2 text-right font-mono text-green-600 font-bold">Tsh {(item.profit || 0).toLocaleString()}</td>
                                            <td className="px-2 py-2 text-right">
                                                <span className={`px-2 py-1 rounded text-xs font-bold ${(item.profit_percentage || 0) >= 50 ? 'bg-green-100 text-green-700' :
                                                    (item.profit_percentage || 0) >= 30 ? 'bg-yellow-100 text-yellow-700' :
                                                        'bg-orange-100 text-orange-700'
                                                    }`}>
                                                    {(item.profit_percentage || 0).toFixed(1)}%
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-gray-100 font-bold">
                                    <tr>
                                        <td colSpan={6} className="px-2 py-2 text-right">TOTALS:</td>
                                        <td className="px-2 py-2 text-right font-mono text-red-600">
                                            Tsh {filteredInventory.reduce((sum: number, item: any) => sum + (item.total_cost || 0), 0).toLocaleString()}
                                        </td>
                                        <td className="px-2 py-2 text-right font-mono text-blue-600">
                                            Tsh {filteredInventory.reduce((sum: number, item: any) => sum + (item.total_revenue || 0), 0).toLocaleString()}
                                        </td>
                                        <td className="px-2 py-2 text-right font-mono text-green-600">
                                            Tsh {filteredInventory.reduce((sum: number, item: any) => sum + (item.profit || 0), 0).toLocaleString()}
                                        </td>
                                        <td className="px-2 py-2"></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </div>
            );
        }

        // Daily Sheet Audit (Datasheet Preview)
        if (reportId === 'daily-sheet-audit') {
            if (auditStep === 1) {
                // STEP 1: CALENDAR VIEW
                const calendarData = dataset0 || [];
                return (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h4 className="text-xl font-bold text-gray-800">Smart Audit Calendar</h4>
                                <p className="text-sm text-gray-500 italic">Select a date to audit transactions</p>
                            </div>
                            <div className="bg-blue-50 px-4 py-2 rounded-lg border border-blue-100">
                                <span className="text-sm font-semibold text-blue-700">Audit Mode: Calendar View</span>
                            </div>
                        </div>

                        {calendarData.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
                                {calendarData.map((day: any, index: number) => (
                                    <button
                                        key={index}
                                        onClick={() => {
                                            setAuditDate(day.date);
                                            setAuditStep(2);
                                        }}
                                        className="bg-white border-2 border-gray-100 hover:border-blue-500 hover:shadow-md transition-all rounded-xl p-4 text-left group"
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="p-2 bg-gray-50 group-hover:bg-blue-50 rounded-lg">
                                                <FontAwesomeIcon icon={faCalendarCheck} className="text-gray-400 group-hover:text-blue-500" />
                                            </div>
                                            <FontAwesomeIcon icon={faChevronRight} className="text-gray-300 group-hover:text-blue-400 text-xs" />
                                        </div>
                                        <div className="font-bold text-gray-800 text-sm">
                                            {new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </div>
                                        <div className="mt-2">
                                            <div className="text-[10px] text-gray-400 uppercase font-bold">Revenue</div>
                                            <div className="text-lg font-black text-blue-700">Tsh {(day.total_revenue || 0).toLocaleString()}</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="bg-gray-50 rounded-xl p-10 text-center border-2 border-dashed border-gray-200">
                                <FontAwesomeIcon icon={faCalendarAlt} className="text-gray-300 text-5xl mb-4" />
                                <p className="text-gray-500 font-medium">No sales data found for the selected period.</p>
                            </div>
                        )}
                    </div>
                );
            }

            if (auditStep === 2) {
                // STEP 2: WAITER SELECTION
                const waitersData = dataset0 || [];
                return (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <button
                                    onClick={() => setAuditStep(1)}
                                    className="flex items-center gap-2 text-blue-600 hover:text-blue-800 font-bold text-sm mb-2"
                                >
                                    <FontAwesomeIcon icon={faArrowLeft} /> Back to Calendar
                                </button>
                                <h4 className="text-xl font-bold text-gray-800">
                                    Waiters on {new Date(auditDate!).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
                                </h4>
                                <p className="text-sm text-gray-500 italic">Select a waiter to view their specific activity</p>
                            </div>
                            <div className="bg-green-50 px-4 py-2 rounded-lg border border-green-100 text-right">
                                <div className="text-[10px] text-green-600 uppercase font-bold">Total Daily Revenue</div>
                                <div className="text-lg font-black text-green-700">Tsh {waitersData.reduce((sum: number, w: any) => sum + (w.total_revenue || 0), 0).toLocaleString()}</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {waitersData.map((waiter: any, index: number) => (
                                <button
                                    key={index}
                                    onClick={() => {
                                        setAuditWaiterId(waiter.waiter_id);
                                        setAuditStep(3);
                                    }}
                                    className="bg-white border-2 border-gray-100 hover:border-green-500 hover:shadow-md transition-all rounded-xl p-5 text-left flex items-center gap-4 group"
                                >
                                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:bg-green-600 group-hover:text-white transition-colors">
                                        <FontAwesomeIcon icon={faUsers} size="lg" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="font-bold text-gray-800">{waiter.waiter_name}</div>
                                        <div className="text-xs text-gray-500">{waiter.orders_count || 0} Orders Processed</div>
                                        <div className="mt-1 text-sm font-bold text-green-700">Tsh {(waiter.total_revenue || 0).toLocaleString()}</div>
                                    </div>
                                    <FontAwesomeIcon icon={faChevronRight} className="text-gray-300 group-hover:text-green-400" />
                                </button>
                            ))}
                        </div>
                    </div>
                );
            }

            if (auditStep === 3) {
                // STEP 3: DETAILED LOGS
                const filteredLogs = filterItems(dataset0 || [], true);
                const waiterName = filteredLogs[0]?.waiter_name || 'Waiter';

                return (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <button
                                    onClick={() => setAuditStep(2)}
                                    className="flex items-center gap-2 text-blue-600 hover:text-blue-800 font-bold text-sm mb-2"
                                >
                                    <FontAwesomeIcon icon={faArrowLeft} /> Back to Waiters
                                </button>
                                <h4 className="text-xl font-bold text-gray-800">
                                    Audit for {waiterName}
                                </h4>
                                <p className="text-sm text-gray-500 italic">
                                    Transactions on {new Date(auditDate!).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
                                </p>
                            </div>
                            <div className="bg-indigo-50 px-4 py-2 rounded-lg border border-indigo-100 text-right">
                                <div className="text-[10px] text-indigo-600 uppercase font-bold">Audit Total</div>
                                <div className="text-lg font-black text-indigo-700">Tsh {filteredLogs.reduce((sum: number, r: any) => sum + (r.total_line || 0), 0).toLocaleString()}</div>
                            </div>
                        </div>

                        {filteredLogs.length > 0 ? (
                            <div className="overflow-x-auto shadow-lg rounded-xl border border-gray-200">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-800 text-white">
                                        <tr>
                                            <th className="px-3 py-3 text-left">TIMESTAMP</th>
                                            <th className="px-3 py-3 text-left">ITEM</th>
                                            <th className="px-3 py-3 text-right">QTY</th>
                                            <th className="px-3 py-3 text-right">PRICE</th>
                                            <th className="px-3 py-3 text-right">TOTAL</th>
                                            <th className="px-3 py-3 text-left">TERMINAL</th>
                                            <th className="px-3 py-3 text-left">ACTION</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 bg-white">
                                        {filteredLogs.map((row: any, index: number) => (
                                            <tr key={index} className="hover:bg-blue-50 transition-colors">
                                                <td className="px-3 py-2 font-mono text-gray-500">
                                                    {new Date(row.timestamp).toLocaleString('en-GB', {
                                                        day: '2-digit', month: '2-digit', year: 'numeric',
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </td>
                                                <td className="px-3 py-2 font-bold text-gray-800">
                                                    {row.item_name}
                                                    <div className="text-[10px] text-gray-400 font-normal italic">{row.category}</div>
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold">{row.qty}</td>
                                                <td className="px-3 py-2 text-right">Tsh {(row.price || 0).toLocaleString()}</td>
                                                <td className="px-3 py-2 text-right font-bold text-blue-700">Tsh {(row.total_line || 0).toLocaleString()}</td>
                                                <td className="px-3 py-2">
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${row.terminal_role === 'REGULAR' ? 'bg-blue-100 text-blue-700' :
                                                        row.terminal_role === 'VIP' ? 'bg-purple-100 text-purple-700' :
                                                            'bg-green-100 text-green-700'
                                                        }`}>
                                                        {row.terminal_role}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${(row.action_type || '').includes('bill') ? 'bg-indigo-100 text-indigo-700' :
                                                        (row.action_type || '').includes('kitchen') ? 'bg-orange-100 text-orange-700' :
                                                            'bg-gray-100 text-gray-700'
                                                        }`}>
                                                        {row.action_type}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="bg-gray-50 rounded-xl p-10 text-center border-2 border-dashed border-gray-200">
                                <FontAwesomeIcon icon={faClipboardList} className="text-gray-300 text-5xl mb-4" />
                                <p className="text-gray-500 font-medium">No raw transactions found for the current filters.</p>
                            </div>
                        )}
                    </div>
                );
            }
        }

        return (
            <div className="text-center py-8">
                <p className="text-gray-500">No data available for this report</p>
            </div>
        );
    }
};

export default ReportsPage;
