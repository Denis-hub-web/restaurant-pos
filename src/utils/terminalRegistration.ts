// Terminal Registration & Storage
// Each physical device registers its terminal type permanently

export interface TerminalConfig {
    terminalType: 'KITCHEN' | 'REGULAR' | 'VIP' | 'ADMIN';
    deviceId: string;
    registeredAt: string;
    deviceName?: string;
}

const STORAGE_KEY = 'terminal_registration';

// Get current terminal configuration
export function getTerminalConfig(): TerminalConfig | null {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            return JSON.parse(stored);
        } catch {
            return null;
        }
    }
    return null;
}

// Register this device as a specific terminal type
export function registerTerminal(terminalType: 'KITCHEN' | 'REGULAR' | 'VIP', deviceName?: string): TerminalConfig {
    const config: TerminalConfig = {
        terminalType,
        deviceId: generateDeviceId(),
        registeredAt: new Date().toISOString(),
        deviceName: deviceName || `${terminalType} Terminal`
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return config;
}

// Clear terminal registration (admin only)
export function clearTerminalRegistration(): void {
    localStorage.removeItem(STORAGE_KEY);
}

// Generate unique device ID
function generateDeviceId(): string {
    const existing = localStorage.getItem('device_id');
    if (existing) return existing;

    const id = `DEVICE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('device_id', id);
    return id;
}

// Check if terminal is registered
export function isTerminalRegistered(): boolean {
    return getTerminalConfig() !== null;
}

// Get terminal type (with fallback to ADMIN for unregistered devices)
export function getTerminalType(): 'KITCHEN' | 'REGULAR' | 'VIP' | 'ADMIN' {
    const config = getTerminalConfig();
    return config?.terminalType || 'ADMIN';
}
