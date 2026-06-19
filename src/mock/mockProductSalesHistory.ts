import { demoMenu } from '../pages/demo/demoData';
import { getBusinessDateFromTimestamp } from './mockDailySheetData';

export type ProductSaleRecord = {
  id: number;
  timestamp: string;
  item_id: number;
  item_name: string;
  category: string;
  qty: number;
  price: number;
  total_line: number;
  terminal_role: 'REGULAR' | 'VIP' | 'KITCHEN';
  waiter_name: string;
};

const CATEGORY_MAP: Record<number, string> = Object.fromEntries(
  demoMenu.map((item) => [item.id, item.category])
);

const TERMINAL_FOR_ITEM = (itemId: number): 'REGULAR' | 'VIP' | 'KITCHEN' => {
  const item = demoMenu.find((m) => m.id === itemId);
  if (!item) return 'REGULAR';
  if (item.terminal === 'KITCHEN' || item.category === 'Food') return 'KITCHEN';
  if (item.terminal === 'VIP') return 'VIP';
  return 'REGULAR';
};

const PRICE_FOR = (itemId: number, terminal: 'REGULAR' | 'VIP' | 'KITCHEN') => {
  const item = demoMenu.find((m) => m.id === itemId);
  if (!item) return 4000;
  if (terminal === 'VIP' && item.category !== 'Food') return item.price + 1000;
  return item.price;
};

/** Deterministic pseudo-random 0..1 from seed */
const seeded = (seed: number) => {
  const x = Math.sin(seed * 9999) * 10000;
  return x - Math.floor(x);
};

const WAITERS = ['Brian Okello', 'Neema Hassan', 'Kelvin Mboya', 'Asha Kimaro'];

/** ~90 days of product sales for analytics charts */
export const buildProductSalesHistory = (startId = 5000): ProductSaleRecord[] => {
  const records: ProductSaleRecord[] = [];
  let id = startId;
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');

  for (let daysAgo = 0; daysAgo < 90; daysAgo++) {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    // More sales on weekends, fewer on early weekdays
    const dayOfWeek = d.getDay();
    const weekendBoost = dayOfWeek === 5 || dayOfWeek === 6 ? 1.4 : dayOfWeek === 0 ? 1.2 : 1;
    const baseCount = Math.floor(4 + seeded(daysAgo * 7) * 8) * weekendBoost;

    for (let i = 0; i < baseCount; i++) {
      const itemIdx = Math.floor(seeded(daysAgo * 100 + i) * demoMenu.length);
      const item = demoMenu[itemIdx];
      const terminal = TERMINAL_FOR_ITEM(item.id);
      const hour = 17 + Math.floor(seeded(daysAgo * 50 + i * 3) * 6); // 17:00–22:59 peak
      const minute = Math.floor(seeded(daysAgo + i) * 60);
      const qty = 1 + Math.floor(seeded(i * 11 + daysAgo) * 4);
      const price = PRICE_FOR(item.id, terminal);

      records.push({
        id: id++,
        timestamp: `${dateStr} ${pad(hour)}:${pad(minute)}:00`,
        item_id: item.id,
        item_name: item.name,
        category: CATEGORY_MAP[item.id] || item.category,
        qty,
        price,
        total_line: qty * price,
        terminal_role: terminal,
        waiter_name: WAITERS[Math.floor(seeded(i + daysAgo) * WAITERS.length)]
      });
    }
  }

  return records;
};

export const sessionItemsToProductSales = (
  items: Array<{
    id: number;
    timestamp: string;
    item_id: number;
    item_name: string;
    qty: number;
    price: number;
    total_line: number;
    terminal_role: string;
    waiter_name: string;
    action_type: string;
  }>
): ProductSaleRecord[] =>
  items
    .filter((i) => i.action_type === 'kitchen_print')
    .map((i) => ({
      id: i.id,
      timestamp: i.timestamp,
      item_id: i.item_id,
      item_name: i.item_name,
      category: CATEGORY_MAP[i.item_id] || 'Other',
      qty: i.qty,
      price: i.price,
      total_line: i.total_line,
      terminal_role: (i.terminal_role as ProductSaleRecord['terminal_role']) || 'REGULAR',
      waiter_name: i.waiter_name
    }));

export type GroupBy = 'hour' | 'day' | 'week' | 'month';

export const periodKey = (timestamp: string, groupBy: GroupBy): string => {
  const normalized = timestamp.replace(' ', 'T');
  const d = new Date(normalized.length === 16 ? `${normalized}:00` : normalized);
  if (Number.isNaN(d.getTime())) return timestamp.slice(0, 10);

  const pad = (n: number) => String(n).padStart(2, '0');

  if (groupBy === 'hour') {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:00`;
  }
  if (groupBy === 'day') {
    return getBusinessDateFromTimestamp(timestamp);
  }
  if (groupBy === 'week') {
    const day = new Date(d);
    const diff = (day.getDay() + 6) % 7;
    day.setDate(day.getDate() - diff);
    return `Wk ${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export type ProductAnalyticsResult = {
  summary: {
    total_revenue: number;
    total_units: number;
    total_transactions: number;
    top_product: string;
    top_product_units: number;
    avg_ticket: number;
    unique_products: number;
  };
  timeline: Array<{ period: string; revenue: number; units: number; orders: number }>;
  topProducts: Array<{
    item_id: number;
    item_name: string;
    category: string;
    units: number;
    revenue: number;
    share_pct: number;
  }>;
  byCategory: Array<{ category: string; revenue: number; units: number; share_pct: number }>;
  byTerminal: Array<{ terminal_role: string; revenue: number; units: number; share_pct: number }>;
  hourlyHeatmap: Array<{ hour: number; label: string; revenue: number; units: number }>;
  products: Array<{ item_id: number; item_name: string; category: string }>;
};

export const computeProductAnalytics = (
  allSales: ProductSaleRecord[],
  opts: {
    startDate: string;
    endDate: string;
    groupBy: GroupBy;
    terminal?: string;
    productId?: number | null;
  }
): ProductAnalyticsResult => {
  const term = String(opts.terminal || 'ALL').toUpperCase();
  let filtered = allSales.filter((row) => {
    const biz = getBusinessDateFromTimestamp(row.timestamp);
    return biz >= opts.startDate && biz <= opts.endDate;
  });

  if (term !== 'ALL') {
    filtered = filtered.filter((r) => r.terminal_role === term);
  }
  if (opts.productId) {
    filtered = filtered.filter((r) => r.item_id === opts.productId);
  }

  const total_revenue = filtered.reduce((s, r) => s + r.total_line, 0);
  const total_units = filtered.reduce((s, r) => s + r.qty, 0);
  const total_transactions = filtered.length;

  const productMap = new Map<string, { item_id: number; item_name: string; category: string; units: number; revenue: number }>();
  filtered.forEach((r) => {
    const key = String(r.item_id);
    const existing = productMap.get(key) || {
      item_id: r.item_id,
      item_name: r.item_name,
      category: r.category,
      units: 0,
      revenue: 0
    };
    existing.units += r.qty;
    existing.revenue += r.total_line;
    productMap.set(key, existing);
  });

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 15)
    .map((p) => ({
      ...p,
      share_pct: total_revenue > 0 ? (p.revenue / total_revenue) * 100 : 0
    }));

  const top = topProducts[0];

  const timelineMap = new Map<string, { revenue: number; units: number; orders: number }>();
  filtered.forEach((r) => {
    const key = periodKey(r.timestamp, opts.groupBy);
    const existing = timelineMap.get(key) || { revenue: 0, units: 0, orders: 0 };
    existing.revenue += r.total_line;
    existing.units += r.qty;
    existing.orders += 1;
    timelineMap.set(key, existing);
  });

  const timeline = Array.from(timelineMap.entries())
    .map(([period, stats]) => ({ period, ...stats }))
    .sort((a, b) => a.period.localeCompare(b.period));

  const categoryMap = new Map<string, { revenue: number; units: number }>();
  filtered.forEach((r) => {
    const existing = categoryMap.get(r.category) || { revenue: 0, units: 0 };
    existing.revenue += r.total_line;
    existing.units += r.qty;
    categoryMap.set(r.category, existing);
  });

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      ...stats,
      share_pct: total_revenue > 0 ? (stats.revenue / total_revenue) * 100 : 0
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const terminalMap = new Map<string, { revenue: number; units: number }>();
  filtered.forEach((r) => {
    const existing = terminalMap.get(r.terminal_role) || { revenue: 0, units: 0 };
    existing.revenue += r.total_line;
    existing.units += r.qty;
    terminalMap.set(r.terminal_role, existing);
  });

  const byTerminal = Array.from(terminalMap.entries())
    .map(([terminal_role, stats]) => ({
      terminal_role,
      ...stats,
      share_pct: total_revenue > 0 ? (stats.revenue / total_revenue) * 100 : 0
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const hourMap = new Map<number, { revenue: number; units: number }>();
  for (let h = 0; h < 24; h++) hourMap.set(h, { revenue: 0, units: 0 });
  filtered.forEach((r) => {
    const hour = parseInt(r.timestamp.split(' ')[1]?.split(':')[0] || '0', 10);
    const existing = hourMap.get(hour) || { revenue: 0, units: 0 };
    existing.revenue += r.total_line;
    existing.units += r.qty;
    hourMap.set(hour, existing);
  });

  const hourlyHeatmap = Array.from(hourMap.entries())
    .map(([hour, stats]) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      ...stats
    }))
    .sort((a, b) => a.hour - b.hour);

  const products = Array.from(productMap.values())
    .map((p) => ({ item_id: p.item_id, item_name: p.item_name, category: p.category }))
    .sort((a, b) => a.item_name.localeCompare(b.item_name));

  return {
    summary: {
      total_revenue,
      total_units,
      total_transactions,
      top_product: top?.item_name || '—',
      top_product_units: top?.units || 0,
      avg_ticket: total_transactions > 0 ? total_revenue / total_transactions : 0,
      unique_products: productMap.size
    },
    timeline,
    topProducts,
    byCategory,
    byTerminal,
    hourlyHeatmap,
    products
  };
};
