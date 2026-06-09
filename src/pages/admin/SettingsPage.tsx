import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faLock,
    faCoins,
    faBoxes,
    faSave,
    faCheckCircle,
    faExclamationCircle
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

const SettingsPage: React.FC = () => {
    const [oldPasscode, setOldPasscode] = useState('');
    const [newPasscode, setNewPasscode] = useState('');
    const [confirmPasscode, setConfirmPasscode] = useState('');
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error'>('success');
    const [loading, setLoading] = useState(false);

    const handleChangePasscode = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage('');

        // Validation
        if (!/^\d{6}$/.test(newPasscode)) {
            setMessage('New passcode must be exactly 6 digits');
            setMessageType('error');
            return;
        }

        if (newPasscode !== confirmPasscode) {
            setMessage('New passcode and confirmation do not match');
            setMessageType('error');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/auth/change-passcode`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ oldPasscode, newPasscode })
            });

            const data = await response.json();

            if (data.success) {
                setMessage('Passcode updated successfully!');
                setMessageType('success');
                setOldPasscode('');
                setNewPasscode('');
                setConfirmPasscode('');
            } else {
                setMessage(data.error || 'Failed to update passcode');
                setMessageType('error');
            }
        } catch (error) {
            setMessage('Connection error. Please try again.');
            setMessageType('error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-2xl lg:text-3xl font-bold text-gray-800">System Settings</h2>
                <p className="text-gray-600 mt-1">Manage admin configuration and preferences</p>
            </div>

            {/* Settings Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Change Admin Passcode */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                    <div className="flex items-center mb-6">
                        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mr-4">
                            <FontAwesomeIcon icon={faLock} className="text-2xl text-blue-600" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-gray-800">Admin Passcode</h3>
                            <p className="text-sm text-gray-600">Update your 6-digit admin passcode</p>
                        </div>
                    </div>

                    <form onSubmit={handleChangePasscode} className="space-y-4">
                        {/* Current Passcode */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Current Passcode
                            </label>
                            <input
                                type="password"
                                value={oldPasscode}
                                onChange={(e) => setOldPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full px-4 py-3 text-center font-mono text-xl tracking-widest border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                                maxLength={6}
                                required
                            />
                        </div>

                        {/* New Passcode */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                New Passcode
                            </label>
                            <input
                                type="password"
                                value={newPasscode}
                                onChange={(e) => setNewPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full px-4 py-3 text-center font-mono text-xl tracking-widest border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                                maxLength={6}
                                required
                            />
                        </div>

                        {/* Confirm Passcode */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Confirm New Passcode
                            </label>
                            <input
                                type="password"
                                value={confirmPasscode}
                                onChange={(e) => setConfirmPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="000000"
                                className="w-full px-4 py-3 text-center font-mono text-xl tracking-widest border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                                maxLength={6}
                                required
                            />
                        </div>

                        {/* Message */}
                        {message && (
                            <div className={`p-4 rounded-xl border-2 ${messageType === 'success'
                                ? 'bg-green-50 border-green-200 text-green-800'
                                : 'bg-red-50 border-red-200 text-red-800'
                                }`}>
                                <div className="flex items-center">
                                    <FontAwesomeIcon
                                        icon={messageType === 'success' ? faCheckCircle : faExclamationCircle}
                                        className="mr-2"
                                    />
                                    <span className="font-medium">{message}</span>
                                </div>
                            </div>
                        )}

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading || oldPasscode.length !== 6 || newPasscode.length !== 6}
                            className={`w-full py-3 rounded-xl font-bold text-white transition-all ${loading || oldPasscode.length !== 6 || newPasscode.length !== 6
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-blue-600 hover:bg-blue-700 shadow-lg hover:shadow-xl'
                                }`}
                        >
                            <FontAwesomeIcon icon={faSave} className="mr-2" />
                            {loading ? 'Updating...' : 'Update Passcode'}
                        </button>
                    </form>
                </div>

                {/* System Information */}
                <div className="space-y-6">
                    {/* VIP Markup Info */}
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center mb-4">
                            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mr-4">
                                <FontAwesomeIcon icon={faCoins} className="text-2xl text-purple-600" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">VIP Pricing</h3>
                                <p className="text-gray-500 text-sm">Adjust VIP markup percentage</p>
                            </div>
                        </div>
                        <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-semibold text-gray-700">Markup Type:</span>
                                <span className="text-lg font-bold text-purple-600">Fixed Amount</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-gray-700">Markup Value:</span>
                                <span className="text-lg font-bold text-purple-600">+500 TZS</span>
                            </div>
                        </div>
                        <p className="text-xs text-gray-500 mt-3">
                            VIP prices are calculated by adding 500 TZS to regular prices
                        </p>
                    </div>

                    {/* Low Stock Threshold */}
                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                        <div className="flex items-center mb-4">
                            <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mr-4">
                                <FontAwesomeIcon icon={faBoxes} className="text-2xl text-orange-600" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">Stock Alerts</h3>
                                <p className="text-sm text-gray-600">Inventory warning settings</p>
                            </div>
                        </div>
                        <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-gray-700">Low Stock Threshold:</span>
                                <span className="text-lg font-bold text-orange-600">10 items</span>
                            </div>
                        </div>
                        <p className="text-xs text-gray-500 mt-3">
                            Items with stock below this threshold will trigger alerts
                        </p>
                    </div>
                </div>
            </div>

            {/* System Info Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl shadow-lg p-5 lg:p-6 text-white transition-transform hover:scale-[1.02]">
                    <h4 className="text-xs lg:text-sm font-semibold opacity-90 mb-2 uppercase tracking-wider">System Version</h4>
                    <p className="text-2xl lg:text-3xl font-bold">v1.0.0</p>
                    <p className="text-xs lg:text-sm opacity-75 mt-2">Triple Nine POS Admin</p>
                </div>

                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl shadow-lg p-5 lg:p-6 text-white transition-transform hover:scale-[1.02]">
                    <h4 className="text-xs lg:text-sm font-semibold opacity-90 mb-2 uppercase tracking-wider">Active Terminals</h4>
                    <p className="text-2xl lg:text-3xl font-bold">3</p>
                    <p className="text-xs lg:text-sm opacity-75 mt-2">Regular, VIP, Kitchen</p>
                </div>

                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl shadow-lg p-5 lg:p-6 text-white transition-transform hover:scale-[1.02] sm:col-span-2 lg:col-span-1">
                    <h4 className="text-xs lg:text-sm font-semibold opacity-90 mb-2 uppercase tracking-wider">Database</h4>
                    <p className="text-2xl lg:text-3xl font-bold">SQLite</p>
                    <p className="text-xs lg:text-sm opacity-75 mt-2">Local database file</p>
                </div>
            </div>

            {/* Additional Info */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-blue-900 mb-3">💡 Important Information</h3>
                <ul className="space-y-2 text-sm text-blue-800">
                    <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>Keep your admin passcode secure and change it regularly</span>
                    </li>
                    <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>System automatically backs up data to prevent loss</span>
                    </li>
                    <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>For VIP markup changes, contact system administrator</span>
                    </li>
                    <li className="flex items-start">
                        <span className="mr-2">•</span>
                        <span>Low stock alerts appear on the main dashboard</span>
                    </li>
                </ul>
            </div>
        </div>
    );
};

export default SettingsPage;
