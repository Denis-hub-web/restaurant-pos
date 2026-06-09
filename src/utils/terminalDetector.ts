// Terminal Role Detector
// Detects which terminal type based on URL or manual selection

export function detectTerminalRole(): string {
    const path = window.location.pathname;

    if (path.includes('/kitchen')) {
        return 'KITCHEN';
    } else if (path.includes('/regular')) {
        return 'REGULAR';
    } else if (path.includes('/vip')) {
        return 'VIP';
    }

    return 'ADMIN';
}
export function getRoleName(role: string): string {
    switch (role) {
        case 'KITCHEN': return 'Kitchen Terminal';
        case 'REGULAR': return 'Regular Bar';
        case 'VIP': return 'VIP Lounge';
        case 'ADMIN': return 'Administrator';
        default: return 'Terminal';
    }
}

export function getRoleColor(role: string): string {
    switch (role) {
        case 'KITCHEN': return 'green';
        case 'REGULAR': return 'blue';
        case 'VIP': return 'purple';
        default: return 'orange';
    }
}
