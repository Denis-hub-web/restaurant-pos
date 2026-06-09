import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUserPlus,
    faEdit,
    faTrash,
    faKey,
    faSearch,
    faToggleOn,
    faToggleOff,
    faTimes,
    faCheck
} from '@fortawesome/free-solid-svg-icons';
import { API_ENDPOINTS } from '../../config/api';

interface StaffMember {
    id: number;
    name: string;
    passcode: string;
    photo: string | null;
    role: 'WAITER' | 'CASHIER' | 'ADMIN' | string;
    isActive: boolean;
    createdAt?: string;
}

const CashierStaffManagement: React.FC = () => {
    const [staff, setStaff] = useState<StaffMember[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showPinModal, setShowPinModal] = useState(false);

    const [selected, setSelected] = useState<StaffMember | null>(null);

    const [form, setForm] = useState({
        name: '',
        passcode: '',
        role: 'WAITER',
        isActive: true
    });

    const [newPin, setNewPin] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const fetchStaff = async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters`);
            const data = await response.json();
            if (data.success) {
                setStaff(data.waiters || []);
            } else {
                setError(data.error || 'Failed to load staff');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to load staff');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStaff();
    }, []);

    const filteredStaff = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return staff;
        return staff.filter(s => {
            const name = (s.name || '').toLowerCase();
            const role = (s.role || '').toLowerCase();
            return name.includes(q) || role.includes(q) || String(s.id).includes(q);
        });
    }, [staff, searchQuery]);

    const openAdd = () => {
        setSuccess('');
        setError('');
        setForm({ name: '', passcode: '', role: 'WAITER', isActive: true });
        setShowAddModal(true);
    };

    const openEdit = (m: StaffMember) => {
        setSuccess('');
        setError('');
        setSelected(m);
        setForm({
            name: m.name || '',
            passcode: m.passcode || '',
            role: (m.role as any) || 'WAITER',
            isActive: !!m.isActive
        });
        setShowEditModal(true);
    };

    const openResetPin = (m: StaffMember) => {
        setSuccess('');
        setError('');
        setSelected(m);
        setNewPin('');
        setShowPinModal(true);
    };

    const closeAllModals = () => {
        setShowAddModal(false);
        setShowEditModal(false);
        setShowPinModal(false);
        setSelected(null);
        setNewPin('');
    };

    const validatePasscode = (pin: string) => /^\d{6}$/.test(pin);

    const addStaff = async () => {
        setError('');
        setSuccess('');

        if (!form.name.trim()) {
            setError('Name is required');
            return;
        }
        if (!validatePasscode(form.passcode)) {
            setError('Passcode must be exactly 6 digits');
            return;
        }

        const fd = new FormData();
        fd.append('name', form.name.trim());
        fd.append('passcode', form.passcode);
        fd.append('role', form.role);

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters`, {
                method: 'POST',
                body: fd
            });
            const data = await response.json();
            if (data.success) {
                setSuccess('Staff member added');
                closeAllModals();
                await fetchStaff();
            } else {
                setError(data.error || 'Failed to add staff');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to add staff');
        }
    };

    const updateStaff = async () => {
        if (!selected) return;
        setError('');
        setSuccess('');

        if (form.passcode && !validatePasscode(form.passcode)) {
            setError('Passcode must be exactly 6 digits');
            return;
        }

        const fd = new FormData();
        if (form.name.trim()) fd.append('name', form.name.trim());
        if (form.passcode) fd.append('passcode', form.passcode);
        if (form.role) fd.append('role', form.role);
        fd.append('isActive', String(!!form.isActive));

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${selected.id}`, {
                method: 'PUT',
                body: fd
            });
            const data = await response.json();
            if (data.success) {
                setSuccess('Staff updated');
                closeAllModals();
                await fetchStaff();
            } else {
                setError(data.error || 'Failed to update staff');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to update staff');
        }
    };

    const toggleActive = async (m: StaffMember) => {
        setError('');
        setSuccess('');

        const fd = new FormData();
        fd.append('isActive', String(!m.isActive));

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${m.id}`, {
                method: 'PUT',
                body: fd
            });
            const data = await response.json();
            if (data.success) {
                await fetchStaff();
            } else {
                setError(data.error || 'Failed to update status');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to update status');
        }
    };

    const resetPin = async () => {
        if (!selected) return;
        setError('');
        setSuccess('');

        if (!validatePasscode(newPin)) {
            setError('New PIN must be exactly 6 digits');
            return;
        }

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${selected.id}/reset-pin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ newPasscode: newPin })
            });
            const data = await response.json();
            if (data.success) {
                setSuccess('PIN reset successfully');
                closeAllModals();
                await fetchStaff();
            } else {
                setError(data.error || 'Failed to reset PIN');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to reset PIN');
        }
    };

    const deleteStaff = async (m: StaffMember) => {
        setError('');
        setSuccess('');

        if (!window.confirm(`Deactivate ${m.name}?`)) return;

        try {
            const response = await fetch(`${API_ENDPOINTS.admin}/waiters/${m.id}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            if (data.success) {
                setSuccess('Staff deactivated');
                await fetchStaff();
            } else {
                setError(data.error || 'Failed to deactivate');
            }
        } catch (e: any) {
            setError(e?.message || 'Failed to deactivate');
        }
    };

    return (
        <div className="space-y-6 pb-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Staff Management</h2>
                    <p className="text-gray-600 mt-1">Add, edit, activate/deactivate, and reset staff PINs</p>
                </div>

                <button
                    onClick={openAdd}
                    className="px-4 py-3 bg-teal-600 text-white rounded-xl font-bold shadow-lg hover:bg-teal-700 transition-all flex items-center justify-center"
                >
                    <FontAwesomeIcon icon={faUserPlus} className="mr-2" />
                    Add Staff
                </button>
            </div>

            {(error || success) && (
                <div className={`rounded-2xl p-4 border ${error ? 'bg-red-50 border-red-200 text-red-800' : 'bg-green-50 border-green-200 text-green-800'}`}>
                    <div className="flex items-start justify-between">
                        <div className="font-semibold">{error || success}</div>
                        <button
                            onClick={() => {
                                setError('');
                                setSuccess('');
                            }}
                            className="ml-4 text-gray-500 hover:text-gray-700"
                        >
                            <FontAwesomeIcon icon={faTimes} />
                        </button>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4">
                <div className="relative">
                    <FontAwesomeIcon icon={faSearch} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name, role, or ID"
                        className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none"
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="block md:hidden p-4 space-y-3">
                    {loading ? (
                        <div className="px-6 py-12 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div></div>
                    ) : filteredStaff.length === 0 ? (
                        <div className="px-2 py-6 text-center text-gray-500">No staff found</div>
                    ) : (
                        filteredStaff.map((m) => (
                            <div key={m.id} className="border border-gray-200 rounded-2xl p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-base font-bold text-gray-900">{m.name}</div>
                                        <div className="text-sm text-gray-600">{m.role} • ID {m.id}</div>
                                    </div>
                                    <button
                                        onClick={() => toggleActive(m)}
                                        className={`px-3 py-1 rounded-xl text-xs font-bold ${m.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}
                                    >
                                        <FontAwesomeIcon icon={m.isActive ? faToggleOn : faToggleOff} className="mr-1" />
                                        {m.isActive ? 'Active' : 'Inactive'}
                                    </button>
                                </div>

                                <div className="mt-3 grid grid-cols-3 gap-2">
                                    <button onClick={() => openEdit(m)} className="px-3 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm">
                                        <FontAwesomeIcon icon={faEdit} className="mr-2" />Edit
                                    </button>
                                    <button onClick={() => openResetPin(m)} className="px-3 py-2 bg-purple-600 text-white rounded-xl font-bold text-sm">
                                        <FontAwesomeIcon icon={faKey} className="mr-2" />PIN
                                    </button>
                                    <button onClick={() => deleteStaff(m)} className="px-3 py-2 bg-red-600 text-white rounded-xl font-bold text-sm">
                                        <FontAwesomeIcon icon={faTrash} className="mr-2" />Delete
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-100 border-b-2 border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Name</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Role</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">PIN</th>
                                <th className="px-6 py-4 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr><td colSpan={5} className="px-6 py-12 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div></td></tr>
                            ) : filteredStaff.length === 0 ? (
                                <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">No staff found</td></tr>
                            ) : (
                                filteredStaff.map((m) => (
                                    <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 font-bold text-gray-900 whitespace-nowrap">{m.name}</td>
                                        <td className="px-6 py-4 text-gray-700 whitespace-nowrap">{m.role}</td>
                                        <td className="px-6 py-4 font-mono text-gray-700 whitespace-nowrap">{m.passcode}</td>
                                        <td className="px-6 py-4 text-center">
                                            <button
                                                onClick={() => toggleActive(m)}
                                                className={`px-3 py-1 rounded-xl text-xs font-bold ${m.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}
                                            >
                                                <FontAwesomeIcon icon={m.isActive ? faToggleOn : faToggleOff} className="mr-1" />
                                                {m.isActive ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 text-right whitespace-nowrap">
                                            <button onClick={() => openEdit(m)} className="px-3 py-2 bg-blue-600 text-white rounded-xl font-bold mr-2">
                                                <FontAwesomeIcon icon={faEdit} className="mr-2" />Edit
                                            </button>
                                            <button onClick={() => openResetPin(m)} className="px-3 py-2 bg-purple-600 text-white rounded-xl font-bold mr-2">
                                                <FontAwesomeIcon icon={faKey} className="mr-2" />Reset PIN
                                            </button>
                                            <button onClick={() => deleteStaff(m)} className="px-3 py-2 bg-red-600 text-white rounded-xl font-bold">
                                                <FontAwesomeIcon icon={faTrash} className="mr-2" />Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {(showAddModal || showEditModal || showPinModal) && (
                <div className="fixed inset-0 z-50">
                    <button
                        type="button"
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={closeAllModals}
                        aria-label="Close modal"
                    />
                    <div className="absolute inset-x-0 bottom-0 sm:inset-0 sm:flex sm:items-center sm:justify-center p-0 sm:p-4">
                    <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="p-6 border-b-2 border-gray-100 flex items-center justify-between bg-teal-600 text-white">
                            <div className="text-xl font-bold">
                                {showAddModal ? 'Add Staff' : showEditModal ? 'Edit Staff' : 'Reset PIN'}
                            </div>
                            <button onClick={closeAllModals} className="w-10 h-10 rounded-full bg-white bg-opacity-20 flex items-center justify-center hover:bg-opacity-30 transition-all">
                                <FontAwesomeIcon icon={faTimes} className="text-xl" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            {showPinModal ? (
                                <>
                                    <div className="text-sm text-gray-700">Reset PIN for <span className="font-bold">{selected?.name}</span></div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">New 6-digit PIN</label>
                                        <input
                                            value={newPin}
                                            onChange={(e) => setNewPin(e.target.value)}
                                            inputMode="numeric"
                                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                            placeholder="123456"
                                        />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Name</label>
                                        <input
                                            value={form.name}
                                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                            placeholder="Staff name"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">Role</label>
                                            <select
                                                value={form.role}
                                                onChange={(e) => setForm({ ...form, role: e.target.value })}
                                                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                            >
                                                <option value="WAITER">WAITER</option>
                                                <option value="CASHIER">CASHIER</option>
                                                <option value="ADMIN">ADMIN</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                                            <select
                                                value={form.isActive ? '1' : '0'}
                                                onChange={(e) => setForm({ ...form, isActive: e.target.value === '1' })}
                                                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                            >
                                                <option value="1">Active</option>
                                                <option value="0">Inactive</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">6-digit PIN</label>
                                        <input
                                            value={form.passcode}
                                            onChange={(e) => setForm({ ...form, passcode: e.target.value })}
                                            inputMode="numeric"
                                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl outline-none focus:border-teal-500"
                                            placeholder="123456"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="p-6 border-t-2 border-gray-100 bg-gray-50 flex justify-end gap-3">
                            <button onClick={closeAllModals} className="px-6 py-3 bg-gray-200 text-gray-800 rounded-xl font-bold hover:bg-gray-300 transition-all">
                                Cancel
                            </button>
                            <button
                                onClick={showPinModal ? resetPin : showAddModal ? addStaff : updateStaff}
                                className="px-6 py-3 bg-teal-600 text-white rounded-xl font-bold shadow-lg hover:bg-teal-700 transition-all"
                            >
                                <FontAwesomeIcon icon={faCheck} className="mr-2" />
                                Save
                            </button>
                        </div>
                    </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CashierStaffManagement;
