import React, { useState, useEffect, useRef } from 'react';
import { Waiter } from '../services/dataService';
import { API_ENDPOINTS } from '../config/api';

interface LockScreenProps {
    currentUser: Waiter;
    onUnlock: () => void;
    onSwitchAccount: () => void;
}

const LockScreen: React.FC<LockScreenProps> = ({ currentUser, onUnlock, onSwitchAccount }) => {
    const [passcode, setPasscode] = useState(['', '', '', '', '', '']);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        // Auto-focus first input
        inputRefs.current[0]?.focus();
    }, []);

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
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            inputRefs.current[index + 1]?.focus();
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
                    terminal_role: currentUser.role // Use current user's role
                })
            });

            const data = await response.json();

            if (data.success) {
                // If the user who unlocked is different from the current user, or if we just want to verify the current user
                // Let's assume anyone with a valid PIN can unlock for now, but we could restrict it to the current user or admins.
                onUnlock();
            } else {
                setError(data.error || 'Invalid passcode');
                setPasscode(['', '', '', '', '', '']);
                inputRefs.current[0]?.focus();
                setLoading(false);
            }
        } catch (error) {
            console.error('Unlock error:', error);
            setError('Connection failed. Please try again.');
            setPasscode(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black bg-opacity-80 backdrop-blur-xl">
            <div className="text-center w-full max-w-md px-4">
                <div className="mb-12 animate-fade-in">
                    <h1 className="text-4xl font-bold text-white mb-2 tracking-wider">SYSTEM LOCKED</h1>
                    <div className="flex items-center justify-center gap-3">
                        <div className="h-px w-8 bg-white opacity-40" />
                        <p className="text-white opacity-80 uppercase tracking-widest text-sm">
                            {currentUser.name} ({currentUser.role})
                        </p>
                        <div className="h-px w-8 bg-white opacity-40" />
                    </div>
                </div>

                <div className="bg-white bg-opacity-5 rounded-3xl p-8 border border-white border-opacity-10 shadow-2xl">
                    <p className="text-white text-lg font-light mb-8">Enter Passcode to Unlock</p>

                    <div className="flex justify-center gap-3 mb-8">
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
                                disabled={loading}
                                className="w-12 h-16 text-center text-3xl font-bold bg-white bg-opacity-10 border-2 border-white border-opacity-20 rounded-xl text-white focus:outline-none focus:ring-4 focus:ring-purple-500 focus:border-white transition-all disabled:opacity-50"
                            />
                        ))}
                    </div>

                    {error && (
                        <div className="mb-6 animate-shake">
                            <p className="text-red-400 text-sm py-2 px-4 bg-red-900 bg-opacity-30 rounded-lg">
                                {error}
                            </p>
                        </div>
                    )}

                    {loading && (
                        <div className="mb-6">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-white border-t-transparent" />
                        </div>
                    )}

                    <div className="flex flex-col gap-4">
                        <button
                            onClick={onSwitchAccount}
                            className="text-white text-sm font-medium opacity-60 hover:opacity-100 transition-opacity underline underline-offset-4"
                        >
                            Switch Account / Logout
                        </button>
                    </div>
                </div>

                <div className="mt-12 text-white text-opacity-30 text-xs">
                    <p>© 2026 Triple Nine Vibe Lounge</p>
                </div>
            </div>
        </div>
    );
};

export default LockScreen;
