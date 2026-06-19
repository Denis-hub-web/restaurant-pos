export type DemoTerminal = 'REGULAR' | 'VIP' | 'KITCHEN';
export type DemoOrderStatus = 'new' | 'kitchen' | 'ready' | 'billed' | 'collected';

export interface DemoMenuItem {
  id: number;
  name: string;
  category: 'Food' | 'Beer' | 'Spirit' | 'Soft Drink';
  terminal: 'REGULAR' | 'VIP' | 'BOTH' | 'KITCHEN';
  price: number;
  prep: number;
  stockTracked: boolean;
}

export interface DemoOrder {
  id: number;
  table: string;
  waiter: string;
  terminal: 'REGULAR' | 'VIP';
  status: DemoOrderStatus;
  createdAt: string;
  items: Array<{ itemId: number; qty: number }>;
}

export interface DemoStockItem {
  name: string;
  store: number;
  regularOpen: number;
  vipOpen: number;
  regularTransferred: number;
  vipTransferred: number;
  regularSold: number;
  vipSold: number;
  buyPrice: number;
  regularPrice: number;
  vipPrice: number;
  lowAt: number;
}

export const demoWaiters = ['Asha', 'Brian', 'Neema', 'Kelvin', 'Mariam'];

export const demoMenu: DemoMenuItem[] = [
  { id: 1, name: 'Serengeti Lager', category: 'Beer', terminal: 'BOTH', price: 4000, prep: 1, stockTracked: true },
  { id: 2, name: 'Kilimanjaro Beer', category: 'Beer', terminal: 'BOTH', price: 4000, prep: 1, stockTracked: true },
  { id: 3, name: 'Heineken', category: 'Beer', terminal: 'BOTH', price: 6000, prep: 1, stockTracked: true },
  { id: 4, name: 'Jack Daniel Shot', category: 'Spirit', terminal: 'VIP', price: 12000, prep: 1, stockTracked: true },
  { id: 5, name: 'Black Label Double', category: 'Spirit', terminal: 'VIP', price: 18000, prep: 1, stockTracked: true },
  { id: 6, name: 'Soda', category: 'Soft Drink', terminal: 'BOTH', price: 2000, prep: 1, stockTracked: true },
  { id: 7, name: 'Chips Mayai', category: 'Food', terminal: 'KITCHEN', price: 7000, prep: 12, stockTracked: false },
  { id: 8, name: 'Chicken Mishkaki', category: 'Food', terminal: 'KITCHEN', price: 10000, prep: 14, stockTracked: false },
  { id: 9, name: 'Nyama Choma', category: 'Food', terminal: 'KITCHEN', price: 16000, prep: 24, stockTracked: false },
  { id: 10, name: 'Fish Fillet', category: 'Food', terminal: 'KITCHEN', price: 18000, prep: 18, stockTracked: false }
];

export const initialDemoOrders: DemoOrder[] = [
  {
    id: 1001,
    table: 'Regular 3',
    waiter: 'Asha',
    terminal: 'REGULAR',
    status: 'kitchen',
    createdAt: '20:14',
    items: [
      { itemId: 1, qty: 4 },
      { itemId: 7, qty: 2 },
      { itemId: 8, qty: 1 }
    ]
  },
  {
    id: 1002,
    table: 'VIP 2',
    waiter: 'Brian',
    terminal: 'VIP',
    status: 'billed',
    createdAt: '20:28',
    items: [
      { itemId: 4, qty: 4 },
      { itemId: 5, qty: 2 },
      { itemId: 10, qty: 2 }
    ]
  },
  {
    id: 1003,
    table: 'Regular 7',
    waiter: 'Neema',
    terminal: 'REGULAR',
    status: 'new',
    createdAt: '20:36',
    items: [
      { itemId: 2, qty: 3 },
      { itemId: 6, qty: 2 },
      { itemId: 9, qty: 1 }
    ]
  },
  {
    id: 1004,
    table: 'VIP 4',
    waiter: 'Kelvin',
    terminal: 'VIP',
    status: 'collected',
    createdAt: '19:52',
    items: [
      { itemId: 3, qty: 6 },
      { itemId: 4, qty: 3 },
      { itemId: 8, qty: 3 }
    ]
  }
];

export const demoStock: DemoStockItem[] = [
  {
    name: 'Serengeti Lager',
    store: 84,
    regularOpen: 42,
    vipOpen: 18,
    regularTransferred: 24,
    vipTransferred: 12,
    regularSold: 31,
    vipSold: 10,
    buyPrice: 2600,
    regularPrice: 4000,
    vipPrice: 5000,
    lowAt: 12
  },
  {
    name: 'Kilimanjaro Beer',
    store: 36,
    regularOpen: 30,
    vipOpen: 14,
    regularTransferred: 12,
    vipTransferred: 8,
    regularSold: 29,
    vipSold: 13,
    buyPrice: 2500,
    regularPrice: 4000,
    vipPrice: 5000,
    lowAt: 10
  },
  {
    name: 'Heineken',
    store: 19,
    regularOpen: 18,
    vipOpen: 22,
    regularTransferred: 10,
    vipTransferred: 16,
    regularSold: 16,
    vipSold: 24,
    buyPrice: 3800,
    regularPrice: 6000,
    vipPrice: 7000,
    lowAt: 12
  },
  {
    name: 'Jack Daniel Shot',
    store: 11,
    regularOpen: 0,
    vipOpen: 30,
    regularTransferred: 0,
    vipTransferred: 10,
    regularSold: 0,
    vipSold: 28,
    buyPrice: 7600,
    regularPrice: 0,
    vipPrice: 12000,
    lowAt: 10
  }
];

export const demoTables = [
  { name: 'Regular 1', status: 'Available', waiter: '-' },
  { name: 'Regular 3', status: 'Kitchen', waiter: 'Asha' },
  { name: 'Regular 7', status: 'Ordering', waiter: 'Neema' },
  { name: 'VIP 2', status: 'Billed', waiter: 'Brian' },
  { name: 'VIP 4', status: 'Collected', waiter: 'Kelvin' },
  { name: 'VIP 6', status: 'Reserved', waiter: 'Mariam' }
];
