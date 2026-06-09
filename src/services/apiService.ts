// API Service for communicating with the backend
import { API_BASE_URL as BASE_URL } from '../config/api';

const API_BASE_URL = `${BASE_URL}/api`;

class ApiService {
  private token: string | null = null;

  constructor() {
    // Get token from localStorage on initialization
    this.token = localStorage.getItem('auth_token') || localStorage.getItem('authToken');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(this.token && { Authorization: `Bearer ${this.token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Network error' }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API Request failed:', error);
      throw error;
    }
  }

  // Authentication methods
  async login(email: string, password: string) {
    const response = await this.request<{
      success: boolean;
      token: string;
      user: {
        id: string;
        name: string;
        email: string;
        role: 'waiter' | 'admin';
        avatar: string;
      };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (response.success) {
      this.token = response.token;
      localStorage.setItem('auth_token', response.token);
      localStorage.setItem('authToken', response.token);
    }

    return response;
  }

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } finally {
      this.token = null;
      localStorage.removeItem('auth_token');
      localStorage.removeItem('authToken');
    }
  }

  async getCurrentUser() {
    return this.request<{
      success: boolean;
      user: {
        id: string;
        name: string;
        email: string;
        role: 'waiter' | 'admin';
        avatar: string;
      };
    }>('/auth/me');
  }

  // Menu methods
  async getMenuItems() {
    const response = await this.request<{ success: boolean; data: any[] }>('/menu');
    return response.data;
  }

  async addMenuItem(item: any) {
    const response = await this.request<{ success: boolean; data: any }>('/menu', {
      method: 'POST',
      body: JSON.stringify(item),
    });
    return response.data;
  }

  async updateMenuItem(id: number, updates: any) {
    const response = await this.request<{ success: boolean; data: any }>(`/menu/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return response.data;
  }

  async deleteMenuItem(id: number) {
    await this.request(`/menu/${id}`, { method: 'DELETE' });
  }

  async toggleMenuItemAvailability(id: number) {
    const response = await this.request<{ success: boolean; data: any }>(`/menu/${id}/toggle`, {
      method: 'PATCH',
    });
    return response.data;
  }

  // Waiter methods
  async getWaiters() {
    const response = await this.request<{ success: boolean; data: any[] }>('/waiters');
    return response.data;
  }

  async addWaiter(waiter: any) {
    const response = await this.request<{ success: boolean; data: any }>('/waiters', {
      method: 'POST',
      body: JSON.stringify(waiter),
    });
    return response.data;
  }

  async updateWaiter(id: string, updates: any) {
    const response = await this.request<{ success: boolean; data: any }>(`/waiters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return response.data;
  }

  async deleteWaiter(id: string) {
    await this.request(`/waiters/${id}`, { method: 'DELETE' });
  }

  async toggleWaiterStatus(id: string) {
    const response = await this.request<{ success: boolean; data: any }>(`/waiters/${id}/toggle`, {
      method: 'PATCH',
    });
    return response.data;
  }

  async getWaiterAnalytics(id: string) {
    const response = await this.request<{ success: boolean; data: any }>(`/waiters/${id}/analytics`);
    return response.data;
  }

  // Order methods
  async getOrders() {
    const response = await this.request<{ success: boolean; data: any[] }>('/orders');
    return response.data;
  }

  async addOrder(order: any) {
    const response = await this.request<{ success: boolean; data: any }>('/orders', {
      method: 'POST',
      body: JSON.stringify(order),
    });
    return response.data;
  }

  async updateOrder(id: string, updates: any) {
    const response = await this.request<{ success: boolean; data: any }>(`/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return response.data;
  }

  async deleteOrder(id: string) {
    await this.request(`/orders/${id}`, { method: 'DELETE' });
  }

  async getOrdersByWaiter(waiterId: string) {
    const response = await this.request<{ success: boolean; data: any[] }>(`/orders/waiter/${waiterId}`);
    return response.data;
  }

  async updateOrderStatus(id: string, status: string) {
    const response = await this.request<{ success: boolean; data: any }>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return response.data;
  }

  // Analytics methods
  async getAnalytics() {
    const response = await this.request<{ success: boolean; data: any }>('/analytics');
    return response.data;
  }

  async getSalesTrends(period: string = 'day') {
    const response = await this.request<{ success: boolean; data: any[] }>(`/analytics/sales-trends?period=${period}`);
    return response.data;
  }

  async getWaiterPerformance() {
    const response = await this.request<{ success: boolean; data: any[] }>('/analytics/waiter-performance');
    return response.data;
  }

  async exportData() {
    const response = await this.request<{ success: boolean; data: any }>('/analytics/export');
    return response.data;
  }

  async importData(data: any) {
    const response = await this.request<{ success: boolean; data: any }>('/analytics/import', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return response.data;
  }

  // Health check
  async healthCheck() {
    return this.request<{ status: string; timestamp: string; version: string }>('/health');
  }
}

export default new ApiService();
