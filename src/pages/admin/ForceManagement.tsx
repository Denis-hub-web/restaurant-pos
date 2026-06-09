// Force Management - Premium Redesign
// Triple Nine Vibe Lounge POS System

import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUserPlus, faEdit, faTrash, faKey, faCheck,
    faTimes, faUpload, faSearch, faUserCircle,
    faIdBadge, faShieldAlt, faToggleOn, faToggleOff
} from '@fortawesome/free-solid-svg-icons';
import { API_BASE_URL, API_ENDPOINTS } from '../../config/api';

interface Waiter {
    id: number;
    name: string;
    passcode: string;
    photo: string | null;
    role: string;
    isActive: boolean;
    createdAt: string;
}

const ForceManagement: React.FC = () => {
    const [waiters, setWaiters] = useState<Waiter[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showPinModal, setShowPinModal] = useState(false);
    const [selectedWaiter, setSelectedWaiter] = useState<Waiter | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [formData, setFormData] = useState({
        name: '',
        passcode: '',
        role: 'WAITER',
        photo: null as File | null,
        isActive: true
    });
    const [newPin, setNewPin] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        fetchWaiters();
    }, []);

    const fetchWaiters = async () => {
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters`);
            const data = await response.json();
            if (data.success) {
                setWaiters(data.waiters);
            }
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch waiters:', error);
            setError('Failed to load staff records');
            setLoading(false);
        }
    };

    const handleAddStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const formDataToSend = new FormData();
        formDataToSend.append('name', formData.name);
        formDataToSend.append('passcode', formData.passcode);
        formDataToSend.append('role', formData.role);
        if (formData.photo) {
            formDataToSend.append('photo', formData.photo);
        }

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters`, {
                method: 'POST',
                body: formDataToSend
            });

            const data = await response.json();
            if (data.success) {
                setSuccess('Staff member added successfully!');
                setShowAddModal(false);
                setFormData({ name: '', passcode: '', role: 'WAITER', photo: null, isActive: true });
                fetchWaiters();
            } else {
                setError(data.error || 'Failed to add staff');
            }
        } catch (error) {
            setError('Failed to add staff');
        }
    };

    const handleEditStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedWaiter) return;

        setError('');
        setSuccess('');

        const formDataToSend = new FormData();
        if (formData.name) formDataToSend.append('name', formData.name);
        if (formData.role) formDataToSend.append('role', formData.role);
        if (formData.photo) formDataToSend.append('photo', formData.photo);
        formDataToSend.append('isActive', String(formData.isActive));

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${selectedWaiter.id}`, {
                method: 'PUT',
                body: formDataToSend
            });

            const data = await response.json();
            if (data.success) {
                setSuccess('Staff profile updated!');
                setShowEditModal(false);
                setFormData({ name: '', passcode: '', role: 'WAITER', photo: null, isActive: true });
                setSelectedWaiter(null);
                fetchWaiters();
            } else {
                setError(data.error || 'Failed to update user');
            }
        } catch (error) {
            setError('Failed to update user');
        }
    };

    const handleDeleteStaff = async (id: number) => {
        if (!window.confirm('Are you sure you want to deactivate this staff member?')) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${id}`, {
                method: 'DELETE'
            });

            const data = await response.json();
            if (data.success) {
                setSuccess('Staff record deactivated');
                fetchWaiters();
            } else {
                setError(data.error || 'Failed to delete record');
            }
        } catch (error) {
            setError('Failed to delete record');
        }
    };

    const handleResetPin = async () => {
        if (!selectedWaiter) return;

        setError('');
        setSuccess('');

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${selectedWaiter.id}/reset-pin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ newPasscode: newPin })
            });

            const data = await response.json();
            if (data.success) {
                setSuccess('PIN reset successfully!');
                setShowPinModal(false);
                setNewPin('');
                setSelectedWaiter(null);
                fetchWaiters();
            } else {
                setError(data.error || 'Failed to reset PIN');
            }
        } catch (error) {
            setError('Failed to reset PIN');
        }
    };

    const openEditModal = (waiter: Waiter) => {
        setSelectedWaiter(waiter);
        setFormData({
            name: waiter.name,
            passcode: '',
            role: waiter.role,
            photo: null,
            isActive: waiter.isActive
        });
        setShowEditModal(true);
    };

    const openPinModal = (waiter: Waiter) => {
        setSelectedWaiter(waiter);
        setNewPin('');
        setShowPinModal(true);
    };

    const getRoleGradient = (role: string) => {
        switch (role) {
            case 'ADMIN': return 'from-slate-700 to-slate-900';
            case 'CASHIER': return 'from-emerald-500 to-teal-700';
            case 'WAITER': return 'from-blue-500 to-indigo-700';
            default: return 'from-gray-500 to-gray-700';
        }
    };

    const filteredWaiters = waiters.filter(w =>
        w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        w.role.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-96">
                <div className="relative w-20 h-20">
                    <div className="absolute top-0 left-0 w-full h-full border-4 border-purple-200 rounded-full"></div>
                    <div className="absolute top-0 left-0 w-full h-full border-4 border-purple-600 rounded-full border-t-transparent animate-spin"></div>
                </div>
                <p className="mt-4 text-gray-500 font-medium animate-pulse">Loading personnel records...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50/50 p-8">
            {/* Header Section */}
            <div className="max-w-7xl mx-auto mb-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                            Staff <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-indigo-600">Force</span>
                        </h1>
                        <p className="text-gray-500 mt-2 text-lg">Manage access control and personnel for Triple Nine</p>
                    </div>

                    <button
                        onClick={() => setShowAddModal(true)}
                        className="group relative flex items-center justify-center px-8 py-4 bg-gray-900 text-white rounded-2xl font-bold shadow-2xl hover:bg-gray-800 transition-all transform hover:-translate-y-1 active:scale-95"
                    >
                        <FontAwesomeIcon icon={faUserPlus} className="mr-3 text-purple-400 group-hover:rotate-12 transition-transform" />
                        Add New Personnel
                    </button>
                </div>

                {/* Glassmorphism Search Bar */}
                <div className="mt-10 relative group">
                    <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                        <FontAwesomeIcon icon={faSearch} className="text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                    </div>
                    <input
                        type="text"
                        placeholder="Search by name, role, or station..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-14 pr-6 py-5 bg-white border-0 ring-1 ring-gray-200 rounded-3xl shadow-xl focus:ring-2 focus:ring-purple-600 outline-none text-gray-700 text-lg transition-all"
                    />
                </div>
            </div>

            {/* Alert Messages */}
            {success && (
                <div className="max-w-7xl mx-auto mb-6 animate-slide-in">
                    <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-xl flex items-center justify-between shadow-sm">
                        <div className="flex items-center">
                            <div className="bg-emerald-500 text-white rounded-full p-2 mr-4">
                                <FontAwesomeIcon icon={faCheck} />
                            </div>
                            <p className="text-emerald-800 font-semibold">{success}</p>
                        </div>
                        <button onClick={() => setSuccess('')} className="text-emerald-400 hover:text-emerald-600">
                            <FontAwesomeIcon icon={faTimes} />
                        </button>
                    </div>
                </div>
            )}

            {error && (
                <div className="max-w-7xl mx-auto mb-6 animate-headshake">
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl flex items-center justify-between shadow-sm">
                        <div className="flex items-center">
                            <div className="bg-red-500 text-white rounded-full p-2 mr-4">
                                <FontAwesomeIcon icon={faTimes} />
                            </div>
                            <p className="text-red-800 font-semibold">{error}</p>
                        </div>
                        <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">
                            <FontAwesomeIcon icon={faTimes} />
                        </button>
                    </div>
                </div>
            )}

            {/* Personnel Grid */}
            <div className="max-w-7xl mx-auto">
                {filteredWaiters.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-3xl shadow-inner border-2 border-dashed border-gray-200">
                        <FontAwesomeIcon icon={faSearch} className="text-6xl text-gray-200 mb-4" />
                        <h3 className="text-xl font-bold text-gray-400">No personnel found</h3>
                        <p className="text-gray-400 mt-2">Try adjusting your search or add a new member</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {filteredWaiters.map((waiter) => (
                            <div
                                key={waiter.id}
                                className="group bg-white rounded-[2.5rem] p-8 shadow-xl hover:shadow-2xl transition-all border border-gray-100 relative overflow-hidden flex flex-col items-center text-center hover:-translate-y-2"
                            >
                                {/* Role Background Glow */}
                                <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${getRoleGradient(waiter.role)} opacity-5 blur-3xl -mr-10 -mt-10 group-hover:opacity-10 transition-opacity`}></div>

                                {/* Status Pulse */}
                                <div className="absolute top-6 right-8 flex items-center gap-2">
                                    <span className={`flex h-3 w-3 relative`}>
                                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${waiter.isActive ? 'bg-emerald-400' : 'bg-red-400'} opacity-75`}></span>
                                        <span className={`relative inline-flex rounded-full h-3 w-3 ${waiter.isActive ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                                    </span>
                                    <span className={`text-xs font-bold uppercase tracking-widest ${waiter.isActive ? 'text-emerald-600' : 'text-red-600'}`}>
                                        {waiter.isActive ? 'Online' : 'Locked'}
                                    </span>
                                </div>

                                {/* Avatar Section */}
                                <div className="relative mb-6">
                                    <div className={`p-1 rounded-full bg-gradient-to-tr ${getRoleGradient(waiter.role)}`}>
                                        {waiter.photo ? (
                                            <img
                                                src={`${API_BASE_URL}${waiter.photo}`}
                                                alt={waiter.name}
                                                className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
                                            />
                                        ) : (
                                            <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 font-bold border-4 border-white shadow-lg">
                                                <FontAwesomeIcon icon={faUserCircle} className="text-6xl" />
                                            </div>
                                        )}
                                    </div>
                                    <div className={`absolute -bottom-2 -right-2 w-10 h-10 rounded-2xl bg-gradient-to-br ${getRoleGradient(waiter.role)} text-white flex items-center justify-center shadow-lg border-2 border-white`}>
                                        <FontAwesomeIcon icon={waiter.role === 'ADMIN' ? faShieldAlt : (waiter.role === 'CASHIER' ? faIdBadge : faUserPlus)} />
                                    </div>
                                </div>

                                {/* Info Section */}
                                <h3 className="text-2xl font-black text-gray-900 mb-1">{waiter.name}</h3>
                                <div className="flex items-center gap-2 mb-4">
                                    <span className={`px-4 py-1.5 rounded-xl bg-gradient-to-r ${getRoleGradient(waiter.role)} text-white text-[10px] font-black uppercase tracking-widest shadow-lg`}>
                                        {waiter.role}
                                    </span>
                                </div>

                                <div className="flex items-center justify-center gap-4 py-3 px-6 bg-gray-50 rounded-2xl mb-8 w-full border border-gray-100">
                                    <div className="text-center border-r border-gray-200 pr-4">
                                        <p className="text-[10px] text-gray-400 uppercase font-black">Passcode</p>
                                        <p className="font-mono text-purple-700 font-bold tracking-widest">●●●●●●</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-[10px] text-gray-400 uppercase font-black">Joined</p>
                                        <p className="text-xs font-bold text-gray-700">{new Date(waiter.createdAt).toLocaleDateString()}</p>
                                    </div>
                                </div>

                                {/* Quick Actions */}
                                <div className="flex items-center gap-3 w-full mt-auto">
                                    <button
                                        onClick={() => openEditModal(waiter)}
                                        className="flex-1 py-3.5 bg-indigo-50 text-indigo-600 rounded-2xl font-bold hover:bg-indigo-600 hover:text-white transition-all active:scale-95"
                                        title="Modify Access"
                                    >
                                        <FontAwesomeIcon icon={faEdit} className="mr-2" />
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => openPinModal(waiter)}
                                        className="flex-1 py-3.5 bg-amber-50 text-amber-600 rounded-2xl font-bold hover:bg-amber-500 hover:text-white transition-all active:scale-95"
                                        title="Reset Security PIN"
                                    >
                                        <FontAwesomeIcon icon={faKey} className="mr-2" />
                                        PIN
                                    </button>
                                    <button
                                        onClick={() => handleDeleteStaff(waiter.id)}
                                        className="w-14 py-3.5 bg-red-50 text-red-500 rounded-2xl font-bold hover:bg-red-500 hover:text-white transition-all active:scale-95"
                                        title="Deactivate Access"
                                    >
                                        <FontAwesomeIcon icon={faTrash} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add/Edit Modal (Premium Redesign) */}
            {(showAddModal || showEditModal) && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="bg-white rounded-[3rem] shadow-2xl p-10 max-w-xl w-full mx-auto relative overflow-hidden animate-zoom-in">
                        {/* Modal Header */}
                        <div className="relative z-10 flex flex-col items-center text-center mb-8">
                            <div className={`w-20 h-20 rounded-3xl bg-gradient-to-br ${showAddModal ? 'from-purple-600 to-indigo-600' : 'from-blue-600 to-indigo-600'} text-white flex items-center justify-center text-3xl shadow-2xl mb-4 transform rotate-3`}>
                                <FontAwesomeIcon icon={showAddModal ? faUserPlus : faEdit} />
                            </div>
                            <h2 className="text-3xl font-black text-gray-900">
                                {showAddModal ? 'Onboard New Staff' : 'Modify Access Profile'}
                            </h2>
                            <p className="text-gray-500 mt-2 font-medium">Please fill in the personal and security details</p>

                            <button
                                onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
                                className="absolute -top-4 -right-4 w-12 h-12 bg-gray-100 text-gray-400 rounded-2xl hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                            >
                                <FontAwesomeIcon icon={faTimes} />
                            </button>
                        </div>

                        <form onSubmit={showAddModal ? handleAddStaff : handleEditStaff} className="relative z-10 space-y-6">
                            {/* Input Fields */}
                            <div className="grid grid-cols-1 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-black text-gray-400 uppercase tracking-widest ml-1">Full Name</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                            <FontAwesomeIcon icon={faUserCircle} className="text-gray-300 group-focus-within:text-purple-500 transition-colors" />
                                        </div>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full pl-14 pr-6 py-4 bg-gray-50 border-0 ring-1 ring-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-600 outline-none transition-all font-bold"
                                            placeholder="John Doe"
                                            required
                                        />
                                    </div>
                                </div>

                                {showAddModal && (
                                    <div className="space-y-2">
                                        <label className="text-sm font-black text-gray-400 uppercase tracking-widest ml-1">6-Digit Security PIN</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-gray-300 font-mono">
                                                <FontAwesomeIcon icon={faKey} className="group-focus-within:text-purple-500 transition-colors" />
                                            </div>
                                            <input
                                                type="text"
                                                value={formData.passcode}
                                                onChange={(e) => setFormData({ ...formData, passcode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                                                className="w-full pl-14 pr-6 py-4 bg-gray-50 border-0 ring-1 ring-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-600 outline-none transition-all font-mono text-xl font-black tracking-[0.5em] placeholder:tracking-normal placeholder:font-sans placeholder:text-base"
                                                placeholder="●●●●●●"
                                                maxLength={6}
                                                required
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-sm font-black text-gray-400 uppercase tracking-widest ml-1">Assigned Role</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                            <FontAwesomeIcon icon={faShieldAlt} className="text-gray-300 group-focus-within:text-purple-500 transition-colors" />
                                        </div>
                                        <select
                                            value={formData.role}
                                            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                            className="w-full pl-14 pr-6 py-4 bg-gray-50 border-0 ring-1 ring-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-600 outline-none transition-all font-bold appearance-none cursor-pointer"
                                        >
                                            <option value="WAITER">Waiter (Lounge/Counter)</option>
                                            <option value="CASHIER">Cashier (POS/Dashboard)</option>
                                            <option value="ADMIN">System Administrator</option>
                                        </select>
                                    </div>
                                </div>

                                {showEditModal && (
                                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${formData.isActive ? 'bg-emerald-500' : 'bg-red-500'}`}>
                                                <FontAwesomeIcon icon={formData.isActive ? faToggleOn : faToggleOff} />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-gray-900 uppercase">Access Status</p>
                                                <p className="text-xs text-gray-500 font-bold">{formData.isActive ? 'Active & Permitted' : 'Locked & Denied'}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                                            className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none ring-2 ring-offset-2 ring-transparent ${formData.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`}
                                        >
                                            <span className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${formData.isActive ? 'translate-x-7' : 'translate-x-1'}`} />
                                        </button>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-sm font-black text-gray-400 uppercase tracking-widest ml-1">Profile Photo</label>
                                    <div className="relative group border-2 border-dashed border-gray-200 rounded-3xl p-6 hover:border-purple-600 hover:bg-purple-50 transition-all cursor-pointer">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => setFormData({ ...formData, photo: e.target.files?.[0] || null })}
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        />
                                        <div className="flex flex-col items-center text-center">
                                            {formData.photo ? (
                                                <>
                                                    <FontAwesomeIcon icon={faCheck} className="text-3xl text-emerald-500 mb-2" />
                                                    <p className="text-sm font-bold text-gray-700">{formData.photo.name}</p>
                                                </>
                                            ) : (
                                                <>
                                                    <FontAwesomeIcon icon={faUpload} className="text-3xl text-gray-300 group-hover:text-purple-500 mb-2 transition-colors" />
                                                    <p className="text-sm font-bold text-gray-500">Click to upload or drag photo</p>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4 pt-6">
                                <button
                                    type="submit"
                                    className="flex-[2] bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-8 py-5 rounded-3xl font-black shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all"
                                >
                                    {showAddModal ? 'Finalize Onboarding' : 'Save Profile Changes'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
                                    className="flex-1 bg-gray-100 text-gray-600 px-8 py-5 rounded-3xl font-black hover:bg-gray-200 transition-all"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* PIN Reset Modal (Premium) */}
            {showPinModal && selectedWaiter && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-[3rem] shadow-2xl p-10 max-w-md w-full animate-zoom-in text-center">
                        <div className="w-20 h-20 rounded-3xl bg-amber-500 text-white flex items-center justify-center text-3xl mx-auto mb-6 shadow-xl transform rotate-3">
                            <FontAwesomeIcon icon={faKey} />
                        </div>
                        <h2 className="text-3xl font-black text-gray-900 mb-2">Security Override</h2>
                        <p className="text-gray-500 font-bold mb-8 uppercase tracking-widest text-xs">Reset PIN for {selectedWaiter.name}</p>

                        <div className="mb-10 group">
                            <input
                                type="text"
                                value={newPin}
                                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="w-full bg-gray-50 border-0 ring-1 ring-gray-200 rounded-2xl py-6 px-4 text-center text-3xl font-mono font-black tracking-[0.5em] focus:ring-2 focus:ring-amber-500 focus:bg-white outline-none transition-all shadow-inner"
                                placeholder="000000"
                                maxLength={6}
                            />
                        </div>

                        <div className="flex gap-4">
                            <button
                                onClick={handleResetPin}
                                disabled={newPin.length !== 6}
                                className="flex-[2] bg-gray-900 text-white px-8 py-5 rounded-3xl font-black shadow-xl hover:bg-black transition-all disabled:opacity-30 disabled:cursor-not-allowed group"
                            >
                                <FontAwesomeIcon icon={faCheck} className="mr-3 text-amber-500" />
                                Confirm New PIN
                            </button>
                            <button
                                onClick={() => setShowPinModal(false)}
                                className="flex-1 bg-gray-100 text-gray-500 px-8 py-5 rounded-3xl font-black hover:bg-gray-200 transition-all"
                            >
                                Abort
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ForceManagement;
