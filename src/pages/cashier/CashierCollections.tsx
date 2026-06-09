import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCalendarAlt,
    faSearch,
    faDownload,
    faMoneyBillWave,
    faCheckCircle,
    faPauseCircle
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface CollectionReport {
    date: string;
    total_bills: number;
    total_amount: number;
    collected_bills: number;
    collected_amount: number;
    pending_bills: number;
    pending_amount: number;
}

const CashierCollections: React.FC = () => {
    const [report, setReport] = useState<CollectionReport[]>([]);
    const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchReport();
    }, [startDate, endDate]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_ENDPOINTS.cashier}/v2/collection-report?startDate=${startDate}&endDate=${endDate}`);
            const data = await response.json();
            if (data.success) {
                setReport(data.report);
            }
        } catch (error) {
            console.error('Failed to fetch report:', error);
        } finally {
            setLoading(false);
        }
    };

    const totalCollected = report.reduce((sum, day) => sum + day.collected_amount, 0);
    const totalPending = report.reduce((sum, day) => sum + day.pending_amount, 0);
    const totalAmount = report.reduce((sum, day) => sum + day.total_amount, 0);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Collection Reports</h2>
                <p className="text-gray-600 mt-1">Review historical collection data and settlements</p>
            </div>

            {/* Date Range Picker */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date</label>
                        <div className="relative">
                            <FontAwesomeIcon icon={faCalendarAlt} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">End Date</label>
                        <div className="relative">
                            <FontAwesomeIcon icon={faCalendarAlt} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
                            />
                        </div>
                    </div>
                    <button
                        onClick={fetchReport}
                        className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg transition-all flex items-center justify-center"
                    >
                        <FontAwesomeIcon icon={faSearch} className="mr-2" />
                        Generate Report
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                <div className="bg-teal-600 rounded-2xl p-6 text-white shadow-lg">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold opacity-80 uppercase">Total Revenue</span>
                        <FontAwesomeIcon icon={faMoneyBillWave} className="text-2xl opacity-50" />
                    </div>
                    <h3 className="text-3xl font-bold">Tsh {totalAmount.toLocaleString()}</h3>
                </div>
                <div className="bg-green-600 rounded-2xl p-6 text-white shadow-lg">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold opacity-80 uppercase">Settled</span>
                        <FontAwesomeIcon icon={faCheckCircle} className="text-2xl opacity-50" />
                    </div>
                    <h3 className="text-3xl font-bold">Tsh {totalCollected.toLocaleString()}</h3>
                </div>
                <div className="bg-orange-500 rounded-2xl p-6 text-white shadow-lg">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold opacity-80 uppercase">Remaining</span>
                        <FontAwesomeIcon icon={faPauseCircle} className="text-2xl opacity-50" />
                    </div>
                    <h3 className="text-3xl font-bold">Tsh {totalPending.toLocaleString()}</h3>
                </div>
            </div>

            {/* Details Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <h3 className="font-bold text-gray-800 uppercase tracking-wider text-sm">Historical Collections</h3>
                    <button className="text-teal-600 hover:text-teal-700 font-bold text-sm flex items-center">
                        <FontAwesomeIcon icon={faDownload} className="mr-2" /> Export CSV
                    </button>
                </div>
                <div className="block md:hidden p-4 space-y-3">
                    {loading ? (
                        <div className="px-6 py-8 text-center text-gray-400 animate-pulse font-medium italic">Loading report data...</div>
                    ) : report.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-400 font-medium italic">No data found for the selected range.</div>
                    ) : (
                        report.map((day, idx) => (
                            <div key={idx} className="border border-gray-200 rounded-2xl p-4">
                                <div className="flex items-center justify-between">
                                    <div className="font-bold text-gray-800">{new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                    <div className="text-sm font-mono font-bold text-gray-700">Tsh {day.total_amount.toLocaleString()}</div>
                                </div>
                                <div className="mt-3 grid grid-cols-3 gap-2">
                                    <div className="bg-gray-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-gray-500 font-semibold">Bills</div>
                                        <div className="font-mono font-bold">{day.total_bills}</div>
                                    </div>
                                    <div className="bg-green-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-green-700 font-semibold">Settled</div>
                                        <div className="font-mono font-bold">{day.collected_bills}</div>
                                    </div>
                                    <div className="bg-orange-50 rounded-xl p-2 text-center">
                                        <div className="text-xs text-orange-700 font-semibold">Pending</div>
                                        <div className="font-mono font-bold">{day.pending_bills}</div>
                                    </div>
                                </div>
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="bg-green-50 rounded-xl p-2">
                                        <div className="text-xs text-green-700 font-semibold">Settled Amount</div>
                                        <div className="font-mono font-bold text-green-700">{day.collected_amount.toLocaleString()}</div>
                                    </div>
                                    <div className="bg-orange-50 rounded-xl p-2">
                                        <div className="text-xs text-orange-700 font-semibold">Pending Amount</div>
                                        <div className="font-mono font-bold text-orange-700">{day.pending_amount.toLocaleString()}</div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="text-left text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-100">
                                <th className="px-6 py-4">Date</th>
                                <th className="px-6 py-4 text-center">Bills</th>
                                <th className="px-6 py-4 text-right">Total Amount</th>
                                <th className="px-6 py-4 text-center">Settled Bills</th>
                                <th className="px-6 py-4 text-right text-green-600">Settled Amount</th>
                                <th className="px-6 py-4 text-right text-orange-600">Pending Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-gray-400 animate-pulse font-medium italic">
                                        Loading report data...
                                    </td>
                                </tr>
                            ) : report.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-gray-400 font-medium italic">
                                        No data found for the selected range.
                                    </td>
                                </tr>
                            ) : (
                                report.map((day, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 font-semibold text-gray-800">{new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                                        <td className="px-6 py-4 text-center font-mono text-gray-600">{day.total_bills}</td>
                                        <td className="px-6 py-4 text-right font-mono font-bold text-gray-700">{day.total_amount.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-center font-mono text-green-600">{day.collected_bills}</td>
                                        <td className="px-6 py-4 text-right font-mono font-bold text-green-600">{day.collected_amount.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right font-mono font-bold text-orange-600">{day.pending_amount.toLocaleString()}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default CashierCollections;
