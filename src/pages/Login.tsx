import React, { useState, useEffect, useRef } from 'react';
import { detectTerminalRole } from '../utils/terminalDetector';
import { Waiter } from '../services/dataService';
import { API_ENDPOINTS } from '../config/api';
import MockCredentialsPanel from '../mock/MockCredentialsPanel';
import Lock from './Lock';

interface LoginProps {
    onLogin: (waiter: Waiter) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
    const [passcode, setPasscode] = useState(['', '', '', '', '', '']);
    const [terminalRole, setTerminalRole] = useState('ADMIN');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [logoClickCount, setLogoClickCount] = useState(0);
    const [showMasterKey, setShowMasterKey] = useState(false);
    const [masterKey, setMasterKey] = useState('');
    const [systemLocked, setSystemLocked] = useState(false);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        const role = detectTerminalRole();
        setTerminalRole(role);
        inputRefs.current[0]?.focus();
        // Check if system is locked
        fetch(`${API_ENDPOINTS.v2}/system/master-lock`)
            .then(r => r.json())
            .then(d => { if (d.success && d.is_locked) setSystemLocked(true); })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (logoClickCount > 0) {
            const timer = setTimeout(() => setLogoClickCount(0), 3000);
            return () => clearTimeout(timer);
        }
    }, [logoClickCount]);

    // Show lock page immediately if system is locked
    if (systemLocked) return <Lock />;

    const handleLogoClick = () => {
        const newCount = logoClickCount + 1;
        if (newCount >= 5) {
            setShowMasterKey(!showMasterKey);
            setLogoClickCount(0);
            setPasscode(['', '', '', '', '', '']);
            setMasterKey('');
        } else {
            setLogoClickCount(newCount);
        }
    };

    const handleInputChange = (index: number, value: string) => {
        // Only allow numbers
        if (value && !/^\d$/.test(value)) return;

        const newPasscode = [...passcode];
        newPasscode[index] = value;
        setPasscode(newPasscode);
        setError('');

        // Auto-advance to next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-submit when all 6 digits are entered
        if (index === 5 && value) {
            const fullCode = newPasscode.join('');
            if (fullCode.length === 6) {
                submitPasscode(fullCode);
            }
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === 'Backspace' && !passcode[index] && index > 0) {
            // Move to previous input on backspace if current is empty
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 6);
        if (/^\d{6}$/.test(pastedData)) {
            const newPasscode = pastedData.split('');
            setPasscode(newPasscode);
            inputRefs.current[5]?.focus();
            submitPasscode(pastedData);
        }
    };

    const submitPasscode = async (code: string) => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch(`${API_ENDPOINTS.auth}/login-pin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    passcode: code,
                    terminal_role: terminalRole
                })
            });

            const data = await response.json();

            if (data.success) {
                localStorage.setItem('auth_token', data.token);
                localStorage.setItem('waiter', JSON.stringify(data.waiter));
                onLogin(data.waiter);
            } else {
                setError(data.error || 'Invalid passcode');
                setPasscode(['', '', '', '', '', '']);
                inputRefs.current[0]?.focus();
                setLoading(false);
            }
        } catch (error) {
            console.error('Login error:', error);
            setError('Connection failed. Please try again.');
            setPasscode(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
            setLoading(false);
        }
    };

    return (
        <div className="relative w-full h-screen overflow-hidden">
            {/* Full-screen Video Background */}
            <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute top-0 left-0 w-full h-full object-cover"
            >
                <source src="/restaurant-seductive.mp4" type="video/mp4" />
            </video>

            {/* Dark Overlay */}
            <div className="absolute top-0 left-0 w-full h-full bg-black bg-opacity-60" />

            {/* Login Content */}
            <div className="relative z-10 flex items-center justify-center h-full px-4 sm:px-6 lg:px-8">
                <div className="text-center w-full">
                    {/* Restaurant Name */}
                    <div className="mb-8 sm:mb-12 lg:mb-16 animate-fade-in">
                        <h1
                            onClick={handleLogoClick}
                            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold text-white mb-3 md:mb-4 tracking-wider drop-shadow-2xl cursor-default select-none active:scale-95 transition-transform"
                        >
                            TRIPLE NINE
                        </h1>
                        <div className="flex items-center justify-center gap-3 md:gap-4 mb-4 lg:mb-6">
                            <div className="h-px w-12 sm:w-16 lg:w-20 bg-gradient-to-r from-transparent via-white to-transparent" />
                            <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-light text-white tracking-[0.3em]">
                                VIBES LOUNGE
                            </h2>
                            <div className="h-px w-12 sm:w-16 lg:w-20 bg-gradient-to-r from-transparent via-white to-transparent" />
                        </div>
                    </div>

                    {/* Passcode Input Section */}
                    <div className="bg-black bg-opacity-40 backdrop-blur-md rounded-2xl sm:rounded-3xl p-6 sm:p-8 lg:p-12 shadow-2xl border border-white border-opacity-20">
                        <p className="text-white text-base sm:text-lg lg:text-xl font-light mb-6 lg:mb-8 tracking-wide">
                            {showMasterKey ? 'Enter Master Key Protocol' : 'Enter Your Passcode'}
                        </p>

                        {/* 6-Box Passcode Input OR Master Key Input */}
                        {!showMasterKey ? (
                            <div className="flex justify-center gap-2 sm:gap-3 lg:gap-4 mb-6 lg:mb-8">
                                {passcode.map((digit, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => (inputRefs.current[index] = el)}
                                        type="password"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleInputChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        onPaste={handlePaste}
                                        disabled={loading}
                                        className="w-12 h-14 sm:w-14 sm:h-16 md:w-16 md:h-20 lg:w-20 lg:h-24 text-center text-2xl sm:text-3xl lg:text-4xl font-bold bg-white bg-opacity-20 backdrop-blur-sm border-2 border-white border-opacity-40 rounded-xl lg:rounded-2xl text-white focus:outline-none focus:ring-4 focus:ring-white focus:ring-opacity-50 focus:border-white transition-all duration-200 disabled:opacity-50"
                                        style={{ caretColor: 'white' }}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="flex justify-center mb-6 lg:mb-8">
                                <input
                                    type="password"
                                    value={masterKey}
                                    onChange={(e) => setMasterKey(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') submitPasscode(masterKey);
                                    }}
                                    autoFocus
                                    placeholder="••••••••••••"
                                    className="w-full max-w-md h-16 sm:h-20 text-center text-xl sm:text-2xl font-mono tracking-widest bg-white bg-opacity-20 backdrop-blur-sm border-2 border-purple-500 border-opacity-40 rounded-xl lg:rounded-2xl text-white focus:outline-none focus:ring-4 focus:ring-purple-500 focus:ring-opacity-50 transition-all duration-200"
                                />
                            </div>
                        )}

                        {/* Error Message */}
                        {error && (
                            <div className="mb-4 lg:mb-6 animate-shake">
                                <p className="text-red-400 text-sm sm:text-base lg:text-lg font-medium bg-red-900 bg-opacity-50 py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg lg:rounded-xl">
                                    {error}
                                </p>
                            </div>
                        )}

                        {/* Loading Indicator */}
                        {loading && (
                            <div className="mb-4 lg:mb-6">
                                <div className="inline-block animate-spin rounded-full h-8 w-8 lg:h-10 lg:w-10 border-4 border-white border-t-transparent" />
                                <p className="text-white mt-2 lg:mt-3 text-sm sm:text-base lg:text-lg">Verifying...</p>
                            </div>
                        )}

                        {/* Clear/Submit Buttons */}
                        <div className="flex flex-col gap-4">
                            {showMasterKey && !loading && (
                                <button
                                    onClick={() => submitPasscode(masterKey)}
                                    className="w-full max-w-md mx-auto py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-all active:scale-95 shadow-lg"
                                >
                                    AUTHORIZE GHOST ACCESS
                                </button>
                            )}

                            {!loading && (passcode.some(d => d !== '') || masterKey !== '') && (
                                <button
                                    onClick={() => {
                                        setPasscode(['', '', '', '', '', '']);
                                        setMasterKey('');
                                        setError('');
                                        if (!showMasterKey) inputRefs.current[0]?.focus();
                                    }}
                                    className="text-white text-xs sm:text-sm font-medium hover:text-gray-300 transition-colors underline underline-offset-4"
                                >
                                    Clear All
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-8 sm:mt-10 lg:mt-12 text-white text-opacity-70 text-xs sm:text-sm">
                        <p>© 2026 Triple Nine Vibe Lounge</p>
                    </div>

                    <div className="max-w-xl mx-auto">
                        <MockCredentialsPanel variant="dark" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
