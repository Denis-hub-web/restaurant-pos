import { demoMenu, demoStock, DemoMenuItem } from '../pages/demo/demoData';
import { MOCK_USERS } from './mockCredentials';
import { buildDailySheetRecords, buildTerminalSessionItems } from './mockDailySheetData';
import {
  buildProductSalesHistory,
  ProductSaleRecord,
  sessionItemsToProductSales
} from './mockProductSalesHistory';

export type MockTable = {
  id: number;
  table_number: number;
  waiter_id: number;
  status: 'available' | 'occupied' | 'billed';
  openedAt: string | null;
};

export type MockSessionItem = {
  id: number;
  table_id: number;
  item_id: number;
  item_name: string;
  qty: number;
  price: number;
  total_line: number;
  action_type: 'order' | 'kitchen_print' | 'bill_print';
  terminal_role: 'REGULAR' | 'VIP' | 'KITCHEN';
  waiter_id: number;
  waiter_name: string;
  timestamp: string;
  collected?: number;
  collected_by?: string | null;
  collected_at?: string | null;
};

export type MockStoreItem = {
  id: number;
  name: string;
  category: string;
  purchase_price: number;
  current_stock: number;
};

export type MockCustomStockGroup = {
  id: number;
  name: string;
  items: Array<{ id: number; item_id: number | null; item_name: string }>;
};

export type MockFootballOverride = {
  id: number;
  item_name: string;
  terminal_role: string;
  override_price: number;
};

export type MockState = {
  nextTableId: number;
  nextItemId: number;
  nextStoreId: number;
  nextGroupId: number;
  nextOverrideId: number;
  masterLocked: boolean;
  footballEnabled: boolean;
  tables: MockTable[];
  sessionItems: MockSessionItem[];
  storeItems: MockStoreItem[];
  customStockGroups: MockCustomStockGroup[];
  footballOverrides: MockFootballOverride[];
  waiters: typeof MOCK_USERS;
  productSalesHistory: ProductSaleRecord[];
};

export const nowStamp = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export const terminalItems = (role: 'REGULAR' | 'VIP' | 'KITCHEN') =>
  demoMenu
    .filter((item) => item.terminal === 'BOTH' || item.terminal === role || item.terminal === 'KITCHEN')
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      current_stock: item.stockTracked ? 50 : undefined,
      is_available: 1,
      sell_price: role === 'VIP' && item.category !== 'Food' ? item.price + 1000 : item.price,
      sell_price_regular: item.price,
      sell_price_vip: item.price + 1000,
      purchase_price: Math.round(item.price * 0.55),
      requires_kitchen: item.terminal === 'KITCHEN' || item.category === 'Food' ? 1 : 0
    }));

export const stockSummary = () => ({
  success: true,
  bar: demoStock.map((item, index) => {
    const totalReg = item.regularOpen + item.regularTransferred;
    const totalVip = item.vipOpen + item.vipTransferred;
    const revenueReg = item.regularSold * item.regularPrice;
    const revenueVip = item.vipSold * item.vipPrice;
    return {
      store_item_id: index + 1,
      regular_item_id: index + 1,
      vip_item_id: index + 100,
      item_name: item.name,
      reg_is_available: 1,
      vip_is_available: 1,
      store_qty: item.store,
      buying_price: item.buyPrice,
      open_reg: item.regularOpen,
      open_vip: item.vipOpen,
      transfer_reg: item.regularTransferred,
      transfer_vip: item.vipTransferred,
      exchange_reg: 0,
      exchange_vip: 0,
      total_reg_qty: totalReg,
      total_vip_qty: totalVip,
      sold_reg: item.regularSold,
      sold_vip: item.vipSold,
      price_reg: item.regularPrice,
      price_vip: item.vipPrice,
      amount_reg: revenueReg,
      amount_vip: revenueVip,
      cost_reg: item.regularSold * item.buyPrice,
      cost_vip: item.vipSold * item.buyPrice,
      revenue_reg: revenueReg,
      revenue_vip: revenueVip,
      profit_reg: revenueReg - item.regularSold * item.buyPrice,
      profit_vip: revenueVip - item.vipSold * item.buyPrice,
      trend: 'up',
      remaining_reg: totalReg - item.regularSold,
      remaining_vip: totalVip - item.vipSold
    };
  }),
  kitchen: terminalItems('KITCHEN')
    .filter((item) => item.category === 'Food')
    .map((item) => ({
      id: item.id,
      item_name: item.name,
      purchase_price: item.purchase_price,
      price_regular: item.sell_price_regular,
      price_vip: item.sell_price_vip,
      is_available: 1,
      sold_reg: 8,
      sold_vip: 5,
      amount_reg: 8 * item.sell_price_regular,
      amount_vip: 5 * item.sell_price_vip,
      cost_reg: 8 * item.purchase_price,
      cost_vip: 5 * item.purchase_price,
      profit_reg: 8 * (item.sell_price_regular - item.purchase_price),
      profit_vip: 5 * (item.sell_price_vip - item.purchase_price),
      sold: 13,
      amount: 8 * item.sell_price_regular + 5 * item.sell_price_vip,
      cost: 13 * item.purchase_price,
      profit: 8 * (item.sell_price_regular - item.purchase_price) + 5 * (item.sell_price_vip - item.purchase_price),
      trend: 'up'
    }))
});

export const inventoryForTerminal = (terminal: string) => {
  const role = terminal.toUpperCase();
  return terminalItems(role as 'REGULAR' | 'VIP' | 'KITCHEN')
    .filter((item) => item.current_stock !== undefined || item.category === 'Food')
    .map((item, idx) => ({
      id: item.id + (role === 'VIP' ? 100 : 0),
      name: item.name,
      category: item.category === 'Food' ? 'FOOD' : item.category.toUpperCase(),
      purchase_price: item.purchase_price,
      sell_price: item.sell_price,
      current_stock: item.current_stock ?? 999,
      opening_stock: item.current_stock ?? 999
    }));
};

export const createInitialMockState = (): MockState => {
  const stamp = nowStamp();
  const dailySheet = buildDailySheetRecords();
  const terminalOrders = buildTerminalSessionItems(stamp);

  return {
  nextTableId: 7,
  nextItemId: 200,
  nextStoreId: demoStock.length + 1,
  nextGroupId: 3,
  nextOverrideId: 2,
  masterLocked: false,
  footballEnabled: false,
  waiters: [...MOCK_USERS],
  storeItems: demoStock.map((item, index) => ({
    id: index + 1,
    name: item.name,
    category: 'BEER',
    purchase_price: item.buyPrice,
    current_stock: item.store
  })),
  customStockGroups: [
    {
      id: 1,
      name: 'Premium Spirits',
      items: [
        { id: 1, item_id: 4, item_name: 'Jack Daniel Shot' },
        { id: 2, item_id: 5, item_name: 'Black Label Double' }
      ]
    },
    {
      id: 2,
      name: 'Beer Favourites',
      items: [
        { id: 3, item_id: 1, item_name: 'Serengeti Lager' },
        { id: 4, item_id: 2, item_name: 'Kilimanjaro Beer' }
      ]
    }
  ],
  footballOverrides: [
    { id: 1, item_name: 'Serengeti Lager', terminal_role: 'REGULAR', override_price: 3500 }
  ],
  tables: [
    { id: 1, table_number: 1, waiter_id: 3, status: 'available', openedAt: null },
    { id: 2, table_number: 2, waiter_id: 3, status: 'occupied', openedAt: nowStamp() },
    { id: 3, table_number: 3, waiter_id: 4, status: 'billed', openedAt: nowStamp() },
    { id: 4, table_number: 4, waiter_id: 3, status: 'occupied', openedAt: nowStamp() },
    { id: 5, table_number: 5, waiter_id: 5, status: 'available', openedAt: null },
    { id: 6, table_number: 6, waiter_id: 5, status: 'available', openedAt: null }
  ],
  sessionItems: [...terminalOrders, ...dailySheet],
  productSalesHistory: buildProductSalesHistory(5000)
  };
};

export const getAllProductSales = (state: MockState): ProductSaleRecord[] => {
  const live = sessionItemsToProductSales(state.sessionItems);
  const seen = new Set(state.productSalesHistory.map((r) => r.id));
  const merged = [...state.productSalesHistory];
  live.forEach((r) => {
    if (!seen.has(r.id)) merged.push(r);
  });
  return merged;
};

export const dailySheetRecords = (state: MockState) =>
  state.sessionItems.map((item) => ({
    id: item.id,
    timestamp: item.timestamp,
    table_id: item.table_id,
    waiter_id: item.waiter_id,
    waiter_name: item.waiter_name,
    terminal_role: item.terminal_role,
    action_type: item.action_type,
    item_id: item.item_id,
    item_name: item.item_name,
    qty: item.qty,
    price: item.price,
    total_line: item.total_line,
    collected: item.collected || 0,
    collected_by: item.collected_by || null,
    collected_at: item.collected_at || null
  }));

export const cashierStats = (state: MockState) => {
  const bills = state.sessionItems.filter((i) => i.action_type === 'kitchen_print');
  const totalRevenue = bills.reduce((s, i) => s + i.total_line, 0);
  const collected = bills.filter((i) => i.collected);
  const collectedRevenue = collected.reduce((s, i) => s + i.total_line, 0);
  return {
    total_bills: bills.length,
    total_revenue: totalRevenue,
    collected_revenue: collectedRevenue,
    collected_bills: collected.length,
    pending_bills: bills.length - collected.length
  };
};

export const revenueReportData = (days = 14) => {
  const data = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const orders = 12 + Math.floor(Math.random() * 18);
    const revenue = orders * (8000 + Math.floor(Math.random() * 4000));
    data.push({
      period: d.toISOString().split('T')[0],
      orders,
      revenue
    });
  }
  return data;
};

export const terminalPerformanceData = () => [
  { terminal_role: 'REGULAR', total_orders: 48, total_revenue: 384000, revenue_percentage: 42 },
  { terminal_role: 'VIP', total_orders: 31, total_revenue: 528000, revenue_percentage: 38 },
  { terminal_role: 'KITCHEN', total_orders: 56, total_revenue: 312000, revenue_percentage: 20 }
];

export type { DemoMenuItem };
