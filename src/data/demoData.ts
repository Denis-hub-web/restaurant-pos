// Demo Data for Premium Restaurant POS System
// This file contains all the sample data used in the system

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
  description: string;
  isAvailable: boolean;
  popularity: number;
  preparationTime: number;
  allergens: string[];
  nutritionalInfo: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export interface Waiter {
  id: string;
  name: string;
  avatar: string;
  isActive: boolean;
  totalSales: number;
  ordersCount: number;
  rating: number;
  joinDate: Date;
  specializations: string[];
  performance: {
    averageOrderValue: number;
    customerSatisfaction: number;
    upsellingRate: number;
  };
}

export interface OrderItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  waiterId: string;
  timestamp: Date;
  specialInstructions?: string;
}

export interface Order {
  id: string;
  items: OrderItem[];
  waiterId: string;
  tableNumber?: number;
  status: 'pending' | 'preparing' | 'ready' | 'completed';
  total: number;
  timestamp: Date;
  completedAt?: Date;
  customerNotes?: string;
  paymentMethod?: string;
}

export interface SalesData {
  date: Date;
  totalSales: number;
  orderCount: number;
  averageOrderValue: number;
  topSellingItems: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  waiterPerformance: Array<{
    waiterId: string;
    waiterName: string;
    sales: number;
    orders: number;
  }>;
}

// Premium Menu Items
export const demoMenuItems: MenuItem[] = [
  {
    id: 1,
    name: 'Wagyu Beef Burger',
    price: 24.99,
    category: 'Premium Burgers',
    description: 'Premium Japanese Wagyu beef with aged cheddar, caramelized onions, and truffle aioli on a brioche bun',
    isAvailable: true,
    popularity: 95,
    preparationTime: 15,
    allergens: ['Dairy', 'Gluten', 'Soy'],
    nutritionalInfo: { calories: 650, protein: 35, carbs: 45, fat: 28 }
  },
  {
    id: 2,
    name: 'Truffle Mushroom Risotto',
    price: 18.99,
    category: 'Italian',
    description: 'Creamy Arborio rice risotto with black truffle, wild mushrooms, and aged Parmesan',
    isAvailable: true,
    popularity: 88,
    preparationTime: 20,
    allergens: ['Dairy', 'Gluten'],
    nutritionalInfo: { calories: 420, protein: 12, carbs: 58, fat: 18 }
  },
  {
    id: 3,
    name: 'Lobster Thermidor',
    price: 42.99,
    category: 'Seafood',
    description: 'Classic French lobster dish with cognac cream sauce, Dijon mustard, and Gruyère cheese',
    isAvailable: true,
    popularity: 92,
    preparationTime: 25,
    allergens: ['Dairy', 'Shellfish', 'Gluten'],
    nutritionalInfo: { calories: 580, protein: 28, carbs: 8, fat: 42 }
  },
  {
    id: 4,
    name: 'Duck Confit',
    price: 28.99,
    category: 'French',
    description: 'Slow-cooked duck leg with crispy skin, red wine reduction, and roasted fingerling potatoes',
    isAvailable: true,
    popularity: 85,
    preparationTime: 18,
    allergens: [],
    nutritionalInfo: { calories: 520, protein: 32, carbs: 15, fat: 38 }
  },
  {
    id: 5,
    name: 'Wagyu Ribeye Steak',
    price: 89.99,
    category: 'Steaks',
    description: 'Grade A5 Japanese Wagyu ribeye, 12oz, served with roasted garlic butter and seasonal vegetables',
    isAvailable: true,
    popularity: 98,
    preparationTime: 22,
    allergens: [],
    nutritionalInfo: { calories: 780, protein: 45, carbs: 8, fat: 65 }
  },
  {
    id: 6,
    name: 'Truffle Fries',
    price: 12.99,
    category: 'Sides',
    description: 'Hand-cut Yukon Gold fries with black truffle oil, aged Parmesan, and fresh herbs',
    isAvailable: true,
    popularity: 78,
    preparationTime: 8,
    allergens: ['Dairy'],
    nutritionalInfo: { calories: 320, protein: 6, carbs: 38, fat: 16 }
  },
  {
    id: 7,
    name: 'Chocolate Soufflé',
    price: 16.99,
    category: 'Desserts',
    description: 'Warm chocolate soufflé with vanilla bean ice cream and dark chocolate sauce',
    isAvailable: true,
    popularity: 82,
    preparationTime: 12,
    allergens: ['Dairy', 'Eggs', 'Gluten'],
    nutritionalInfo: { calories: 380, protein: 8, carbs: 45, fat: 18 }
  },
  {
    id: 8,
    name: 'Dom Pérignon',
    price: 299.99,
    category: 'Beverages',
    description: 'Vintage champagne, 750ml, served in crystal flutes with fresh berries',
    isAvailable: true,
    popularity: 75,
    preparationTime: 2,
    allergens: ['Sulfites'],
    nutritionalInfo: { calories: 120, protein: 0, carbs: 3, fat: 0 }
  },
  {
    id: 9,
    name: 'Foie Gras Torchon',
    price: 34.99,
    category: 'Appetizers',
    description: 'Silky smooth foie gras torchon with brioche toast, fig compote, and aged balsamic',
    isAvailable: true,
    popularity: 87,
    preparationTime: 10,
    allergens: ['Dairy', 'Gluten'],
    nutritionalInfo: { calories: 280, protein: 6, carbs: 12, fat: 24 }
  },
  {
    id: 10,
    name: 'Saffron Risotto',
    price: 22.99,
    category: 'Italian',
    description: 'Creamy saffron risotto with seared scallops, asparagus, and aged Pecorino',
    isAvailable: true,
    popularity: 83,
    preparationTime: 18,
    allergens: ['Dairy', 'Gluten', 'Shellfish'],
    nutritionalInfo: { calories: 480, protein: 18, carbs: 62, fat: 20 }
  }
];

// Waiter Profiles
export const demoWaiters: Waiter[] = [
  {
    id: 'w1',
    name: 'Sarah Johnson',
    avatar: '👩‍💼',
    isActive: true,
    totalSales: 2847.50,
    ordersCount: 45,
    rating: 4.8,
    joinDate: new Date('2023-01-15'),
    specializations: ['Fine Dining', 'Wine Service', 'Customer Relations'],
    performance: {
      averageOrderValue: 63.28,
      customerSatisfaction: 4.8,
      upsellingRate: 0.23
    }
  },
  {
    id: 'w2',
    name: 'Michael Chen',
    avatar: '👨‍💼',
    isActive: true,
    totalSales: 3120.75,
    ordersCount: 52,
    rating: 4.9,
    joinDate: new Date('2022-08-22'),
    specializations: ['Premium Service', 'Table Management', 'Menu Knowledge'],
    performance: {
      averageOrderValue: 60.01,
      customerSatisfaction: 4.9,
      upsellingRate: 0.28
    }
  },
  {
    id: 'w3',
    name: 'Emily Rodriguez',
    avatar: '👩‍💼',
    isActive: false,
    totalSales: 1890.25,
    ordersCount: 31,
    rating: 4.6,
    joinDate: new Date('2023-03-10'),
    specializations: ['Event Planning', 'Group Service', 'Special Occasions'],
    performance: {
      averageOrderValue: 60.98,
      customerSatisfaction: 4.6,
      upsellingRate: 0.19
    }
  },
  {
    id: 'w4',
    name: 'David Thompson',
    avatar: '👨‍💼',
    isActive: true,
    totalSales: 2560.00,
    ordersCount: 38,
    rating: 4.7,
    joinDate: new Date('2022-11-05'),
    specializations: ['Wine Pairing', 'Table Service', 'Customer Retention'],
    performance: {
      averageOrderValue: 67.37,
      customerSatisfaction: 4.7,
      upsellingRate: 0.25
    }
  },
  {
    id: 'w5',
    name: 'Lisa Wang',
    avatar: '👩‍💼',
    isActive: true,
    totalSales: 2980.50,
    ordersCount: 49,
    rating: 4.9,
    joinDate: new Date('2022-06-18'),
    specializations: ['VIP Service', 'International Cuisine', 'Allergen Management'],
    performance: {
      averageOrderValue: 60.83,
      customerSatisfaction: 4.9,
      upsellingRate: 0.26
    }
  }
];

// Sample Orders for Analytics
export const sampleOrders: Order[] = [
  {
    id: 'order_001',
    items: [
      { id: 5, name: 'Wagyu Ribeye Steak', price: 89.99, quantity: 1, waiterId: 'w1', timestamp: new Date('2024-01-15T19:30:00') },
      { id: 6, name: 'Truffle Fries', price: 12.99, quantity: 1, waiterId: 'w1', timestamp: new Date('2024-01-15T19:30:00') },
      { id: 8, name: 'Dom Pérignon', price: 299.99, quantity: 1, waiterId: 'w1', timestamp: new Date('2024-01-15T19:30:00') }
    ],
    waiterId: 'w1',
    tableNumber: 12,
    status: 'completed',
    total: 402.97,
    timestamp: new Date('2024-01-15T19:30:00'),
    completedAt: new Date('2024-01-15T21:15:00'),
    customerNotes: 'Anniversary celebration - extra special attention needed'
  },
  {
    id: 'order_002',
    items: [
      { id: 1, name: 'Wagyu Beef Burger', price: 24.99, quantity: 2, waiterId: 'w2', timestamp: new Date('2024-01-15T20:15:00') },
      { id: 6, name: 'Truffle Fries', price: 12.99, quantity: 2, waiterId: 'w2', timestamp: new Date('2024-01-15T20:15:00') }
    ],
    waiterId: 'w2',
    tableNumber: 8,
    status: 'completed',
    total: 75.96,
    timestamp: new Date('2024-01-15T20:15:00'),
    completedAt: new Date('2024-01-15T21:00:00')
  },
  {
    id: 'order_003',
    items: [
      { id: 3, name: 'Lobster Thermidor', price: 42.99, quantity: 1, waiterId: 'w4', timestamp: new Date('2024-01-15T18:45:00') },
      { id: 2, name: 'Truffle Mushroom Risotto', price: 18.99, quantity: 1, waiterId: 'w4', timestamp: new Date('2024-01-15T18:45:00') },
      { id: 7, name: 'Chocolate Soufflé', price: 16.99, quantity: 1, waiterId: 'w4', timestamp: new Date('2024-01-15T18:45:00') }
    ],
    waiterId: 'w4',
    tableNumber: 15,
    status: 'completed',
    total: 78.97,
    timestamp: new Date('2024-01-15T18:45:00'),
    completedAt: new Date('2024-01-15T20:30:00')
  }
];

// Categories
export const categories = [
  'All',
  'Premium Burgers',
  'Italian',
  'Seafood',
  'French',
  'Steaks',
  'Sides',
  'Desserts',
  'Beverages',
  'Appetizers'
];

// Sales Analytics Data
export const generateSalesData = (days: number = 30): SalesData[] => {
  const data: SalesData[] = [];
  const today = new Date();
  
  for (let i = 0; i < days; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    
    const dailySales = Math.floor(Math.random() * 2000) + 500;
    const orderCount = Math.floor(Math.random() * 25) + 5;
    const averageOrderValue = dailySales / orderCount;
    
    data.push({
      date,
      totalSales: dailySales,
      orderCount,
      averageOrderValue,
      topSellingItems: demoMenuItems
        .sort(() => 0.5 - Math.random())
        .slice(0, 3)
        .map(item => ({
          name: item.name,
          quantity: Math.floor(Math.random() * 10) + 1,
          revenue: item.price * (Math.floor(Math.random() * 10) + 1)
        })),
      waiterPerformance: demoWaiters
        .filter(w => w.isActive)
        .map(waiter => ({
          waiterId: waiter.id,
          waiterName: waiter.name,
          sales: Math.floor(Math.random() * 500) + 100,
          orders: Math.floor(Math.random() * 8) + 1
        }))
    });
  }
  
  return data.reverse();
};

// Export all data
export default {
  demoMenuItems,
  demoWaiters,
  sampleOrders,
  categories,
  generateSalesData
};






