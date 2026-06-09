const fs = require('fs').promises;
const path = require('path');

class JSONDatabase {
  constructor() {
    this.dataDir = path.join(__dirname, '../data');
    this.ensureDataDirectory();
  }

  async ensureDataDirectory() {
    try {
      await fs.access(this.dataDir);
    } catch (error) {
      await fs.mkdir(this.dataDir, { recursive: true });
    }
  }

  async readFile(filename) {
    try {
      const filePath = path.join(this.dataDir, filename);
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, return empty array
        return [];
      }
      throw error;
    }
  }

  async writeFile(filename, data) {
    const filePath = path.join(this.dataDir, filename);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  // Menu operations
  async getMenuItems() {
    return await this.readFile('menu.json');
  }

  async addMenuItem(item) {
    const items = await this.getMenuItems();
    const newItem = {
      ...item,
      id: Date.now(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    items.push(newItem);
    await this.writeFile('menu.json', items);
    return newItem;
  }

  async updateMenuItem(id, updates) {
    const items = await this.getMenuItems();
    const index = items.findIndex(item => item.id === id);
    if (index !== -1) {
      items[index] = {
        ...items[index],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      await this.writeFile('menu.json', items);
      return items[index];
    }
    return null;
  }

  async deleteMenuItem(id) {
    const items = await this.getMenuItems();
    const filteredItems = items.filter(item => item.id !== id);
    if (filteredItems.length !== items.length) {
      await this.writeFile('menu.json', filteredItems);
      return true;
    }
    return false;
  }

  // Waiter operations
  async getWaiters() {
    return await this.readFile('waiters.json');
  }

  async addWaiter(waiter) {
    const waiters = await this.getWaiters();
    const newWaiter = {
      ...waiter,
      id: `w${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    waiters.push(newWaiter);
    await this.writeFile('waiters.json', waiters);
    return newWaiter;
  }

  async updateWaiter(id, updates) {
    const waiters = await this.getWaiters();
    const index = waiters.findIndex(waiter => waiter.id === id);
    if (index !== -1) {
      waiters[index] = {
        ...waiters[index],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      await this.writeFile('waiters.json', waiters);
      return waiters[index];
    }
    return null;
  }

  async deleteWaiter(id) {
    const waiters = await this.getWaiters();
    const filteredWaiters = waiters.filter(waiter => waiter.id !== id);
    if (filteredWaiters.length !== waiters.length) {
      await this.writeFile('waiters.json', filteredWaiters);
      return true;
    }
    return false;
  }

  // Order operations
  async getOrders() {
    return await this.readFile('orders.json');
  }

  async addOrder(order) {
    const orders = await this.getOrders();
    const newOrder = {
      ...order,
      id: `order_${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    orders.push(newOrder);
    await this.writeFile('orders.json', orders);
    
    // Update waiter statistics
    await this.updateWaiterStats(order.waiterId, order.total);
    
    return newOrder;
  }

  async updateOrder(id, updates) {
    const orders = await this.getOrders();
    const index = orders.findIndex(order => order.id === id);
    if (index !== -1) {
      orders[index] = {
        ...orders[index],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      await this.writeFile('orders.json', orders);
      return orders[index];
    }
    return null;
  }

  async deleteOrder(id) {
    const orders = await this.getOrders();
    const filteredOrders = orders.filter(order => order.id !== id);
    if (filteredOrders.length !== orders.length) {
      await this.writeFile('orders.json', filteredOrders);
      return true;
    }
    return false;
  }

  // Helper method to update waiter statistics
  async updateWaiterStats(waiterId, orderTotal) {
    const waiters = await this.getWaiters();
    const waiter = waiters.find(w => w.id === waiterId);
    if (waiter) {
      waiter.totalSales = (waiter.totalSales || 0) + orderTotal;
      waiter.ordersCount = (waiter.ordersCount || 0) + 1;
      waiter.rating = Math.min(5.0, (waiter.rating || 5.0) + 0.01);
      await this.writeFile('waiters.json', waiters);
    }
  }

  // Analytics operations
  async getAnalytics() {
    const orders = await this.getOrders();
    const waiters = await this.getWaiters();
    const menuItems = await this.getMenuItems();

    const totalSales = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;
    const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    return {
      totalSales,
      totalOrders,
      averageOrderValue,
      totalWaiters: waiters.length,
      totalMenuItems: menuItems.length,
      orders,
      waiters,
      menuItems
    };
  }

  // Export all data
  async exportData() {
    return {
      menu: await this.getMenuItems(),
      waiters: await this.getWaiters(),
      orders: await this.getOrders(),
      exportDate: new Date().toISOString()
    };
  }

  // Import data
  async importData(data) {
    if (data.menu) {
      await this.writeFile('menu.json', data.menu);
    }
    if (data.waiters) {
      await this.writeFile('waiters.json', data.waiters);
    }
    if (data.orders) {
      await this.writeFile('orders.json', data.orders);
    }
    return { success: true, message: 'Data imported successfully' };
  }
}

module.exports = new JSONDatabase();






