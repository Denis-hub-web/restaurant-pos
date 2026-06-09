import React, { useState, useEffect } from 'react';
import { API_ENDPOINTS } from '../config/api';

const OwnerControl: React.FC = () => {
    const [isLocked, setIsLocked] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        fetch(`${API_ENDPOINTS.v2}/system/master-lock`)
            .then(r => r.json())
            .then(d => { if (d.success) setIsLocked(d.is_locked); else setError(d.error || 'Load failed'); })
            .catch(() => setError('Cannot reach server'))
            .finally(() => setLoading(false));
    }, []);

    const toggle = async () => {
        setSaving(true);
        setError('');
        try {
            const res = await fetch(`${API_ENDPOINTS.v2}/system/master-lock`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isLocked: !isLocked }),
            });
            const data = await res.json();
            if (data.success) { setIsLocked(data.is_locked); }
            else setError(data.error || 'Save failed');
        } catch (e) { setError('Cannot reach server'); }
        setSaving(false);
    };

    if (loading) return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#111' }}>
            <p style={{ color: '#666', fontFamily: 'sans-serif' }}>Loading...</p>
        </div>
    );

    return (
        <div style={{
            minHeight: '100vh',
            background: '#111',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'sans-serif',
            padding: 24
        }}>
            <p style={{ color: '#555', fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 32 }}>
                Owner Control
            </p>

            <div style={{
                background: '#1a1a1a',
                borderRadius: 32,
                padding: '48px 40px',
                textAlign: 'center',
                width: '100%',
                maxWidth: 360,
                border: isLocked ? '2px solid #dc2626' : '2px solid #16a34a'
            }}>
                <div style={{
                    width: 80, height: 80, borderRadius: '50%',
                    background: isLocked ? '#dc2626' : '#16a34a',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 32, margin: '0 auto 24px',
                }}>
                    {isLocked ? '🔒' : '🔓'}
                </div>

                <h1 style={{ color: '#fff', fontSize: 28, fontWeight: 900, margin: '0 0 8px', letterSpacing: -1 }}>
                    {isLocked ? 'System Locked' : 'System Open'}
                </h1>
                <p style={{ color: '#555', fontSize: 14, margin: '0 0 40px' }}>
                    {isLocked
                        ? 'Login page shows the lock screen'
                        : 'Login page is open for all staff'}
                </p>

                {/* TOGGLE SWITCH */}
                <div
                    onClick={() => !saving && toggle()}
                    style={{
                        width: 80, height: 44, borderRadius: 22,
                        background: isLocked ? '#dc2626' : '#16a34a',
                        margin: '0 auto 32px',
                        position: 'relative',
                        cursor: saving ? 'wait' : 'pointer',
                        transition: 'background 0.3s',
                    }}
                >
                    <div style={{
                        width: 36, height: 36,
                        borderRadius: '50%',
                        background: '#fff',
                        position: 'absolute',
                        top: 4,
                        left: isLocked ? 40 : 4,
                        transition: 'left 0.3s',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                    }} />
                </div>

                <p style={{ color: '#444', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' }}>
                    {saving ? 'Saving...' : (isLocked ? 'Tap to Unlock' : 'Tap to Lock')}
                </p>

                {error && (
                    <p style={{ color: '#ef4444', fontSize: 12, marginTop: 16, fontWeight: 'bold' }}>
                        ⚠ {error}
                    </p>
                )}
            </div>

            <p style={{ color: '#333', fontSize: 10, marginTop: 32, letterSpacing: 2, textTransform: 'uppercase' }}>
                Admin logins always work
            </p>
        </div>
    );
};

export default OwnerControl;
