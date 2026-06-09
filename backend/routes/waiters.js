const express = require('express');
const db = require('../utils/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all waiters
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const waiters = await db.getWaiters();
    res.json({
      success: true,
      data: waiters
    });
  } catch (error) {
    console.error('Get waiters error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get waiter by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const waiters = await db.getWaiters();
    const waiter = waiters.find(w => w.id === req.params.id);
    
    if (!waiter) {
      return res.status(404).json({ error: 'Waiter not found' });
    }

    // Only allow access to own profile or admin access
    if (req.user.id !== waiter.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({
      success: true,
      data: waiter
    });
  } catch (error) {
    console.error('Get waiter error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new waiter (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, email, password, role, phone, shift } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const waiters = await db.getWaiters();
    const existingWaiter = waiters.find(w => w.email === email);

    if (existingWaiter) {
      return res.status(400).json({ error: 'Waiter with this email already exists' });
    }

    const newWaiter = await db.addWaiter({
      name,
      email,
      password,
      role: role || 'waiter',
      avatar: 'faUserCircle',
      isActive: true,
      totalSales: 0,
      ordersCount: 0,
      rating: 5.0,
      phone: phone || '',
      hireDate: new Date().toISOString().split('T')[0],
      shift: shift || 'morning'
    });

    res.status(201).json({
      success: true,
      message: 'Waiter created successfully',
      data: {
        id: newWaiter.id,
        name: newWaiter.name,
        email: newWaiter.email,
        role: newWaiter.role,
        avatar: newWaiter.avatar,
        isActive: newWaiter.isActive,
        totalSales: newWaiter.totalSales,
        ordersCount: newWaiter.ordersCount,
        rating: newWaiter.rating,
        phone: newWaiter.phone,
        hireDate: newWaiter.hireDate,
        shift: newWaiter.shift
      }
    });
  } catch (error) {
    console.error('Create waiter error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update waiter (admin only or own profile)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = req.body;

    // Only allow admin to update any waiter, or users to update their own profile
    if (req.user.id !== id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Remove sensitive fields if not admin
    if (req.user.role !== 'admin') {
      delete updates.password;
      delete updates.role;
      delete updates.totalSales;
      delete updates.ordersCount;
      delete updates.rating;
    }

    const updatedWaiter = await db.updateWaiter(id, updates);

    if (!updatedWaiter) {
      return res.status(404).json({ error: 'Waiter not found' });
    }

    res.json({
      success: true,
      message: 'Waiter updated successfully',
      data: updatedWaiter
    });
  } catch (error) {
    console.error('Update waiter error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete waiter (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const deleted = await db.deleteWaiter(id);

    if (!deleted) {
      return res.status(404).json({ error: 'Waiter not found' });
    }

    res.json({
      success: true,
      message: 'Waiter deleted successfully'
    });
  } catch (error) {
    console.error('Delete waiter error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Toggle waiter status (admin only)
router.patch('/:id/toggle', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const waiters = await db.getWaiters();
    const waiter = waiters.find(w => w.id === id);

    if (!waiter) {
      return res.status(404).json({ error: 'Waiter not found' });
    }

    const updatedWaiter = await db.updateWaiter(id, { isActive: !waiter.isActive });

    res.json({
      success: true,
      message: `Waiter ${updatedWaiter.isActive ? 'activated' : 'deactivated'} successfully`,
      data: updatedWaiter
    });
  } catch (error) {
    console.error('Toggle waiter error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get waiter performance analytics
router.get('/:id/analytics', authenticateToken, async (req, res) => {
  try {
    const waiterId = req.params.id;
    
    // Only allow access to own analytics or admin access
    if (req.user.id !== waiterId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const orders = await db.getOrders();
    const waiterOrders = orders.filter(order => order.waiterId === waiterId);
    
    const totalSales = waiterOrders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = waiterOrders.length;
    const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    // Get orders by date for calendar view
    const ordersByDate = {};
    waiterOrders.forEach(order => {
      const date = new Date(order.timestamp).toDateString();
      if (!ordersByDate[date]) {
        ordersByDate[date] = [];
      }
      ordersByDate[date].push(order);
    });

    res.json({
      success: true,
      data: {
        totalSales,
        totalOrders,
        averageOrderValue,
        ordersByDate,
        recentOrders: waiterOrders
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 10)
      }
    });
  } catch (error) {
    console.error('Get waiter analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;






