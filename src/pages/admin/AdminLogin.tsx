import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faUser } from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';
import MockCredentialsPanel from '../../mock/MockCredentialsPanel';

const AdminLogin: React.FC = () => {
    const [passcode, setPasscode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem('admin_token');
        if (token) {
            navigate('/xyz-portal/dashboard', { replace: true });
        }
    }, [navigate]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        // Validate 6-digit passcode
        if (!/^\d{6}$/.test(passcode)) {
            setError('Passcode must be exactly 6 digits');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_ENDPOINTS.auth}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ passcode })
            });

            const data = await response.json();

            if (data.success) {
                // Store auth token
                localStorage.setItem('admin_token', data.token);
                navigate('/xyz-portal/dashboard', { replace: true });
            } else {
                setError(data.error || 'Invalid passcode');
            }
        } catch (err) {
            setError('Connection error. Please check the server.');
            console.error('Login error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handlePasscodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/\D/g, '').slice(0, 6);
        setPasscode(value);
        setError('');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-600 via-purple-600 to-pink-500 flex items-center justify-center p-4">
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-10">
                <div className="absolute inset-0" style={{
                    backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
                    backgroundSize: '40px 40px'
                }}></div>
            </div>

            {/* Login Card */}
            <div className="relative bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                        <FontAwesomeIcon icon={faLock} className="text-4xl text-white" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">Admin Portal</h1>
                    <p className="text-gray-600">Enter your 6-digit passcode to continue</p>
                </div>

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Passcode Input */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Admin Passcode
                        </label>
                        <div className="relative">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2">
                                <FontAwesomeIcon icon={faUser} className="text-gray-400" />
                            </div>
                            <input
                                type="password"
                                value={passcode}
                                onChange={handlePasscodeChange}
                                placeholder="••••••"
                                className="w-full pl-12 pr-4 py-4 text-center text-2xl font-mono tracking-widest border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                                maxLength={6}
                                autoFocus
                            />
                        </div>
                        <p className="text-xs text-gray-500 mt-2 text-center">
                            {passcode.length}/6 digits entered
                        </p>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4">
                            <p className="text-red-600 text-sm text-center font-medium">{error}</p>
                        </div>
                    )}

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={loading || passcode.length !== 6}
                        className={`w-full py-4 rounded-xl font-bold text-white text-lg shadow-lg transition-all transform ${loading || passcode.length !== 6
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 hover:scale-105 active:scale-95'
                            }`}
                    >
                        {loading ? (
                            <span className="flex items-center justify-center">
                                <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                Authenticating...
                            </span>
                        ) : (
                            'Access Admin Dashboard'
                        )}
                    </button>
                </form>

                {/* Footer */}
                <div className="mt-8 text-center">
                    <p className="text-xs text-gray-500">
                        Triple Nine Restaurant POS System
                    </p>
                </div>

                <MockCredentialsPanel variant="light" compact />
            </div>
        </div>
    );
};

export default AdminLogin;
