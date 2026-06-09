import { Order, OrderItem, MenuItem } from './dataService';

export interface TimeBasedPrediction {
  timeSlot: string;
  popularItems: Array<{
    item: MenuItem;
    confidence: number;
    reason: string;
    expectedOrders: number;
  }>;
  totalExpectedOrders: number;
}

export interface RevenueOptimization {
  upsellSuggestions: Array<{
    baseItem: MenuItem;
    suggestedItem: MenuItem;
    marginIncrease: number;
    confidence: number;
    reason: string;
  }>;
  bundleRecommendations: Array<{
    items: MenuItem[];
    discount: number;
    expectedRevenue: number;
    popularity: number;
  }>;
  dynamicPricing: Array<{
    item: MenuItem;
    currentPrice: number;
    suggestedPrice: number;
    demandLevel: 'low' | 'medium' | 'high';
    reason: string;
  }>;
}

export interface TrendingWaiter {
  waiter: {
    id: string;
    name: string;
    avatar: any;
  };
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  performance: 'excellent' | 'good' | 'average' | 'needs_improvement';
  trend: 'up' | 'down' | 'stable';
  recentActivity: number; // orders in last 7 days
}

export interface WaiterPerformancePrediction {
  rank: number;
  waiter: {
    id: string;
    name: string;
    avatar: any;
  };
  currentPerformance: {
    orders: number;
    revenue: number;
    averageOrderValue: number;
    rating: number;
  };
  predictedPerformance: {
    expectedOrders: number;
    expectedRevenue: number;
    confidence: number;
    timeframe: string;
  };
  recommendations: Array<{
    type: 'upsell' | 'efficiency' | 'training' | 'schedule';
    title: string;
    description: string;
    impact: 'high' | 'medium' | 'low';
    priority: number;
  }>;
  trends: {
    orderTrend: 'increasing' | 'decreasing' | 'stable';
    revenueTrend: 'increasing' | 'decreasing' | 'stable';
    customerSatisfaction: 'improving' | 'declining' | 'stable';
  };
}

export interface PredictionData {
  timeBased: TimeBasedPrediction[];
  revenueOptimization: RevenueOptimization;
  waiterPerformance: WaiterPerformancePrediction[];
  overallTrends: {
    peakHours: string[];
    slowHours: string[];
    trendingItems: MenuItem[];
    decliningItems: MenuItem[];
  };
  trendingWaiters: TrendingWaiter[];
}

class PredictionService {
  private static instance: PredictionService;

  public static getInstance(): PredictionService {
    if (!PredictionService.instance) {
      PredictionService.instance = new PredictionService();
    }
    return PredictionService.instance;
  }

  // Analyze orders by time slots
  private analyzeTimeSlots(orders: Order[], menuItems: MenuItem[]): TimeBasedPrediction[] {
    const timeSlots = [
      { name: 'Breakfast', start: 7, end: 11, label: '7 AM - 11 AM' },
      { name: 'Lunch', start: 11, end: 14, label: '11 AM - 2 PM' },
      { name: 'Afternoon', start: 14, end: 17, label: '2 PM - 5 PM' },
      { name: 'Dinner', start: 17, end: 21, label: '5 PM - 9 PM' },
      { name: 'Late Night', start: 21, end: 23, label: '9 PM - 11 PM' }
    ];

    return timeSlots.map(slot => {
      const slotOrders = orders.filter(order => {
        const hour = new Date(order.timestamp).getHours();
        return hour >= slot.start && hour < slot.end;
      });

      // Count item popularity in this time slot
      const itemCounts = new Map<number, number>();
      slotOrders.forEach(order => {
        order.items.forEach(item => {
          itemCounts.set(item.id, (itemCounts.get(item.id) || 0) + item.quantity);
        });
      });

      // Calculate popularity scores
      const popularItems = Array.from(itemCounts.entries())
        .map(([itemId, count]) => {
          const menuItem = menuItems.find(item => item.id === itemId);
          if (!menuItem) return null;

          const totalOrdersInSlot = slotOrders.length;
          const confidence = Math.min(95, (count / Math.max(totalOrdersInSlot, 1)) * 100);
          const expectedOrders = Math.round(count * 1.2); // 20% growth prediction

          let reason = '';
          if (confidence > 80) reason = `Very popular in ${slot.name} period`;
          else if (confidence > 60) reason = `Frequently ordered during ${slot.name}`;
          else if (confidence > 40) reason = `Moderately popular in ${slot.name}`;
          else reason = `Occasionally ordered during ${slot.name}`;

          return {
            item: menuItem,
            confidence: Math.round(confidence),
            reason,
            expectedOrders
          };
        })
        .filter(item => item !== null)
        .sort((a, b) => b!.confidence - a!.confidence)
        .slice(0, 5);

      return {
        timeSlot: slot.label,
        popularItems: popularItems as any[],
        totalExpectedOrders: Math.round(slotOrders.length * 1.15) // 15% growth prediction
      };
    });
  }

  // Analyze revenue optimization opportunities
  private analyzeRevenueOptimization(orders: Order[], menuItems: MenuItem[]): RevenueOptimization {
    // Find items frequently ordered together
    const itemPairs = new Map<string, number>();
    const itemMargins = new Map<number, number>();

    orders.forEach(order => {
      const itemIds = order.items.map(item => item.id).sort();
      for (let i = 0; i < itemIds.length; i++) {
        for (let j = i + 1; j < itemIds.length; j++) {
          const pair = `${itemIds[i]}-${itemIds[j]}`;
          itemPairs.set(pair, (itemPairs.get(pair) || 0) + 1);
        }
      }
    });

    // Calculate margins (assuming 60% margin for simplicity)
    menuItems.forEach(item => {
      itemMargins.set(item.id, item.price * 0.6);
    });

    // Generate upsell suggestions
    const upsellSuggestions = Array.from(itemPairs.entries())
      .filter(([pair, count]) => count >= 3) // Items ordered together at least 3 times
      .map(([pair, count]) => {
        const [itemId1, itemId2] = pair.split('-').map(Number);
        const item1 = menuItems.find(item => item.id === itemId1);
        const item2 = menuItems.find(item => item.id === itemId2);
        
        if (!item1 || !item2) return null;

        const margin1 = itemMargins.get(itemId1) || 0;
        const margin2 = itemMargins.get(itemId2) || 0;
        const marginIncrease = margin2 - margin1;

        return {
          baseItem: margin1 > margin2 ? item2 : item1,
          suggestedItem: margin1 > margin2 ? item1 : item2,
          marginIncrease: Math.abs(marginIncrease),
          confidence: Math.min(90, (count / orders.length) * 100),
          reason: `Frequently ordered together (${count} times)`
        };
      })
      .filter(item => item !== null)
      .slice(0, 5);

    // Generate bundle recommendations
    const bundleRecommendations = [
      {
        items: menuItems.filter(item => item.category === 'Premium Burgers').slice(0, 2),
        discount: 15,
        expectedRevenue: 2500,
        popularity: 85
      },
      {
        items: menuItems.filter(item => item.category === 'Beverages').slice(0, 3),
        discount: 10,
        expectedRevenue: 1800,
        popularity: 78
      }
    ].filter(bundle => bundle.items.length > 0);

    // Generate dynamic pricing suggestions
    const dynamicPricing = menuItems
      .map(item => {
        const itemOrders = orders.filter(order => 
          order.items.some(orderItem => orderItem.id === item.id)
        ).length;
        
        const demandLevel: 'low' | 'medium' | 'high' = itemOrders > orders.length * 0.3 ? 'high' : 
                           itemOrders > orders.length * 0.1 ? 'medium' : 'low';
        
        let suggestedPrice = item.price;
        let reason = '';
        
        if (demandLevel === 'high') {
          suggestedPrice = item.price * 1.1; // 10% increase
          reason = 'High demand - consider premium pricing';
        } else if (demandLevel === 'low') {
          suggestedPrice = item.price * 0.95; // 5% decrease
          reason = 'Low demand - consider promotional pricing';
        } else {
          reason = 'Stable demand - maintain current pricing';
        }

        return {
          item,
          currentPrice: item.price,
          suggestedPrice: Math.round(suggestedPrice),
          demandLevel,
          reason
        };
      })
      .filter(pricing => pricing.demandLevel !== 'medium')
      .slice(0, 5);

    return {
      upsellSuggestions: upsellSuggestions as any[],
      bundleRecommendations,
      dynamicPricing
    };
  }

  // Analyze trending waiters
  private analyzeTrendingWaiters(orders: Order[], waiters: any[]): TrendingWaiter[] {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const waiterStats = waiters.map(waiter => {
      const waiterOrders = orders.filter(order => order.waiterId === waiter.id);
      const recentOrders = waiterOrders.filter(order => new Date(order.timestamp) >= sevenDaysAgo);
      
      const totalRevenue = waiterOrders.reduce((sum, order) => sum + order.total, 0);
      const averageOrderValue = waiterOrders.length > 0 ? totalRevenue / waiterOrders.length : 0;
      
      // Calculate performance rating
      let performance: 'excellent' | 'good' | 'average' | 'needs_improvement';
      if (waiterOrders.length >= 50 && averageOrderValue >= 8000) {
        performance = 'excellent';
      } else if (waiterOrders.length >= 30 && averageOrderValue >= 6000) {
        performance = 'good';
      } else if (waiterOrders.length >= 15 && averageOrderValue >= 4000) {
        performance = 'average';
      } else {
        performance = 'needs_improvement';
      }

      // Calculate trend (comparing recent vs older orders)
      const olderOrders = waiterOrders.filter(order => new Date(order.timestamp) < sevenDaysAgo);
      const recentAvg = recentOrders.length > 0 ? recentOrders.reduce((sum, order) => sum + order.total, 0) / recentOrders.length : 0;
      const olderAvg = olderOrders.length > 0 ? olderOrders.reduce((sum, order) => sum + order.total, 0) / olderOrders.length : 0;
      
      let trend: 'up' | 'down' | 'stable';
      if (recentAvg > olderAvg * 1.1) {
        trend = 'up';
      } else if (recentAvg < olderAvg * 0.9) {
        trend = 'down';
      } else {
        trend = 'stable';
      }

      return {
        waiter: {
          id: waiter.id,
          name: waiter.name,
          avatar: waiter.avatar
        },
        totalOrders: waiterOrders.length,
        totalRevenue,
        averageOrderValue,
        performance,
        trend,
        recentActivity: recentOrders.length
      };
    });

    // Sort by total revenue and return top 5
    return waiterStats
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);
  }

  // Analyze overall trends
  private analyzeOverallTrends(orders: Order[], menuItems: MenuItem[]) {
    // Find peak and slow hours
    const hourlyOrders = new Array(24).fill(0);
    orders.forEach(order => {
      const hour = new Date(order.timestamp).getHours();
      hourlyOrders[hour]++;
    });

    const peakHours = hourlyOrders
      .map((count, hour) => ({ hour, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map(item => `${item.hour}:00`);

    const slowHours = hourlyOrders
      .map((count, hour) => ({ hour, count }))
      .sort((a, b) => a.count - b.count)
      .slice(0, 3)
      .map(item => `${item.hour}:00`);

    // Find trending and declining items
    const itemCounts = new Map<number, number>();
    orders.forEach(order => {
      order.items.forEach(item => {
        itemCounts.set(item.id, (itemCounts.get(item.id) || 0) + item.quantity);
      });
    });

    const trendingItems = Array.from(itemCounts.entries())
      .map(([itemId, count]) => ({
        item: menuItems.find(item => item.id === itemId),
        count
      }))
      .filter(item => item.item !== undefined)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map(item => item.item!);

    const decliningItems = Array.from(itemCounts.entries())
      .map(([itemId, count]) => ({
        item: menuItems.find(item => item.id === itemId),
        count
      }))
      .filter(item => item.item !== undefined)
      .sort((a, b) => a.count - b.count)
      .slice(0, 3)
      .map(item => item.item!);

    return {
      peakHours,
      slowHours,
      trendingItems,
      decliningItems
    };
  }

  // Analyze waiter performance predictions
  private analyzeWaiterPerformance(orders: Order[], waiters: any[]): WaiterPerformancePrediction[] {
    const now = new Date();
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    return waiters.filter(waiter => waiter.role === 'waiter').map(waiter => {
      const waiterOrders = orders.filter(order => 
        order.waiterId === waiter.id && 
        new Date(order.timestamp) >= last30Days
      );

      const recentOrders = orders.filter(order => 
        order.waiterId === waiter.id && 
        new Date(order.timestamp) >= last7Days
      );

      const totalRevenue = waiterOrders.reduce((sum, order) => sum + order.total, 0);
      const averageOrderValue = waiterOrders.length > 0 ? totalRevenue / waiterOrders.length : 0;

      // Calculate trends
      const firstHalf = waiterOrders.filter(order => 
        new Date(order.timestamp) < new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000)
      );
      const secondHalf = waiterOrders.filter(order => 
        new Date(order.timestamp) >= new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000)
      );

      const firstHalfAvg = firstHalf.length > 0 ? firstHalf.reduce((sum, order) => sum + order.total, 0) / firstHalf.length : 0;
      const secondHalfAvg = secondHalf.length > 0 ? secondHalf.reduce((sum, order) => sum + order.total, 0) / secondHalf.length : 0;

      const orderTrend: 'increasing' | 'decreasing' | 'stable' = secondHalf.length > firstHalf.length * 1.1 ? 'increasing' : 
                        secondHalf.length < firstHalf.length * 0.9 ? 'decreasing' : 'stable';
      
      const revenueTrend: 'increasing' | 'decreasing' | 'stable' = secondHalfAvg > firstHalfAvg * 1.1 ? 'increasing' : 
                          secondHalfAvg < firstHalfAvg * 0.9 ? 'decreasing' : 'stable';

      // Generate predictions for next 30 days
      const dailyAverage = waiterOrders.length / 30;
      const expectedOrders = Math.round(dailyAverage * 30);
      const expectedRevenue = Math.round(averageOrderValue * expectedOrders);
      const confidence = waiterOrders.length > 10 ? 0.85 : waiterOrders.length > 5 ? 0.7 : 0.5;

      // Generate recommendations
      const recommendations = [];
      
      if (averageOrderValue < 30) {
        recommendations.push({
          type: 'upsell' as const,
          title: 'Improve Upselling',
          description: 'Focus on suggesting appetizers and desserts to increase average order value',
          impact: 'high' as const,
          priority: 1
        });
      }

      if (waiterOrders.length < 20) {
        recommendations.push({
          type: 'efficiency' as const,
          title: 'Increase Service Speed',
          description: 'Work on reducing order processing time to serve more customers',
          impact: 'medium' as const,
          priority: 2
        });
      }

      if (revenueTrend === 'decreasing') {
        recommendations.push({
          type: 'training' as const,
          title: 'Customer Service Training',
          description: 'Refresh customer service skills to improve customer satisfaction',
          impact: 'high' as const,
          priority: 1
        });
      }

      if (recentOrders.length < 5) {
        recommendations.push({
          type: 'schedule' as const,
          title: 'Optimize Schedule',
          description: 'Consider adjusting work schedule to busier periods',
          impact: 'medium' as const,
          priority: 3
        });
      }

      return {
        waiter: {
          id: waiter.id,
          name: waiter.name,
          avatar: waiter.avatar
        },
        currentPerformance: {
          orders: waiterOrders.length,
          revenue: totalRevenue,
          averageOrderValue,
          rating: waiter.rating || 4.0
        },
        predictedPerformance: {
          expectedOrders,
          expectedRevenue,
          confidence,
          timeframe: 'Next 30 days'
        },
        recommendations: recommendations.slice(0, 3), // Limit to top 3
        trends: {
          orderTrend,
          revenueTrend,
          customerSatisfaction: (revenueTrend === 'increasing' ? 'improving' : 
                               revenueTrend === 'decreasing' ? 'declining' : 'stable') as 'improving' | 'declining' | 'stable'
        }
      };
    }).sort((a, b) => b.currentPerformance.revenue - a.currentPerformance.revenue)
    .map((waiter, index) => ({
      ...waiter,
      rank: index + 1
    }));
  }

  // Main prediction method
  public generatePredictions(orders: Order[], menuItems: MenuItem[], waiters: any[] = []): PredictionData {
    return {
      timeBased: this.analyzeTimeSlots(orders, menuItems),
      revenueOptimization: this.analyzeRevenueOptimization(orders, menuItems),
      waiterPerformance: this.analyzeWaiterPerformance(orders, waiters),
      overallTrends: this.analyzeOverallTrends(orders, menuItems),
      trendingWaiters: this.analyzeTrendingWaiters(orders, waiters)
    };
  }

  // Get current time slot
  public getCurrentTimeSlot(): string {
    const hour = new Date().getHours();
    if (hour >= 7 && hour < 11) return 'Breakfast';
    if (hour >= 11 && hour < 14) return 'Lunch';
    if (hour >= 14 && hour < 17) return 'Afternoon';
    if (hour >= 17 && hour < 21) return 'Dinner';
    if (hour >= 21 && hour < 23) return 'Late Night';
    return 'Off Hours';
  }

  // Get predictions for current time
  public getCurrentTimePredictions(predictions: PredictionData) {
    const currentSlot = this.getCurrentTimeSlot();
    return predictions.timeBased.find(slot => 
      slot.timeSlot.includes(currentSlot.split(' ')[0])
    );
  }
}

export default PredictionService;