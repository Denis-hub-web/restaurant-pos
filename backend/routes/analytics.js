const express = require('express');
const db = require('../utils/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get overall analytics (admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const analytics = await db.getAnalytics();
    
    // Calculate additional metrics
    const today = new Date();
    const todayOrders = analytics.orders.filter(order => {
      const orderDate = new Date(order.timestamp);
      return orderDate.toDateString() === today.toDateString();
    });

    const todaySales = todayOrders.reduce((sum, order) => sum + order.total, 0);

    // Popular items
    const itemCounts = {};
    analytics.orders.forEach(order => {
      order.items.forEach(item => {
        itemCounts[item.name] = (itemCounts[item.name] || 0) + item.quantity;
      });
    });

    const popularItems = Object.entries(itemCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    // Peak hours analysis
    const hourlyData = {};
    analytics.orders.forEach(order => {
      const hour = new Date(order.timestamp).getHours();
      hourlyData[hour] = (hourlyData[hour] || 0) + 1;
    });

    const peakHours = Object.entries(hourlyData)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([hour, count]) => ({ hour: parseInt(hour), count }));

    res.json({
      success: true,
      data: {
        ...analytics,
        todaySales,
        todayOrders: todayOrders.length,
        popularItems,
        peakHours
      }
    });
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get sales trends
router.get('/sales-trends', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { period = 'day' } = req.query;
    const orders = await db.getOrders();
    
    let trends = {};
    
    if (period === 'hour') {
      // Hourly data for today
      const today = new Date();
      const todayOrders = orders.filter(order => {
        const orderDate = new Date(order.timestamp);
        return orderDate.toDateString() === today.toDateString();
      });
      
      for (let i = 0; i < 24; i++) {
        const hourOrders = todayOrders.filter(order => {
          return new Date(order.timestamp).getHours() === i;
        });
        trends[i] = {
          hour: i,
          sales: hourOrders.reduce((sum, order) => sum + order.total, 0),
          orders: hourOrders.length
        };
      }
    } else if (period === 'day') {
      // Daily data for last 7 days
      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        last7Days.push(date.toDateString());
      }
      
      last7Days.forEach(dateStr => {
        const dayOrders = orders.filter(order => {
          return new Date(order.timestamp).toDateString() === dateStr;
        });
        trends[dateStr] = {
          date: dateStr,
          sales: dayOrders.reduce((sum, order) => sum + order.total, 0),
          orders: dayOrders.length
        };
      });
    } else if (period === 'week') {
      // Weekly data for last 4 weeks
      for (let i = 3; i >= 0; i--) {
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + (i * 7)));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        
        const weekOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate >= weekStart && orderDate <= weekEnd;
        });
        
        trends[`Week ${4-i}`] = {
          week: `Week ${4-i}`,
          sales: weekOrders.reduce((sum, order) => sum + order.total, 0),
          orders: weekOrders.length
        };
      }
    } else if (period === 'month') {
      // Monthly data for last 6 months
      for (let i = 5; i >= 0; i--) {
        const month = new Date();
        month.setMonth(month.getMonth() - i);
        const monthStr = month.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        
        const monthOrders = orders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate.getMonth() === month.getMonth() && 
                 orderDate.getFullYear() === month.getFullYear();
        });
        
        trends[monthStr] = {
          month: monthStr,
          sales: monthOrders.reduce((sum, order) => sum + order.total, 0),
          orders: monthOrders.length
        };
      }
    }

    res.json({
      success: true,
      data: Object.values(trends)
    });
  } catch (error) {
    console.error('Get sales trends error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get waiter performance analytics
router.get('/waiter-performance', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const waiters = await db.getWaiters();
    const orders = await db.getOrders();
    
    const waiterPerformance = waiters
      .filter(waiter => waiter.role === 'waiter')
      .map(waiter => {
        const waiterOrders = orders.filter(order => order.waiterId === waiter.id);
        const totalSales = waiterOrders.reduce((sum, order) => sum + order.total, 0);
        const totalOrders = waiterOrders.length;
        const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
        
        // Today's performance
        const today = new Date();
        const todayOrders = waiterOrders.filter(order => {
          const orderDate = new Date(order.timestamp);
          return orderDate.toDateString() === today.toDateString();
        });
        const todaySales = todayOrders.reduce((sum, order) => sum + order.total, 0);
        
        return {
          ...waiter,
          totalSales,
          totalOrders,
          averageOrderValue,
          todaySales,
          todayOrders: todayOrders.length
        };
      })
      .sort((a, b) => b.totalSales - a.totalSales);

    res.json({
      success: true,
      data: waiterPerformance
    });
  } catch (error) {
    console.error('Get waiter performance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export all data
router.get('/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const data = await db.exportData();
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=restaurant-data.json');
    res.json(data);
  } catch (error) {
    console.error('Export data error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Import data
router.post('/import', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const data = req.body;
    const result = await db.importData(data);
    
    res.json({
      success: true,
      message: 'Data imported successfully',
      data: result
    });
  } catch (error) {
    console.error('Import data error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;






