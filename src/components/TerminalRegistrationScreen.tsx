import React, { useState } from 'react';
import { registerTerminal } from '../utils/terminalRegistration';

interface TerminalRegistrationProps {
    onComplete: () => void;
}

const TerminalRegistrationScreen: React.FC<TerminalRegistrationProps> = ({ onComplete }) => {
    const [selectedType, setSelectedType] = useState<'KITCHEN' | 'REGULAR' | 'VIP' | null>(null);
    const [deviceName, setDeviceName] = useState('');

    const handleRegister = () => {
        if (!selectedType) {
            alert('Please select a terminal type');
            return;
        }

        registerTerminal(selectedType, deviceName || undefined);
        alert(`Terminal registered as ${selectedType}. This device will always load the ${selectedType} terminal.`);
        onComplete();
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center p-8">
            <div className="bg-white rounded-2xl shadow-2xl p-12 max-w-2xl w-full">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-black text-gray-800 mb-2">Terminal Registration</h1>
                    <p className="text-gray-600">Register this device as a specific terminal type</p>
                </div>

                <div className="space-y-4 mb-8">
                    <label className="block">
                        <span className="text-sm font-semibold text-gray-700 mb-2 block">Device Name (Optional)</span>
                        <input
                            type="text"
                            value={deviceName}
                            onChange={(e) => setDeviceName(e.target.value)}
                            placeholder="e.g., Kitchen Monitor 1, Regular Bar Station"
                            className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-purple-500 focus:outline-none"
                        />
                    </label>

                    <div className="space-y-3">
                        <label className="block text-sm font-semibold text-gray-700 mb-3">Select Terminal Type:</label>

                        <button
                            onClick={() => setSelectedType('KITCHEN')}
                            className={`w-full p-6 rounded-xl border-4 transition-all text-left ${selectedType === 'KITCHEN'
                                    ? 'border-green-500 bg-green-50 shadow-lg'
                                    : 'border-gray-200 hover:border-green-300'
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-800">🍳 Kitchen Terminal</h3>
                                    <p className="text-sm text-gray-600 mt-1">For food preparation and order management</p>
                                </div>
                                {selectedType === 'KITCHEN' && <span className="text-4xl">✓</span>}
                            </div>
                        </button>

                        <button
                            onClick={() => setSelectedType('REGULAR')}
                            className={`w-full p-6 rounded-xl border-4 transition-all text-left ${selectedType === 'REGULAR'
                                    ? 'border-blue-500 bg-blue-50 shadow-lg'
                                    : 'border-gray-200 hover:border-blue-300'
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-800">🍺 Regular Bar</h3>
                                    <p className="text-sm text-gray-600 mt-1">For regular bar POS with separate inventory</p>
                                </div>
                                {selectedType === 'REGULAR' && <span className="text-4xl">✓</span>}
                            </div>
                        </button>

                        <button
                            onClick={() => setSelectedType('VIP')}
                            className={`w-full p-6 rounded-xl border-4 transition-all text-left ${selectedType === 'VIP'
                                    ? 'border-purple-500 bg-purple-50 shadow-lg'
                                    : 'border-gray-200 hover:border-purple-300'
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-800">👑 VIP Lounge</h3>
                                    <p className="text-sm text-gray-600 mt-1">For VIP bar POS with premium pricing</p>
                                </div>
                                {selectedType === 'VIP' && <span className="text-4xl">✓</span>}
                            </div>
                        </button>
                    </div>
                </div>

                <button
                    onClick={handleRegister}
                    disabled={!selectedType}
                    className={`w-full py-4 rounded-xl font-bold text-xl transition-all ${selectedType
                            ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:shadow-xl'
                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        }`}
                >
                    Register Terminal
                </button>

                <p className="text-xs text-gray-500 text-center mt-6">
                    ⚠️ Once registered, this device will always load the selected terminal.<br />
                    Contact admin to change registration.
                </p>
            </div>
        </div>
    );
};

export default TerminalRegistrationScreen;
