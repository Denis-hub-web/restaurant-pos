import { getBusinessDayRange } from '../utils/businessDay';
import { MockSessionItem } from './mockState';

const KITCHEN_FOOD_IDS = new Set([7, 8, 9, 10]);

type SheetRow = {
  id: number;
  daysAgo: number;
  hour: number;
  minute: number;
  table_id: number;
  item_id: number;
  item_name: string;
  qty: number;
  price: number;
  terminal_role: 'REGULAR' | 'VIP' | 'KITCHEN';
  waiter_id: number;
  waiter_name: string;
  collected: number;
  collected_by?: string | null;
};

const stampForBusinessDay = (daysAgo: number, hour: number, minute: number): string => {
  const { startDate } = getBusinessDayRange();
  const d = new Date(startDate);
  d.setDate(d.getDate() - daysAgo);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(hour)}:${pad(minute)}:00`;
};

const sheetRow = (row: SheetRow): MockSessionItem => ({
  id: row.id,
  table_id: row.table_id,
  item_id: row.item_id,
  item_name: row.item_name,
  qty: row.qty,
  price: row.price,
  total_line: row.qty * row.price,
  action_type: 'kitchen_print',
  terminal_role: row.terminal_role,
  waiter_id: row.waiter_id,
  waiter_name: row.waiter_name,
  timestamp: stampForBusinessDay(row.daysAgo, row.hour, row.minute),
  collected: row.collected,
  collected_by: row.collected ? row.collected_by || 'Asha Kimaro' : null,
  collected_at: row.collected ? stampForBusinessDay(row.daysAgo, row.hour + 1, row.minute) : null
});

/** Rich daily-sheet rows — action_type kitchen_print (what CashierDailySheet displays) */
export const buildDailySheetRecords = (): MockSessionItem[] => {
  const rows: SheetRow[] = [
    // ── Today — Brian Okello (Regular Bar) ──────────────────────────
    { id: 101, daysAgo: 0, hour: 18, minute: 12, table_id: 2, item_id: 1, item_name: 'Serengeti Lager', qty: 4, price: 4000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 0 },
    { id: 102, daysAgo: 0, hour: 18, minute: 14, table_id: 2, item_id: 2, item_name: 'Kilimanjaro Beer', qty: 2, price: 4000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 0 },
    { id: 103, daysAgo: 0, hour: 19, minute: 5, table_id: 4, item_id: 3, item_name: 'Heineken', qty: 3, price: 6000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 1 },
    { id: 104, daysAgo: 0, hour: 19, minute: 8, table_id: 4, item_id: 6, item_name: 'Soda', qty: 2, price: 2000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 1 },
    { id: 105, daysAgo: 0, hour: 20, minute: 22, table_id: 1, item_id: 1, item_name: 'Serengeti Lager', qty: 6, price: 4000, terminal_role: 'REGULAR', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 1 },
    { id: 106, daysAgo: 0, hour: 20, minute: 45, table_id: 1, item_id: 2, item_name: 'Kilimanjaro Beer', qty: 4, price: 4000, terminal_role: 'REGULAR', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 0 },

    // ── Today — Neema Hassan (VIP Lounge) ─────────────────────────────
    { id: 107, daysAgo: 0, hour: 19, minute: 30, table_id: 3, item_id: 4, item_name: 'Jack Daniel Shot', qty: 4, price: 12000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 0 },
    { id: 108, daysAgo: 0, hour: 19, minute: 32, table_id: 3, item_id: 5, item_name: 'Black Label Double', qty: 2, price: 18000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 0 },
    { id: 109, daysAgo: 0, hour: 21, minute: 10, table_id: 5, item_id: 4, item_name: 'Jack Daniel Shot', qty: 6, price: 12000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },
    { id: 110, daysAgo: 0, hour: 21, minute: 15, table_id: 5, item_id: 3, item_name: 'Heineken', qty: 4, price: 7000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },

    // ── Today — Kitchen (food) ────────────────────────────────────────
    { id: 111, daysAgo: 0, hour: 18, minute: 40, table_id: 2, item_id: 7, item_name: 'Chips Mayai', qty: 2, price: 7000, terminal_role: 'KITCHEN', waiter_id: 3, waiter_name: 'Brian Okello', collected: 0 },
    { id: 112, daysAgo: 0, hour: 18, minute: 42, table_id: 2, item_id: 8, item_name: 'Chicken Mishkaki', qty: 3, price: 10000, terminal_role: 'KITCHEN', waiter_id: 3, waiter_name: 'Brian Okello', collected: 0 },
    { id: 113, daysAgo: 0, hour: 19, minute: 55, table_id: 4, item_id: 10, item_name: 'Fish Fillet', qty: 2, price: 18000, terminal_role: 'KITCHEN', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 0 },
    { id: 114, daysAgo: 0, hour: 20, minute: 5, table_id: 4, item_id: 9, item_name: 'Nyama Choma', qty: 1, price: 16000, terminal_role: 'KITCHEN', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },
    { id: 115, daysAgo: 0, hour: 21, minute: 40, table_id: 6, item_id: 7, item_name: 'Chips Mayai', qty: 4, price: 7000, terminal_role: 'KITCHEN', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 1 },
    { id: 116, daysAgo: 0, hour: 22, minute: 5, table_id: 6, item_id: 8, item_name: 'Chicken Mishkaki', qty: 2, price: 10000, terminal_role: 'KITCHEN', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 0 },

    // ── Yesterday — for "This Week" filter ────────────────────────────
    { id: 117, daysAgo: 1, hour: 20, minute: 10, table_id: 2, item_id: 1, item_name: 'Serengeti Lager', qty: 5, price: 4000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 1 },
    { id: 118, daysAgo: 1, hour: 20, minute: 30, table_id: 3, item_id: 4, item_name: 'Jack Daniel Shot', qty: 3, price: 12000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },
    { id: 119, daysAgo: 1, hour: 21, minute: 0, table_id: 4, item_id: 9, item_name: 'Nyama Choma', qty: 2, price: 16000, terminal_role: 'KITCHEN', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },
    { id: 120, daysAgo: 1, hour: 22, minute: 15, table_id: 1, item_id: 3, item_name: 'Heineken', qty: 4, price: 6000, terminal_role: 'REGULAR', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 0 },

    // ── 3 days ago — for "This Month" filter ──────────────────────────
    { id: 121, daysAgo: 3, hour: 19, minute: 20, table_id: 2, item_id: 2, item_name: 'Kilimanjaro Beer', qty: 6, price: 4000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 1 },
    { id: 122, daysAgo: 3, hour: 20, minute: 50, table_id: 5, item_id: 5, item_name: 'Black Label Double', qty: 3, price: 18000, terminal_role: 'VIP', waiter_id: 4, waiter_name: 'Neema Hassan', collected: 1 },
    { id: 123, daysAgo: 5, hour: 21, minute: 30, table_id: 3, item_id: 10, item_name: 'Fish Fillet', qty: 3, price: 18000, terminal_role: 'KITCHEN', waiter_id: 5, waiter_name: 'Kelvin Mboya', collected: 1 },
    { id: 124, daysAgo: 7, hour: 18, minute: 45, table_id: 4, item_id: 1, item_name: 'Serengeti Lager', qty: 8, price: 4000, terminal_role: 'REGULAR', waiter_id: 3, waiter_name: 'Brian Okello', collected: 1 }
  ];

  return rows.map(sheetRow);
};

/** Active table orders shown on terminals (not all appear on daily sheet) */
export const buildTerminalSessionItems = (stamp: string): MockSessionItem[] => [
  {
    id: 1,
    table_id: 2,
    item_id: 1,
    item_name: 'Serengeti Lager',
    qty: 3,
    price: 4000,
    total_line: 12000,
    action_type: 'order',
    terminal_role: 'REGULAR',
    waiter_id: 3,
    waiter_name: 'Brian Okello',
    timestamp: stamp,
    collected: 0
  },
  {
    id: 2,
    table_id: 2,
    item_id: 7,
    item_name: 'Chips Mayai',
    qty: 2,
    price: 7000,
    total_line: 14000,
    action_type: 'order',
    terminal_role: 'REGULAR',
    waiter_id: 3,
    waiter_name: 'Brian Okello',
    timestamp: stamp,
    collected: 0
  },
  {
    id: 3,
    table_id: 3,
    item_id: 4,
    item_name: 'Jack Daniel Shot',
    qty: 4,
    price: 12000,
    total_line: 48000,
    action_type: 'bill_print',
    terminal_role: 'VIP',
    waiter_id: 4,
    waiter_name: 'Neema Hassan',
    timestamp: stamp,
    collected: 0
  },
  {
    id: 4,
    table_id: 4,
    item_id: 10,
    item_name: 'Fish Fillet',
    qty: 2,
    price: 18000,
    total_line: 36000,
    action_type: 'kitchen_print',
    terminal_role: 'KITCHEN',
    waiter_id: 4,
    waiter_name: 'Neema Hassan',
    timestamp: stamp,
    collected: 0
  }
];

export const getBusinessDateFromTimestamp = (timestamp: string): string => {
  if (!timestamp) return '';
  const normalized = (timestamp.includes('T') ? timestamp.replace('T', ' ') : timestamp).slice(0, 19);
  const [datePart, timePart] = normalized.split(' ');
  if (!datePart || !timePart) return datePart || '';
  if (timePart <= '05:59:00') {
    const d = new Date(`${datePart}T00:00:00`);
    if (Number.isNaN(d.getTime())) return datePart;
    d.setDate(d.getDate() - 1);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return datePart;
};

export const filterDailySheetRecords = (
  records: MockSessionItem[],
  opts: { startDate?: string | null; endDate?: string | null; terminal?: string | null; actionType?: string | null }
) => {
  let filtered = records.filter((r) => (r.action_type || '').toLowerCase() === 'kitchen_print');

  const start = opts.startDate || '';
  const end = opts.endDate || start;
  if (start) {
    filtered = filtered.filter((r) => {
      const biz = getBusinessDateFromTimestamp(r.timestamp);
      return biz >= start && biz <= end;
    });
  }

  const term = String(opts.terminal || 'ALL').toUpperCase();
  if (term === 'KITCHEN') {
    filtered = filtered
      .filter((r) => KITCHEN_FOOD_IDS.has(r.item_id))
      .map((r) => ({ ...r, terminal_role: 'KITCHEN' as const }));
  } else if (term === 'REGULAR' || term === 'VIP') {
    filtered = filtered.filter(
      (r) => r.terminal_role === term && !KITCHEN_FOOD_IDS.has(r.item_id)
    );
  } else if (term === 'ALL') {
    filtered = filtered.map((r) =>
      KITCHEN_FOOD_IDS.has(r.item_id) ? { ...r, terminal_role: 'KITCHEN' as const } : r
    );
  }

  const actionType = String(opts.actionType || 'all').toLowerCase();
  if (actionType && actionType !== 'all') {
    filtered = filtered.filter((r) => (r.action_type || '').toLowerCase() === actionType);
  }

  return filtered.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
};

export { KITCHEN_FOOD_IDS };
