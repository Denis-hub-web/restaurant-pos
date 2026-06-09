import { OrderItem } from './dataService';

export interface SessionData {
  userId: string;
  userRole: 'waiter' | 'admin';
  loginTime: number;
  lastActivity: number;
  currentOrder: OrderItem[];
  sessionId: string;
  isActive: boolean;
}

export interface SessionWarning {
  show: boolean;
  timeLeft: number;
  message: string;
}

class SessionService {
  private static instance: SessionService;
  private sessionData: SessionData | null = null;
  private sessionTimeout: number = 2.5 * 60 * 1000; // 2.5 minutes in milliseconds
  private warningTime: number = 30 * 1000; // 30 seconds warning
  private warningInterval: NodeJS.Timeout | null = null;
  private logoutTimeout: NodeJS.Timeout | null = null;
  private onSessionExpired: (() => void) | null = null;
  private onSessionWarning: ((warning: SessionWarning) => void) | null = null;

  public static getInstance(): SessionService {
    if (!SessionService.instance) {
      SessionService.instance = new SessionService();
    }
    return SessionService.instance;
  }

  // Initialize session
  public initializeSession(userId: string, userRole: 'waiter' | 'admin', onExpired: () => void, onWarning: (warning: SessionWarning) => void): void {
    this.onSessionExpired = onExpired;
    this.onSessionWarning = onWarning;
    
    // Try to restore existing session
    const existingSession = this.getStoredSession();
    if (existingSession && existingSession.userId === userId && existingSession.isActive) {
      this.sessionData = existingSession;
      this.sessionData.lastActivity = Date.now();
      this.sessionData.isActive = true;
    } else {
      // Create new session
      this.sessionData = {
        userId,
        userRole,
        loginTime: Date.now(),
        lastActivity: Date.now(),
        currentOrder: [],
        sessionId: this.generateSessionId(),
        isActive: true
      };
    }

    this.storeSession();
    this.startSessionTimer();
    this.setupActivityListeners();
  }

  // Update last activity
  public updateActivity(): void {
    if (this.sessionData) {
      this.sessionData.lastActivity = Date.now();
      this.storeSession();
      this.resetSessionTimer();
    }
  }

  // Save current order state
  public saveOrderState(orderItems: OrderItem[]): void {
    if (this.sessionData) {
      this.sessionData.currentOrder = [...orderItems];
      this.storeSession();
    }
  }

  // Get saved order state
  public getSavedOrderState(): OrderItem[] {
    if (this.sessionData) {
      return [...this.sessionData.currentOrder];
    }
    return [];
  }

  // Check if session is valid
  public isSessionValid(): boolean {
    if (!this.sessionData) return false;
    
    const now = Date.now();
    const timeSinceLastActivity = now - this.sessionData.lastActivity;
    
    return timeSinceLastActivity < this.sessionTimeout;
  }

  // Get session info
  public getSessionInfo(): SessionData | null {
    return this.sessionData ? { ...this.sessionData } : null;
  }

  // Get time remaining
  public getTimeRemaining(): number {
    if (!this.sessionData) return 0;
    
    const now = Date.now();
    const timeSinceLastActivity = now - this.sessionData.lastActivity;
    const timeRemaining = this.sessionTimeout - timeSinceLastActivity;
    
    return Math.max(0, timeRemaining);
  }

  // Extend session
  public extendSession(): void {
    if (this.sessionData) {
      this.sessionData.lastActivity = Date.now();
      this.storeSession();
      this.resetSessionTimer();
      
      // Hide warning if showing
      if (this.onSessionWarning) {
        this.onSessionWarning({ show: false, timeLeft: 0, message: '' });
      }
    }
  }

  // Logout
  public logout(): void {
    this.clearTimers();
    
    if (this.sessionData) {
      this.sessionData.isActive = false;
      this.storeSession();
    }
    
    this.sessionData = null;
    this.removeActivityListeners();
  }

  // Set session timeout (in minutes)
  public setSessionTimeout(minutes: number): void {
    this.sessionTimeout = minutes * 60 * 1000;
    this.warningTime = Math.min(this.warningTime, this.sessionTimeout * 0.2); // 20% of session time
  }

  // Get current session timeout in minutes
  public getSessionTimeoutMinutes(): number {
    return this.sessionTimeout / (60 * 1000);
  }

  // Force session expiration (for testing)
  public forceExpireSession(): void {
    console.log('Force expiring session...');
    this.expireSession();
  }

  // Get session debug info
  public getSessionDebugInfo(): any {
    if (!this.sessionData) return { status: 'No session' };
    
    const now = Date.now();
    const timeSinceLastActivity = now - this.sessionData.lastActivity;
    const timeRemaining = this.getTimeRemaining();
    
    return {
      status: 'Active',
      userId: this.sessionData.userId,
      userRole: this.sessionData.userRole,
      loginTime: new Date(this.sessionData.loginTime).toLocaleString(),
      lastActivity: new Date(this.sessionData.lastActivity).toLocaleString(),
      timeSinceLastActivity: Math.round(timeSinceLastActivity / 1000) + ' seconds',
      timeRemaining: Math.round(timeRemaining / 1000) + ' seconds',
      sessionTimeout: Math.round(this.sessionTimeout / 1000) + ' seconds',
      isSessionValid: this.isSessionValid()
    };
  }

  // Private methods
  private generateSessionId(): string {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  private startSessionTimer(): void {
    this.resetSessionTimer();
  }

  private resetSessionTimer(): void {
    this.clearTimers();
    
    // Set warning timer
    const warningDelay = this.sessionTimeout - this.warningTime;
    this.warningInterval = setTimeout(() => {
      this.showSessionWarning();
    }, warningDelay);
    
    // Set logout timer
    this.logoutTimeout = setTimeout(() => {
      this.expireSession();
    }, this.sessionTimeout);
  }

  private clearTimers(): void {
    if (this.warningInterval) {
      clearTimeout(this.warningInterval);
      this.warningInterval = null;
    }
    if (this.logoutTimeout) {
      clearTimeout(this.logoutTimeout);
      this.logoutTimeout = null;
    }
  }

  private showSessionWarning(): void {
    console.log('Session warning triggered - 30 seconds remaining');
    if (this.onSessionWarning) {
      const timeLeft = this.getTimeRemaining();
      const minutes = Math.ceil(timeLeft / (60 * 1000));
      
      this.onSessionWarning({
        show: true,
        timeLeft: timeLeft,
        message: `Your session will expire in ${minutes} minute${minutes !== 1 ? 's' : ''}. Click "Extend Session" to continue.`
      });
    }
  }

  private expireSession(): void {
    console.log('Session expired - auto-logout triggered');
    this.logout();
    if (this.onSessionExpired) {
      this.onSessionExpired();
    }
  }

  private setupActivityListeners(): void {
    // Listen for user activity
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.addEventListener(event, this.updateActivity.bind(this), true);
    });
  }

  private removeActivityListeners(): void {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.removeEventListener(event, this.updateActivity.bind(this), true);
    });
  }

  private storeSession(): void {
    if (this.sessionData) {
      localStorage.setItem('restaurant_session', JSON.stringify(this.sessionData));
    }
  }

  private getStoredSession(): SessionData | null {
    try {
      const stored = localStorage.getItem('restaurant_session');
      if (stored) {
        const session = JSON.parse(stored);
        // Check if session is not expired
        const now = Date.now();
        const timeSinceLastActivity = now - session.lastActivity;
        if (timeSinceLastActivity < this.sessionTimeout) {
          return session;
        }
      }
    } catch (error) {
      console.error('Error retrieving session:', error);
    }
    return null;
  }

  // Check if session is active
  public isSessionActive(): boolean {
    return this.sessionData !== null && this.sessionData.isActive && this.isSessionValid();
  }

  // Get session status for UI
  public getSessionStatus(): {
    isActive: boolean;
    timeRemaining: number;
    isWarning: boolean;
    isCritical: boolean;
  } {
    const timeRemaining = this.getTimeRemaining();
    const isActive = this.isSessionActive();
    const isWarning = timeRemaining < 60 * 1000; // Less than 1 minute
    const isCritical = timeRemaining < 30 * 1000; // Less than 30 seconds

    return {
      isActive,
      timeRemaining,
      isWarning,
      isCritical
    };
  }
}

export default SessionService;