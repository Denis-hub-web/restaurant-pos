import React, { useEffect, useRef, useState } from 'react';

const Lock: React.FC = () => {
    const [glitch, setGlitch] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            setGlitch(true);
            setTimeout(() => setGlitch(false), 200);
        }, 4000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#000', fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}>

            {/* Background Video */}
            <video
                autoPlay loop muted playsInline
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.35, filter: 'saturate(0.4) brightness(0.5)' }}
            >
                <source src="/restaurant-seductive.mp4" type="video/mp4" />
            </video>

            {/* Radial Red Glow from center */}
            <div style={{
                position: 'absolute', inset: 0,
                background: 'radial-gradient(ellipse at 50% 60%, rgba(180,0,0,0.35) 0%, transparent 70%)',
                pointerEvents: 'none'
            }} />

            {/* Top vignette */}
            <div style={{
                position: 'absolute', inset: 0,
                background: 'linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.1) 60%, rgba(0,0,0,0.95) 100%)',
                pointerEvents: 'none'
            }} />

            {/* Scanline overlay */}
            <div style={{
                position: 'absolute', inset: 0, pointerEvents: 'none',
                backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.08) 2px, rgba(0,0,0,0.08) 4px)',
                opacity: 0.6
            }} />

            {/* CONTENT */}
            <div style={{
                position: 'relative', zIndex: 10,
                height: '100%',
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                padding: '40px 24px',
                textAlign: 'center',
            }}>

                {/* Top status bar */}
                <div style={{
                    position: 'absolute', top: 32, left: 0, right: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10
                }}>
                    <span style={{
                        display: 'inline-block', width: 8, height: 8, borderRadius: '50%',
                        background: '#ef4444',
                        boxShadow: '0 0 12px 4px rgba(239,68,68,0.6)',
                        animation: 'pulse 1.5s infinite'
                    }} />
                    <span style={{ color: '#ef4444', fontSize: 11, fontWeight: 700, letterSpacing: '0.35em', textTransform: 'uppercase' }}>
                        Security Protocol Active
                    </span>
                </div>

                {/* Main lock symbol */}
                <div style={{ marginBottom: 40, position: 'relative' }}>
                    <div style={{
                        position: 'absolute', inset: -20,
                        background: 'radial-gradient(circle, rgba(239,68,68,0.25) 0%, transparent 70%)',
                        filter: 'blur(8px)',
                        animation: 'pulse 2s infinite'
                    }} />
                    <div style={{
                        width: 120, height: 120, borderRadius: 32,
                        border: '2px solid rgba(239,68,68,0.4)',
                        background: 'rgba(239,68,68,0.06)',
                        backdropFilter: 'blur(20px)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        position: 'relative',
                        boxShadow: '0 0 40px rgba(239,68,68,0.2), inset 0 1px 0 rgba(255,255,255,0.05)',
                    }}>
                        {/* Lock SVG */}
                        <svg width="52" height="52" viewBox="0 0 24 24" fill="none">
                            <rect x="3" y="11" width="18" height="11" rx="3" fill="rgba(239,68,68,0.15)" stroke="#ef4444" strokeWidth="1.5" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" />
                            <circle cx="12" cy="16" r="1.5" fill="#ef4444" />
                        </svg>
                    </div>
                </div>

                {/* Headline */}
                <div style={{ marginBottom: 16 }}>
                    <h1 style={{
                        fontSize: 'clamp(52px, 10vw, 96px)',
                        fontWeight: 900,
                        color: glitch ? '#ff3333' : '#ffffff',
                        letterSpacing: '-0.04em',
                        lineHeight: 0.9,
                        margin: 0,
                        textTransform: 'uppercase',
                        textShadow: glitch
                            ? '3px 0 #ff0000, -3px 0 #00ffff'
                            : '0 0 60px rgba(255,255,255,0.08)',
                        transition: glitch ? 'none' : 'color 0.3s',
                    }}>
                        System
                    </h1>
                    <h1 style={{
                        fontSize: 'clamp(52px, 10vw, 96px)',
                        fontWeight: 900,
                        background: 'linear-gradient(135deg, #ef4444 0%, #f97316 50%, #dc2626 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        backgroundClip: 'text',
                        letterSpacing: '-0.04em',
                        lineHeight: 0.9,
                        margin: 0,
                        textTransform: 'uppercase',
                        filter: glitch ? 'blur(2px)' : 'none',
                        transition: glitch ? 'none' : 'filter 0.3s'
                    }}>
                        Locked
                    </h1>
                </div>

                {/* Divider */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 40, width: '100%', maxWidth: 480 }}>
                    <div style={{ flex: 1, height: 1, background: 'linear-gradient(to right, transparent, rgba(239,68,68,0.4))' }} />
                    <span style={{ color: 'rgba(239,68,68,0.7)', fontSize: 10, fontWeight: 700, letterSpacing: '0.4em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                        Access Denied
                    </span>
                    <div style={{ flex: 1, height: 1, background: 'linear-gradient(to left, transparent, rgba(239,68,68,0.4))' }} />
                </div>

                {/* Message card */}
                <div style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    backdropFilter: 'blur(30px)',
                    borderRadius: 24,
                    padding: '32px 40px',
                    maxWidth: 480,
                    width: '100%',
                    marginBottom: 32,
                }}>
                    <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 20, fontWeight: 700, margin: '0 0 10px', lineHeight: 1.3 }}>
                        System Seized by Owner
                    </p>
                    <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 14, margin: 0, lineHeight: 1.7 }}>
                        Access has been suspended by administration.<br />
                        Please contact the owner for authentication - 0755855909
                    </p>
                </div>

                {/* Owner auth button */}
                <button
                    onClick={() => window.location.href = '/?portal=admin'}
                    style={{
                        padding: '16px 40px',
                        background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                        border: 'none',
                        borderRadius: 100,
                        color: '#fff',
                        fontSize: 13,
                        fontWeight: 800,
                        letterSpacing: '0.15em',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        boxShadow: '0 12px 40px rgba(220,38,38,0.4)',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                    }}
                    onMouseEnter={e => {
                        (e.target as HTMLButtonElement).style.transform = 'scale(1.04)';
                        (e.target as HTMLButtonElement).style.boxShadow = '0 16px 50px rgba(220,38,38,0.5)';
                    }}
                    onMouseLeave={e => {
                        (e.target as HTMLButtonElement).style.transform = 'scale(1)';
                        (e.target as HTMLButtonElement).style.boxShadow = '0 12px 40px rgba(220,38,38,0.4)';
                    }}
                >
                    Owner Authentication
                </button>

                {/* Footer */}
                <div style={{ position: 'absolute', bottom: 32, left: 0, right: 0, textAlign: 'center' }}>
                    <p style={{ color: 'rgba(255,255,255,0.12)', fontSize: 11, letterSpacing: '0.5em', textTransform: 'uppercase', margin: 0 }}>
                        Moon labs  · Secured
                    </p>
                </div>
            </div>

            {/* CSS keyframes for pulse animation */}
            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.4; }
                }
            `}</style>
        </div>
    );
};

export default Lock;
