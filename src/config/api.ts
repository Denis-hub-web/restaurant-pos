// API Configuration Utility
// Centralized API URL management with auto-detection for network devices

/** When true, all API calls are handled by the in-browser mock layer (no backend). */
export const MOCK_MODE = process.env.REACT_APP_USE_REAL_API !== 'true';

export const getApiUrl = (): string => {
    // Priority 1: Environment variable (for production/custom setup)
    if (process.env.REACT_APP_API_URL) {
        const normalizeBase = (raw: string): string => {
            const trimmed = String(raw || '').trim().replace(/\/+$/, '');
            if (!trimmed) return trimmed;

            // Allow env to be configured either as:
            // - http://host:5000
            // - http://host:5000/api
            // We always want the base (without /api) because API_ENDPOINTS appends /api/...
            const lower = trimmed.toLowerCase();
            if (lower.endsWith('/api')) {
                return trimmed.slice(0, -4);
            }
            return trimmed;
        };

        const envUrl = normalizeBase(process.env.REACT_APP_API_URL);

        // If the app is being accessed from a network device (hostname is not localhost)
        // and the env is set to localhost, that would break the device (it would call its own localhost).
        const currentHost = window.location.hostname;
        const isLocalhost = currentHost === 'localhost' || currentHost === '127.0.0.1';

        const isPrivateIPv4 = (host: string): boolean => {
            if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
            const parts = host.split('.').map(Number);
            if (parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;

            // 10.0.0.0/8
            if (parts[0] === 10) return true;

            // 172.16.0.0/12
            if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;

            // 192.168.0.0/16
            if (parts[0] === 192 && parts[1] === 168) return true;

            return false;
        };

        const envLooksLocalhost =
            envUrl.includes('://localhost') ||
            envUrl.includes('://127.0.0.1') ||
            envUrl.startsWith('localhost') ||
            envUrl.startsWith('127.0.0.1');

        let envHost = '';
        try {
            envHost = new URL(envUrl).hostname;
        } catch {
            envHost = '';
        }

        const envLooksStaleLanIp =
            !isLocalhost &&
            isPrivateIPv4(currentHost) &&
            !!envHost &&
            isPrivateIPv4(envHost) &&
            envHost !== currentHost;

        if (!isLocalhost && envLooksLocalhost) {
            // Fall through to auto-detection below.
        } else if (envLooksStaleLanIp) {
            // Fall through to auto-detection below.
        } else {
            return envUrl;
        }
    }
    
    // Priority 2: Use the same host as the frontend (for network devices)
    // This allows tablets/phones on the same network to connect automatically
    const currentHost = window.location.hostname;
    const isLocalhost = currentHost === 'localhost' || currentHost === '127.0.0.1';
    
    // If accessing from network device (not localhost), use the same IP for API
    // Backend runs on port 5000
    if (!isLocalhost) {
        return `http://${currentHost}:5000`;
    }
    
    // Default: localhost for local development
    return 'http://localhost:5000';
};

export const API_BASE_URL = getApiUrl();
export const API_ENDPOINTS = {
    auth: `${API_BASE_URL}/api/auth`,
    admin: `${API_BASE_URL}/api/admin`,
    orders: `${API_BASE_URL}/api/orders`,
    v2: `${API_BASE_URL}/api/v2`,
    regular: `${API_BASE_URL}/api/regular`,
    vip: `${API_BASE_URL}/api/vip`,
    cashier: `${API_BASE_URL}/api/cashier`,
    items: `${API_BASE_URL}/api/items`,
    store: `${API_BASE_URL}/api/store`,
    print: `${API_BASE_URL}/api/print`,
    health: `${API_BASE_URL}/api/health`,
};

// Helper to check if API is reachable
export const checkApiHealth = async (): Promise<boolean> => {
    try {
        const response = await fetch(`${API_BASE_URL}/api/health`, { 
            method: 'GET',
            timeout: 5000 
        } as RequestInit);
        return response.ok;
    } catch {
        return false;
    }
};

export default {
    BASE_URL: API_BASE_URL,
    ENDPOINTS: API_ENDPOINTS,
    checkHealth: checkApiHealth,
    MOCK_MODE,
};
