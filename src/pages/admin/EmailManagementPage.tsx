import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faEnvelope,
    faCog,
    faUsers,
    faBell,
    faHistory,
    faCheckCircle,
    faExclamationCircle,
    faPlus,
    faTrash,
    faPaperPlane
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface EmailSettings {
    smtp_host: string;
    smtp_port: number;
    smtp_user: string;
    from_email: string;
    from_name: string;
    is_configured: number;
}

interface Recipient {
    id: number;
    alert_type: string;
    email: string;
    name: string;
    is_active: number;
}

interface EmailAlert {
    id: number;
    alert_type: string;
    enabled: number;
    schedule_time: string | null;
    threshold_value: number | null;
    last_sent: string | null;
}

const EmailManagementPage: React.FC = () => {
    const [settings, setSettings] = useState<EmailSettings | null>(null);
    const [recipients, setRecipients] = useState<Recipient[]>([]);
    const [alerts, setAlerts] = useState<EmailAlert[]>([]);
    const [loading, setLoading] = useState(true);

    // SMTP Configuration Form
    const [smtpUser, setSmtpUser] = useState('');
    const [smtpPassword, setSmtpPassword] = useState('');
    const [fromEmail, setFromEmail] = useState('ispaceventure@gmail.com');
    const [fromName, setFromName] = useState('Triple Nine POS');

    // New Recipient Form
    const [showAddRecipient, setShowAddRecipient] = useState(false);
    const [newRecipientEmail, setNewRecipientEmail] = useState('');
    const [newRecipientName, setNewRecipientName] = useState('');
    const [newRecipientType, setNewRecipientType] = useState('low_stock');

    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error'>('success');

    useEffect(() => {
        fetchEmailData();
    }, []);

    const fetchEmailData = async () => {
        try {
            const [settingsRes, recipientsRes, alertsRes] = await Promise.all([
                fetch(`${API_ENDPOINTS.admin}/email/settings`),
                fetch(`${API_ENDPOINTS.admin}/email/recipients`),
                fetch(`${API_ENDPOINTS.admin}/email/alerts`)
            ]);

            const settingsData = await settingsRes.json();
            const recipientsData = await recipientsRes.json();
            const alertsData = await alertsRes.json();

            if (settingsData.success) {
                setSettings(settingsData.settings);
                setSmtpUser(settingsData.settings?.smtp_user || '');
                setFromEmail(settingsData.settings?.from_email || 'ispaceventure@gmail.com');
                setFromName(settingsData.settings?.from_name || 'Triple Nine POS');
            }

            if (recipientsData.success) setRecipients(recipientsData.recipients);
            if (alertsData.success) setAlerts(alertsData.alerts);
        } catch (error) {
            console.error('Failed to fetch email data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSettings = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/email/settings`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    smtp_user: smtpUser,
                    smtp_password: smtpPassword,
                    from_email: fromEmail,
                    from_name: fromName
                })
            });

            const data = await response.json();

            if (data.success) {
                setMessage('Email settings saved successfully!');
                setMessageType('success');
                fetchEmailData();
            } else {
                setMessage(data.error || 'Failed to save settings');
                setMessageType('error');
            }
        } catch (error) {
            setMessage('Connection error');
            setMessageType('error');
        }
    };

    const handleTestConnection = async () => {
        try {
            setMessage('Testing connection...');
            setMessageType('success');

            const response = await fetch(`${API_ENDPOINTS.admin}/email/test-connection`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                setMessage('✅ SMTP connection successful!');
                setMessageType('success');
            } else {
                setMessage(`❌ Connection failed: ${data.error}`);
                setMessageType('error');
            }
        } catch (error) {
            setMessage('Connection test failed');
            setMessageType('error');
        }
    };

    const handleSendTestEmail = async (alertType: string) => {
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/email/send-test/${alertType}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: fromEmail })
            });

            const data = await response.json();

            if (data.success) {
                setMessage(`Test email sent successfully to ${fromEmail}!`);
                setMessageType('success');
            } else {
                setMessage(`Failed to send test email: ${data.error}`);
                setMessageType('error');
            }
        } catch (error) {
            setMessage('Failed to send test email');
            setMessageType('error');
        }
    };

    const handleAddRecipient = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/email/recipients`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    alert_type: newRecipientType,
                    email: newRecipientEmail,
                    name: newRecipientName
                })
            });

            const data = await response.json();

            if (data.success) {
                setMessage('Recipient added successfully!');
                setMessageType('success');
                setShowAddRecipient(false);
                setNewRecipientEmail('');
                setNewRecipientName('');
                fetchEmailData();
            } else {
                setMessage(data.error || 'Failed to add recipient');
                setMessageType('error');
            }
        } catch (error) {
            setMessage('Failed to add recipient');
            setMessageType('error');
        }
    };

    const handleDeleteRecipient = async (id: number) => {
        if (!confirm('Are you sure you want to remove this recipient?')) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/email/recipients/${id}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (data.success) {
                setMessage('Recipient removed successfully');
                setMessageType('success');
                fetchEmailData();
            }
        } catch (error) {
            setMessage('Failed to remove recipient');
            setMessageType('error');
        }
    };

    const alertTypeNames: Record<string, string> = {
        low_stock: 'Low Stock Alerts',
        daily_summary: 'Daily Sales Summary',
        weekly_report: 'Weekly Performance Report',
        revenue_milestone: 'Revenue Milestones',
        staff_performance: 'Staff Performance Alerts'
    };

    const alertTypeDescriptions: Record<string, string> = {
        low_stock: 'Instant notifications when inventory runs low',
        daily_summary: 'End-of-day sales and revenue report',
        weekly_report: 'Comprehensive weekly performance analytics',
        revenue_milestone: 'Celebrate when revenue targets are hit',
        staff_performance: 'Exceptional or underperforming waiter alerts'
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-3xl font-bold text-gray-800">Email Notifications</h2>
                <p className="text-gray-600 mt-1">Configure automated alerts and email settings</p>
            </div>

            {/* Message */}
            {message && (
                <div className={`p-4 rounded-xl border-2 ${messageType === 'success'
                    ? 'bg-green-50 border-green-200 text-green-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                    }`}>
                    <FontAwesomeIcon icon={messageType === 'success' ? faCheckCircle : faExclamationCircle} className="mr-2" />
                    {message}
                </div>
            )}

            {/* SMTP Configuration */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex items-center mb-6">
                    <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mr-4">
                        <FontAwesomeIcon icon={faCog} className="text-2xl text-blue-600" />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">Gmail Configuration</h3>
                        <p className="text-sm text-gray-600">Configure SMTP settings for sending emails</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Gmail Address</label>
                        <input
                            type="email"
                            value={smtpUser}
                            onChange={(e) => setSmtpUser(e.target.value)}
                            placeholder="ispaceventure@gmail.com"
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Google App Password
                            <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-blue-600 text-xs ml-2">
                                (Get App Password)
                            </a>
                        </label>
                        <input
                            type="password"
                            value={smtpPassword}
                            onChange={(e) => setSmtpPassword(e.target.value)}
                            placeholder="16-character app password"
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">From Email</label>
                        <input
                            type="email"
                            value={fromEmail}
                            onChange={(e) => setFromEmail(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">From Name</label>
                        <input
                            type="text"
                            value={fromName}
                            onChange={(e) => setFromName(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                        />
                    </div>
                </div>

                <div className="flex gap-3 mt-6">
                    <button
                        onClick={handleSaveSettings}
                        className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-lg"
                    >
                        <FontAwesomeIcon icon={faCog} className="mr-2" />
                        Save Settings
                    </button>

                    <button
                        onClick={handleTestConnection}
                        className="px-6 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-all shadow-lg"
                    >
                        <FontAwesomeIcon icon={faCheckCircle} className="mr-2" />
                        Test Connection
                    </button>
                </div>
            </div>

            {/* Alert Types */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex items-center mb-6">
                    <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mr-4">
                        <FontAwesomeIcon icon={faBell} className="text-2xl text-purple-600" />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">Alert Types</h3>
                        <p className="text-sm text-gray-600">Manage automated email notifications</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {alerts.map(alert => (
                        <div key={alert.id} className="border-2 border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-all">
                            <div className="flex items-start justify-between mb-3">
                                <div>
                                    <h4 className="font-bold text-gray-800">{alertTypeNames[alert.alert_type]}</h4>
                                    <p className="text-xs text-gray-600 mt-1">{alertTypeDescriptions[alert.alert_type]}</p>
                                </div>
                                <button
                                    onClick={() => handleSendTestEmail(alert.alert_type)}
                                    className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold hover:bg-blue-200"
                                >
                                    <FontAwesomeIcon icon={faPaperPlane} className="mr-1" />
                                    Test
                                </button>
                            </div>

                            <div className="flex items-center justify-between text-sm">
                                <span className={`font-semibold ${alert.enabled ? 'text-green-600' : 'text-gray-400'}`}>
                                    {alert.enabled ? '✓ Enabled' : '✗ Disabled'}
                                </span>
                                {alert.schedule_time && (
                                    <span className="text-gray-600">⏰ {alert.schedule_time}</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Recipients Management */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center">
                        <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mr-4">
                            <FontAwesomeIcon icon={faUsers} className="text-2xl text-orange-600" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-gray-800">Email Recipients</h3>
                            <p className="text-sm text-gray-600">Manage who receives notifications</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowAddRecipient(!showAddRecipient)}
                        className="px-4 py-2 bg-orange-600 text-white rounded-xl font-semibold hover:bg-orange-700 transition-all"
                    >
                        <FontAwesomeIcon icon={faPlus} className="mr-2" />
                        Add Recipient
                    </button>
                </div>

                {/* Add Recipient Form */}
                {showAddRecipient && (
                    <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 mb-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <input
                                type="email"
                                placeholder="Email address"
                                value={newRecipientEmail}
                                onChange={(e) => setNewRecipientEmail(e.target.value)}
                                className="px-4 py-2 border-2 border-gray-300 rounded-lg"
                            />
                            <input
                                type="text"
                                placeholder="Name (optional)"
                                value={newRecipientName}
                                onChange={(e) => setNewRecipientName(e.target.value)}
                                className="px-4 py-2 border-2 border-gray-300 rounded-lg"
                            />
                            <select
                                value={newRecipientType}
                                onChange={(e) => setNewRecipientType(e.target.value)}
                                className="px-4 py-2 border-2 border-gray-300 rounded-lg"
                            >
                                {Object.entries(alertTypeNames).map(([key, name]) => (
                                    <option key={key} value={key}>{name}</option>
                                ))}
                            </select>
                        </div>
                        <button
                            onClick={handleAddRecipient}
                            className="mt-3 px-4 py-2 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700"
                        >
                            Add Recipient
                        </button>
                    </div>
                )}

                {/* Recipients Table */}
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Name</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Email</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Alert Type</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {recipients.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                                        No recipients configured. Add one to start receiving email alerts.
                                    </td>
                                </tr>
                            ) : (
                                recipients.map(recipient => (
                                    <tr key={recipient.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 font-semibold text-gray-800">{recipient.name || '-'}</td>
                                        <td className="px-4 py-3 text-gray-600">{recipient.email}</td>
                                        <td className="px-4 py-3">
                                            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                                                {alertTypeNames[recipient.alert_type]}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <button
                                                onClick={() => handleDeleteRecipient(recipient.id)}
                                                className="px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm font-semibold hover:bg-red-200"
                                            >
                                                <FontAwesomeIcon icon={faTrash} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Instructions */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-blue-900 mb-3">📧 Setup Instructions</h3>
                <ol className="space-y-2 text-sm text-blue-800">
                    <li className="flex items-start">
                        <span className="font-bold mr-2">1.</span>
                        <span>Go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="underline">Google App Passwords</a> and create a new app password for "Mail"</span>
                    </li>
                    <li className="flex items-start">
                        <span className="font-bold mr-2">2.</span>
                        <span>Enter your Gmail address and the 16-character app password above</span>
                    </li>
                    <li className="flex items-start">
                        <span className="font-bold mr-2">3.</span>
                        <span>Click "Test Connection" to verify SMTP settings</span>
                    </li>
                    <li className="flex items-start">
                        <span className="font-bold mr-2">4.</span>
                        <span>Add email recipients for each alert type you want to enable</span>
                    </li>
                    <li className="flex items-start">
                        <span className="font-bold mr-2">5.</span>
                        <span>Use "Test" buttons to send sample emails and verify they work correctly</span>
                    </li>
                </ol>
            </div>
        </div>
    );
};

export default EmailManagementPage;
