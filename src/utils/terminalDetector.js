// Terminal Role Detection Utility
// Triple Nine Vibe Lounge POS System

/**
 * Detect terminal role based on environment variable or hostname
 * Priority:
 * 1. REACT_APP_TERMINAL_ROLE environment variable
 * 2. Hostname pattern matching
 * 3. localStorage cached value
 * 4. Default to ADMIN (requires manual selection)
 */

const VALID_ROLES = ['KITCHEN', 'REGULAR_BEER', 'VIP_BEER', 'CASHIER', 'ADMIN'];

export function detectTerminalRole() {
    // 1. Check environment variable (highest priority)
    const envRole = process.env.REACT_APP_TERMINAL_ROLE;
    if (envRole && VALID_ROLES.includes(envRole)) {
        console.log(`✓ Terminal role detected from ENV: ${envRole}`);
        saveTerminalRole(envRole);
        return envRole;
    }

    // 2. Check hostname pattern
    try {
        const hostname = window.location.hostname.toUpperCase();

        if (hostname.includes('KITCHEN')) {
            console.log('✓ Terminal role detected from hostname: KITCHEN');
            saveTerminalRole('KITCHEN');
            return 'KITCHEN';
        }
        if (hostname.includes('VIP')) {
            console.log('✓ Terminal role detected from hostname: VIP_BEER');
            saveTerminalRole('VIP_BEER');
            return 'VIP_BEER';
        }
        if (hostname.includes('REGULAR')) {
            console.log('✓ Terminal role detected from hostname: REGULAR_BEER');
            saveTerminalRole('REGULAR_BEER');
            return 'REGULAR_BEER';
        }
        if (hostname.includes('CASHIER')) {
            console.log('✓ Terminal role detected from hostname: CASHIER');
            saveTerminalRole('CASHIER');
            return 'CASHIER';
        }
    } catch (error) {
        console.warn('Hostname detection failed:', error);
    }

    // 3. Check localStorage cache
    const cachedRole = localStorage.getItem('terminal_role');
    if (cachedRole && VALID_ROLES.includes(cachedRole)) {
        console.log(`✓ Terminal role loaded from cache: ${cachedRole}`);
        return cachedRole;
    }

    // 4. Default to ADMIN (full access terminal)
    console.log('⚠ No terminal role detected, defaulting to ADMIN');
    saveTerminalRole('ADMIN');
    return 'ADMIN';
}

export function saveTerminalRole(role) {
    if (VALID_ROLES.includes(role)) {
        localStorage.setItem('terminal_role', role);
    }
}

export function getTerminalRole() {
    return localStorage.getItem('terminal_role') || 'ADMIN';
}

export function getRoleName(role) {
    const names = {
        'KITCHEN': 'KITCHEN TERMINAL',
        'REGULAR_BEER': 'REGULAR BAR',
        'VIP_BEER': 'VIP BAR',
        'CASHIER': 'CASHIER STATION',
        'ADMIN': 'ADMIN TERMINAL'
    };
    return names[role] || role;
}

export function getRoleColor(role) {
    const colors = {
        'KITCHEN': 'bg-orange-600',
        'REGULAR_BEER': 'bg-blue-600',
        'VIP_BEER': 'bg-purple-600',
        'CASHIER': 'bg-green-600',
        'ADMIN': 'bg-gray-800'
    };
    return colors[role] || 'bg-gray-600';
}
