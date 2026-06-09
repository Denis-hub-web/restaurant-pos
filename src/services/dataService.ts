// Data Service for managing real data with localStorage persistence
import waitersData from '../data/waiters.json';
import menuData from '../data/menu.json';
import ordersData from '../data/orders.json';

export interface Waiter {
  id: string;
  name: string;
  avatar: string;
  isActive: boolean;
  totalSales: number;
  ordersCount: number;
  rating: number;
  role: 'KITCHEN' | 'REGULAR_BEER' | 'VIP_BEER' | 'CASHIER' | 'ADMIN' | 'waiter' | 'admin';
  email: string;
  password: string;
  phone?: string;
  hireDate?: string;
  shift?: string;
}

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
  description: string;
  isAvailable: boolean;
  popularity: number;
  preparationTime: number;
  ingredients?: string[];
  allergens?: string[];
  calories?: number;
}

export interface OrderItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  waiterId: string;
  status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  total: number;
  timestamp: string;
  tableNumber?: number;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}

class DataService {
  private static instance: DataService;

  private constructor() {
    this.initializeData();
  }

  public static getInstance(): DataService {
    if (!DataService.instance) {
      DataService.instance = new DataService();
    }
    return DataService.instance;
  }

  private initializeData() {
    // Initialize localStorage with default data if not exists
    if (!localStorage.getItem('waiters')) {
      localStorage.setItem('waiters', JSON.stringify(waitersData));
    }
    if (!localStorage.getItem('menu')) {
      localStorage.setItem('menu', JSON.stringify(menuData));
    }
    if (!localStorage.getItem('orders')) {
      localStorage.setItem('orders', JSON.stringify(ordersData));
    }
  }

  // Waiters CRUD Operations
  public getWaiters(): Waiter[] {
    const data = localStorage.getItem('waiters');
    return data ? JSON.parse(data) : [];
  }

  public addWaiter(waiter: Omit<Waiter, 'id'>): Waiter {
    const waiters = this.getWaiters();
    const newWaiter: Waiter = {
      ...waiter,
      id: `w${Date.now()}`, // Generate unique ID
    };
    waiters.push(newWaiter);
    localStorage.setItem('waiters', JSON.stringify(waiters));
    return newWaiter;
  }

  public updateWaiter(id: string, updates: Partial<Waiter>): Waiter | null {
    const waiters = this.getWaiters();
    const index = waiters.findIndex(w => w.id === id);
    if (index !== -1) {
      waiters[index] = { ...waiters[index], ...updates };
      localStorage.setItem('waiters', JSON.stringify(waiters));
      return waiters[index];
    }
    return null;
  }

  public deleteWaiter(id: string): boolean {
    const waiters = this.getWaiters();
    const filteredWaiters = waiters.filter(w => w.id !== id);
    if (filteredWaiters.length !== waiters.length) {
      localStorage.setItem('waiters', JSON.stringify(filteredWaiters));
      return true;
    }
    return false;
  }

  // Menu Items CRUD Operations
  public getMenuItems(): MenuItem[] {
    const data = localStorage.getItem('menu');
    return data ? JSON.parse(data) : [];
  }

  public addMenuItem(item: Omit<MenuItem, 'id'>): MenuItem {
    const items = this.getMenuItems();
    const newItem: MenuItem = {
      ...item,
      id: Date.now(), // Generate unique ID
    };
    items.push(newItem);
    localStorage.setItem('menu', JSON.stringify(items));
    return newItem;
  }

  public updateMenuItem(id: number, updates: Partial<MenuItem>): MenuItem | null {
    const items = this.getMenuItems();
    const index = items.findIndex(item => item.id === id);
    if (index !== -1) {
      items[index] = { ...items[index], ...updates };
      localStorage.setItem('menu', JSON.stringify(items));
      return items[index];
    }
    return null;
  }

  public deleteMenuItem(id: number): boolean {
    const items = this.getMenuItems();
    const filteredItems = items.filter(item => item.id !== id);
    if (filteredItems.length !== items.length) {
      localStorage.setItem('menu', JSON.stringify(filteredItems));
      return true;
    }
    return false;
  }

  // Orders CRUD Operations
  public getOrders(): Order[] {
    const data = localStorage.getItem('orders');
    return data ? JSON.parse(data) : [];
  }

  public addOrder(order: Omit<Order, 'id'>): Order {
    const orders = this.getOrders();
    const newOrder: Order = {
      ...order,
      id: `order_${Date.now()}`, // Generate unique ID
    };
    orders.push(newOrder);
    localStorage.setItem('orders', JSON.stringify(orders));

    // Update waiter statistics
    this.updateWaiterStats(order.waiterId, order.total);

    return newOrder;
  }

  public updateOrder(id: string, updates: Partial<Order>): Order | null {
    const orders = this.getOrders();
    const index = orders.findIndex(order => order.id === id);
    if (index !== -1) {
      orders[index] = { ...orders[index], ...updates };
      localStorage.setItem('orders', JSON.stringify(orders));
      return orders[index];
    }
    return null;
  }

  public deleteOrder(id: string): boolean {
    const orders = this.getOrders();
    const filteredOrders = orders.filter(order => order.id !== id);
    if (filteredOrders.length !== orders.length) {
      localStorage.setItem('orders', JSON.stringify(filteredOrders));
      return true;
    }
    return false;
  }

  // Helper method to update waiter statistics
  private updateWaiterStats(waiterId: string, orderTotal: number) {
    const waiters = this.getWaiters();
    const waiter = waiters.find(w => w.id === waiterId);
    if (waiter) {
      waiter.totalSales += orderTotal;
      waiter.ordersCount += 1;
      // Update rating based on performance (simple algorithm)
      waiter.rating = Math.min(5.0, waiter.rating + 0.01);
      localStorage.setItem('waiters', JSON.stringify(waiters));
    }
  }

  // Data Export/Import
  public exportData() {
    return {
      waiters: this.getWaiters(),
      menu: this.getMenuItems(),
      orders: this.getOrders(),
      exportDate: new Date().toISOString()
    };
  }

  public importData(data: { waiters?: Waiter[], menu?: MenuItem[], orders?: Order[] }) {
    if (data.waiters) {
      localStorage.setItem('waiters', JSON.stringify(data.waiters));
    }
    if (data.menu) {
      localStorage.setItem('menu', JSON.stringify(data.menu));
    }
    if (data.orders) {
      localStorage.setItem('orders', JSON.stringify(data.orders));
    }
  }

  // Reset to default data
  public resetToDefaults() {
    localStorage.setItem('waiters', JSON.stringify(waitersData));
    localStorage.setItem('menu', JSON.stringify(menuData));
    localStorage.setItem('orders', JSON.stringify(ordersData));
  }
}

export default DataService;