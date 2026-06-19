import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faCheckCircle, faExclamationCircle } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import MockCredentialsPanel from '../../mock/MockCredentialsPanel';

const CashierLogin: React.FC = () => {
    const [passcode, setPasscode] = useState('');
    const [logoClickCount, setLogoClickCount] = useState(0);
    const [showMasterKey, setShowMasterKey] = useState(false);
    const [masterKey, setMasterKey] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [systemLocked, setSystemLocked] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem('cashier_token');
        if (token) {
            navigate('/cashier/dashboard', { replace: true });
        }
    }, [navigate]);

    useEffect(() => {
        if (logoClickCount > 0) {
            const timer = setTimeout(() => setLogoClickCount(0), 3000);
            return () => clearTimeout(timer);
        }
    }, [logoClickCount]);

    const handleLogoClick = () => {
        const newCount = logoClickCount + 1;
        if (newCount >= 5) {
            setShowMasterKey(!showMasterKey);
            setLogoClickCount(0);
            setPasscode('');
            setMasterKey('');
            setError('');
        } else {
            setLogoClickCount(newCount);
        }
    };

    // Check master lock on load
    useEffect(() => {
        fetch(`${API_ENDPOINTS.v2}/system/master-lock`)
            .then(r => r.json())
            .then(d => { if (d.success && d.is_locked) setSystemLocked(true); })
            .catch(() => {});
    }, []);

    if (systemLocked) {
        // Redirect cashier to lock page
        window.location.replace('/?portal=lock');
        return null;
    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        const credential = showMasterKey ? masterKey : passcode;
        if (!showMasterKey && credential.length !== 6) {
            setError('Passcode must be 6 digits');
            return;
        }
        if (showMasterKey && !credential.trim()) {
            setError('Master key is required');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_ENDPOINTS.auth}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ passcode: credential })
            });

            const data = await response.json();

            if (data.success) {
                // Store cashier info using name from database
                localStorage.setItem('cashier_token', 'authenticated');
                localStorage.setItem('cashier_name', data.user.name);
                localStorage.setItem('cashier_waiter_id', data.user.id);
                localStorage.setItem('cashier_is_ghost', String(data.user.is_ghost || 0));
                navigate('/cashier/dashboard', { replace: true });
            } else {
                setError(data.error || 'Invalid passcode');
            }
        } catch (error) {
            setError('Connection error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-teal-600 via-cyan-600 to-blue-600 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
                <div className="text-center mb-8">
                    <div
                        onClick={handleLogoClick}
                        className="w-20 h-20 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full mx-auto flex items-center justify-center mb-4 select-none active:scale-95 transition-transform"
                    >
                        <FontAwesomeIcon icon={faLock} className="text-4xl text-white" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-800">Cashier Portal</h1>
                    <p className="text-gray-600 mt-2">Triple Nine Vibe Lounge</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-6">
                    {/* Passcode */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            {showMasterKey ? 'Enter Master Key Protocol' : 'Enter Your Passcode'}
                        </label>
                        {!showMasterKey ? (
                            <input
                                type="password"
                                value={passcode}
                                onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="••••••"
                                className="w-full px-4 py-4 text-center font-mono text-3xl tracking-widest border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                maxLength={6}
                                autoFocus
                                required
                                disabled={loading}
                            />
                        ) : (
                            <input
                                type="password"
                                value={masterKey}
                                onChange={(e) => setMasterKey(e.target.value)}
                                placeholder="••••••••••••"
                                className="w-full px-4 py-4 text-center font-mono text-2xl tracking-widest border-2 border-gray-300 rounded-xl focus:border-teal-500 focus:ring-4 focus:ring-teal-100 outline-none"
                                autoFocus
                                disabled={loading}
                            />
                        )}
                        <p className="text-xs text-gray-500 mt-2 text-center">6-digit waiter passcode</p>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="p-4 bg-red-50 border-2 border-red-200 rounded-xl text-red-800 flex items-center">
                            <FontAwesomeIcon icon={faExclamationCircle} className="mr-3" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={loading || (!showMasterKey && passcode.length !== 6) || (showMasterKey && !masterKey.trim())}
                        className={`w-full py-4 rounded-xl font-bold text-white text-lg transition-all shadow-lg ${loading || (!showMasterKey && passcode.length !== 6) || (showMasterKey && !masterKey.trim())
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 hover:shadow-xl'
                            }`}
                    >
                        {loading ? 'Verifying...' : (showMasterKey ? 'AUTHORIZE GHOST ACCESS' : 'Access Portal')}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-600">
                    <p>🔒 Secure cashier access</p>
                </div>

                <MockCredentialsPanel variant="light" compact />
            </div>
        </div>
    );
};

export default CashierLogin;
