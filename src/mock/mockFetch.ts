import { canAccessTerminal, findMockUserByPasscode, MockUser } from './mockCredentials';
import { demoStock } from '../pages/demo/demoData';
import { filterDailySheetRecords, getBusinessDateFromTimestamp } from './mockDailySheetData';
import {
  MockState,
  cashierStats,
  createInitialMockState,
  getAllProductSales,
  inventoryForTerminal,
  nowStamp,
  revenueReportData,
  stockSummary,
  terminalItems,
  terminalPerformanceData
} from './mockState';
import { computeProductAnalytics, GroupBy } from './mockProductSalesHistory';

const jsonResponse = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    status: init.status || 200,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) }
  });

const parseRequest = (input: RequestInfo | URL, init?: RequestInit) => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const url = new URL(rawUrl, window.location.origin);
  const readBody = () => {
    try {
      return init?.body ? JSON.parse(String(init.body)) : {};
    } catch {
      return {};
    }
  };
  return {
    path: url.pathname,
    searchParams: url.searchParams,
    method: String(init?.method || 'GET').toUpperCase(),
    readBody
  };
};

const isApiRequest = (path: string) => path.includes('/api/');

const demoToken = (userId: number) => `mock-jwt-${userId}-${Date.now()}`;

export function createMockFetch(state: MockState, originalFetch: typeof window.fetch): typeof window.fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const { path, searchParams, method, readBody } = parseRequest(input, init);

    if (!isApiRequest(path)) {
      return originalFetch(input, init);
    }

    const apiPath = path.slice(path.indexOf('/api/'));

  // ── Health & print ──────────────────────────────────────────────
    if (apiPath === '/api/health') return jsonResponse({ status: 'OK', demo: true, mock: true });
    if (apiPath === '/api/debug-ping') return jsonResponse({ success: true, message: 'Mock API active' });
    if (apiPath === '/api/print' && method === 'POST') return jsonResponse({ success: true, demo: true, message: 'Receipt sent to simulated printer' });

  // ── Auth ─────────────────────────────────────────────────────────
    if (apiPath === '/api/auth/login' && method === 'POST') {
      const { passcode } = readBody();
      const user = findMockUserByPasscode(String(passcode || ''));
      if (!user) return jsonResponse({ success: false, error: 'Invalid passcode' }, { status: 401 });
      return jsonResponse({
        success: true,
        token: demoToken(user.id),
        user: { id: user.id, name: user.name, role: user.role, is_ghost: user.is_ghost }
      });
    }

    if (apiPath === '/api/auth/login-pin' && method === 'POST') {
      const { passcode, terminal_role } = readBody();
      const user = findMockUserByPasscode(String(passcode || ''));
      if (!user) return jsonResponse({ success: false, error: 'Invalid passcode' }, { status: 401 });
      if (!canAccessTerminal(user, String(terminal_role || ''))) {
        return jsonResponse({
          success: false,
          error: `This waiter (${user.role}) cannot access ${terminal_role} terminal`
        }, { status: 403 });
      }
      return jsonResponse({
        success: true,
        token: demoToken(user.id),
        waiter: {
          id: user.id,
          name: user.name,
          photo: user.photo || null,
          role: user.role,
          terminal: terminal_role,
          is_ghost: user.is_ghost
        }
      });
    }

    if (apiPath === '/api/auth/logout') return jsonResponse({ success: true, message: 'Logged out' });
    if (apiPath === '/api/auth/verify') return jsonResponse({ success: true, waiter: { id: 2, name: 'Asha Kimaro', role: 'CASHIER', is_ghost: 0 } });

  // ── System locks ─────────────────────────────────────────────────
    if (apiPath === '/api/v2/system/master-lock' && method === 'GET') {
      return jsonResponse({ success: true, is_locked: state.masterLocked });
    }
    if (apiPath === '/api/v2/system/master-lock' && method === 'POST') {
      const body = readBody();
      if (typeof body.is_locked === 'boolean' || typeof body.is_locked === 'number') {
        state.masterLocked = !!body.is_locked;
      }
      return jsonResponse({ success: true, is_locked: state.masterLocked });
    }
    if (apiPath === '/api/v2/system/locks') return jsonResponse({ success: true, locks: [] });
    if (apiPath === '/api/v2/system/check-lock') return jsonResponse({ success: true, is_locked: false });

  // ── Menu / items ───────────────────────────────────────────────────
    if (apiPath === '/api/regular/items') return jsonResponse({ success: true, items: terminalItems('REGULAR') });
    if (apiPath === '/api/vip/items') return jsonResponse({ success: true, items: terminalItems('VIP') });
    if (apiPath.startsWith('/api/items')) {
      const role = searchParams.get('terminal_role') || 'KITCHEN';
      const priceTier = searchParams.get('price_tier');
      let items = terminalItems('KITCHEN');
      if (priceTier === 'vip') {
        items = items.map((i) => ({ ...i, sell_price: i.sell_price_vip }));
      }
      return jsonResponse({ success: true, items });
    }

  // ── Tables & orders (v2) ───────────────────────────────────────────
    if (apiPath === '/api/v2/tables' && method === 'GET') {
      const waiterId = Number(searchParams.get('waiterId') || 0);
      const tables = waiterId
        ? state.tables.filter((t) => t.waiter_id === waiterId || t.status !== 'available')
        : state.tables;
      return jsonResponse({ success: true, tables });
    }

    if (apiPath === '/api/v2/tables' && method === 'POST') {
      const body = readBody();
      const table = {
        id: state.nextTableId++,
        table_number: Number(body.tableNumber || state.nextTableId),
        waiter_id: Number(body.waiterId || 3),
        status: 'available' as const,
        openedAt: null
      };
      state.tables.push(table);
      return jsonResponse({ success: true, table });
    }

    const tableOrders = apiPath.match(/^\/api\/v2\/tables\/(\d+)\/orders$/);
    if (tableOrders && method === 'GET') {
      const tableId = Number(tableOrders[1]);
      return jsonResponse({
        success: true,
        orders: state.sessionItems.filter((item) => item.table_id === tableId)
      });
    }

    if (apiPath === '/api/v2/add-item' && method === 'POST') {
      const body = readBody();
      const item = {
        id: state.nextItemId++,
        table_id: Number(body.tableId),
        item_id: Number(body.itemId),
        item_name: String(body.itemName),
        qty: Number(body.qty || 1),
        price: Number(body.price || 0),
        total_line: Number(body.price || 0) * Number(body.qty || 1),
        action_type: 'order' as const,
        terminal_role: (body.terminalRole || 'REGULAR') as 'REGULAR' | 'VIP' | 'KITCHEN',
        waiter_id: Number(body.waiterId || 3),
        waiter_name: String(body.waiterName || 'Brian Okello'),
        timestamp: nowStamp(),
        collected: 0
      };
      state.sessionItems.push(item);
      const table = state.tables.find((t) => t.id === item.table_id);
      if (table) {
        table.status = 'occupied';
        table.openedAt = table.openedAt || nowStamp();
      }
      return jsonResponse({ success: true, item });
    }

    const qtyMatch = apiPath.match(/^\/api\/v2\/items\/(\d+)\/quantity$/);
    if (qtyMatch && method === 'PUT') {
      const body = readBody();
      const item = state.sessionItems.find((row) => row.id === Number(qtyMatch[1]));
      if (item) {
        item.qty = Number(body.qty || item.qty);
        item.total_line = item.qty * item.price;
      }
      return jsonResponse({ success: true, item });
    }

    const deleteItem = apiPath.match(/^\/api\/v2\/items\/(\d+)(?:\/hard-delete)?$/);
    if (deleteItem && method === 'DELETE') {
      state.sessionItems = state.sessionItems.filter((item) => item.id !== Number(deleteItem[1]));
      return jsonResponse({ success: true });
    }

    const deleteLedger = apiPath.match(/^\/api\/v2\/ledger\/(\d+)\/hard-delete$/);
    if (deleteLedger && method === 'DELETE') {
      state.sessionItems = state.sessionItems.filter((item) => item.id !== Number(deleteLedger[1]));
      return jsonResponse({ success: true });
    }

    const sendToKitchen = apiPath.match(/^\/api\/v2\/tables\/(\d+)\/send-to-kitchen$/);
    if (sendToKitchen && method === 'POST') {
      const tableId = Number(sendToKitchen[1]);
      state.sessionItems.forEach((item) => {
        if (item.table_id === tableId && item.action_type === 'order') item.action_type = 'kitchen_print';
      });
      return jsonResponse({ success: true });
    }

    const printBill = apiPath.match(/^\/api\/v2\/tables\/(\d+)\/print-bill$/);
    if (printBill && method === 'POST') {
      const tableId = Number(printBill[1]);
      state.sessionItems.forEach((item) => {
        if (item.table_id === tableId) item.action_type = 'bill_print';
      });
      const table = state.tables.find((t) => t.id === tableId);
      if (table) table.status = 'billed';
      return jsonResponse({ success: true });
    }

    const voidBill = apiPath.match(/^\/api\/v2\/tables\/(\d+)\/void-bill$/);
    if (voidBill && method === 'POST') {
      const tableId = Number(voidBill[1]);
      state.sessionItems = state.sessionItems.filter((item) => item.table_id !== tableId);
      const table = state.tables.find((t) => t.id === tableId);
      if (table) {
        table.status = 'available';
        table.openedAt = null;
      }
      return jsonResponse({ success: true });
    }

  // ── Daily sheet ────────────────────────────────────────────────────
    if (
      apiPath === '/api/v2/daily-sheet' ||
      apiPath === '/api/cashier/v2/daily-sheet' ||
      apiPath === '/api/cashier/daily-sheet'
    ) {
      const records = filterDailySheetRecords(state.sessionItems, {
        startDate: searchParams.get('startDate'),
        endDate: searchParams.get('endDate'),
        terminal: searchParams.get('terminal'),
        actionType: searchParams.get('actionType')
      }).map((item) => ({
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
      return jsonResponse({ success: true, records, entries: records });
    }

    if (apiPath === '/api/cashier/daily-sheet/calendar' || apiPath === '/api/cashier/v2/daily-sheet/calendar') {
      const kitchenRows = state.sessionItems.filter((i) => i.action_type === 'kitchen_print');
      const byDate = new Map<string, { total: number; collected: number }>();
      kitchenRows.forEach((row) => {
        const date = getBusinessDateFromTimestamp(row.timestamp);
        const existing = byDate.get(date) || { total: 0, collected: 0 };
        existing.total += 1;
        if (row.collected) existing.collected += 1;
        byDate.set(date, existing);
      });
      const calendar = Array.from(byDate.entries())
        .map(([date, stats]) => ({ date, total: stats.total, collected: stats.collected }))
        .sort((a, b) => b.date.localeCompare(a.date));
      return jsonResponse({ success: true, calendar });
    }

    const markCollected = apiPath.match(/^\/api\/cashier\/(?:v2\/)?daily-sheet\/(\d+)\/mark-collected$/);
    if (markCollected && method === 'POST') {
      const item = state.sessionItems.find((row) => row.id === Number(markCollected[1]));
      if (item) {
        item.collected = 1;
        item.collected_by = readBody().cashier_name || 'Asha Kimaro';
        item.collected_at = nowStamp();
      }
      return jsonResponse({ success: true });
    }

    const unmarkCollected = apiPath.match(/^\/api\/cashier\/(?:v2\/)?daily-sheet\/(\d+)\/unmark-collected$/);
    if (unmarkCollected && method === 'POST') {
      const item = state.sessionItems.find((row) => row.id === Number(unmarkCollected[1]));
      if (item) {
        item.collected = 0;
        item.collected_by = null;
        item.collected_at = null;
      }
      return jsonResponse({ success: true });
    }

    const ghostDelete = apiPath.match(/^\/api\/cashier\/(?:v2\/)?daily-sheet\/(\d+)\/ghost-delete$/);
    if (ghostDelete && method === 'DELETE') {
      state.sessionItems = state.sessionItems.filter((item) => item.id !== Number(ghostDelete[1]));
      return jsonResponse({ success: true });
    }

    if (
      (apiPath === '/api/cashier/v2/daily-sheet/bulk-mark-collected' || apiPath === '/api/cashier/daily-sheet/bulk-mark-collected') &&
      method === 'POST'
    ) {
      const body = readBody();
      const waiterId = body.waiter_id ? Number(body.waiter_id) : null;
      const waiterName = body.waiter_name ? String(body.waiter_name) : null;
      const startDate = body.startDate ? String(body.startDate) : null;
      const endDate = body.endDate ? String(body.endDate) : startDate;
      const cashierName = body.cashier_name || 'Asha Kimaro';

      state.sessionItems.forEach((item) => {
        if (item.action_type !== 'kitchen_print' || item.collected) return;
        if (waiterId && item.waiter_id !== waiterId) return;
        if (waiterName && item.waiter_name !== waiterName) return;
        if (startDate) {
          const biz = getBusinessDateFromTimestamp(item.timestamp);
          if (biz < startDate || (endDate && biz > endDate)) return;
        }
        item.collected = 1;
        item.collected_by = cashierName;
        item.collected_at = nowStamp();
      });
      return jsonResponse({ success: true });
    }

  // ── Cashier stats & football ───────────────────────────────────────
    if (
      apiPath === '/api/cashier/analytics/product-sales' ||
      apiPath === '/api/admin/analytics/product-sales'
    ) {
      const startDate = searchParams.get('startDate') || new Date().toISOString().split('T')[0];
      const endDate = searchParams.get('endDate') || startDate;
      const groupBy = (searchParams.get('groupBy') || 'day') as GroupBy;
      const terminal = searchParams.get('terminal') || 'ALL';
      const productIdRaw = searchParams.get('productId');
      const productId = productIdRaw ? Number(productIdRaw) : null;

      const sales = getAllProductSales(state);
      const data = computeProductAnalytics(sales, {
        startDate,
        endDate,
        groupBy,
        terminal,
        productId: Number.isFinite(productId) ? productId : null
      });

      return jsonResponse({ success: true, data });
    }

    if (apiPath === '/api/cashier/stats/today' || apiPath === '/api/cashier/v2/stats/today') {
      return jsonResponse({ success: true, stats: cashierStats(state) });
    }

    if (apiPath === '/api/cashier/football-mode') {
      return jsonResponse({
        success: true,
        enabled: state.footballEnabled,
        overrides: state.footballOverrides
      });
    }

    if (apiPath === '/api/cashier/football-mode/toggle' && method === 'POST') {
      const body = readBody();
      state.footballEnabled = !!body.enabled;
      return jsonResponse({ success: true, enabled: state.footballEnabled });
    }

    if (apiPath === '/api/cashier/football-mode/overrides' && method === 'POST') {
      const body = readBody();
      const row = {
        id: state.nextOverrideId++,
        item_name: String(body.item_name),
        terminal_role: String(body.terminal_role),
        override_price: Number(body.override_price)
      };
      state.footballOverrides.push(row);
      return jsonResponse({ success: true, override: row });
    }

    const deleteOverride = apiPath.match(/^\/api\/cashier\/football-mode\/overrides\/(\d+)$/);
    if (deleteOverride && method === 'DELETE') {
      state.footballOverrides = state.footballOverrides.filter((o) => o.id !== Number(deleteOverride[1]));
      return jsonResponse({ success: true });
    }

    if (apiPath.startsWith('/api/cashier/v2/collection-report') || apiPath.startsWith('/api/cashier/collection-report')) {
      const records = filterDailySheetRecords(state.sessionItems, {
        startDate: searchParams.get('startDate'),
        endDate: searchParams.get('endDate'),
        terminal: searchParams.get('terminal'),
        actionType: 'kitchen_print'
      });
      return jsonResponse({
        success: true,
        report: records,
        summary: cashierStats(state)
      });
    }

  // ── Stock summary ──────────────────────────────────────────────────
    if (
      apiPath.startsWith('/api/cashier/stock/global-summary') ||
      apiPath.startsWith('/api/admin/inventory/global-summary')
    ) {
      return jsonResponse(stockSummary());
    }

  // ── Inventory ──────────────────────────────────────────────────────
    if (apiPath.startsWith('/api/cashier/inventory')) {
      const terminal = searchParams.get('terminal') || 'REGULAR';
      if (method === 'GET' && !apiPath.match(/\/inventory\/\d+/)) {
        return jsonResponse({ success: true, items: inventoryForTerminal(terminal) });
      }
      return jsonResponse({ success: true, message: 'Demo: inventory updated', items: inventoryForTerminal(terminal) });
    }

    if (apiPath.startsWith('/api/cashier/foods')) {
      const foods = terminalItems('KITCHEN').filter((i) => i.category === 'Food');
      return jsonResponse({ success: true, foods, items: foods });
    }

    if (apiPath === '/api/cashier/reset-drink-prices' && method === 'POST') {
      return jsonResponse({ success: true, message: 'Drink prices reset (demo)' });
    }

  // ── Store ──────────────────────────────────────────────────────────
    if (apiPath === '/api/store/inventory') {
      return jsonResponse({ success: true, items: state.storeItems });
    }

    if (apiPath === '/api/store/stats') {
      const totalBottles = state.storeItems.reduce((s, i) => s + i.current_stock, 0);
      const stockValue = state.storeItems.reduce((s, i) => s + i.current_stock * i.purchase_price, 0);
      const lowStockItems = state.storeItems.filter((i) => i.current_stock < 15);
      return jsonResponse({
        success: true,
        stats: {
          totalItems: state.storeItems.length,
          totalBottles,
          stockValue,
          lowStockCount: lowStockItems.length,
          lowStockItems
        }
      });
    }

    const storeHistory = apiPath.match(/^\/api\/store\/items\/(\d+)\/history$/);
    if (storeHistory) {
      return jsonResponse({
        success: true,
        transfers: [
          { timestamp: nowStamp(), qty: 12, target_terminal: 'REGULAR', sender_name: 'Asha Kimaro' },
          { timestamp: nowStamp(), qty: 8, target_terminal: 'VIP', sender_name: 'Samuel Mwangi' }
        ]
      });
    }

    if (apiPath === '/api/store/items' && method === 'POST') {
      const body = readBody();
      const item = {
        id: state.nextStoreId++,
        name: String(body.name),
        category: String(body.category || 'BEER'),
        purchase_price: Number(body.purchase_price || 0),
        current_stock: Number(body.initial_stock || 0)
      };
      state.storeItems.push(item);
      return jsonResponse({ success: true, item });
    }

    const storeItemMatch = apiPath.match(/^\/api\/store\/items\/(\d+)(?:\/(adjust-stock|stock-up))?$/);
    if (storeItemMatch) {
      return jsonResponse({ success: true, message: 'Demo: store item updated' });
    }

    if (apiPath === '/api/store/transfer' && method === 'POST') {
      return jsonResponse({ success: true, message: 'Demo: stock transferred' });
    }

  // ── Admin waiters ──────────────────────────────────────────────────
    if (apiPath === '/api/admin/waiters' && method === 'GET') {
      return jsonResponse({
        success: true,
        waiters: state.waiters.map((w) => ({
          id: w.id,
          name: w.name,
          passcode: w.passcode,
          photo: w.photo || null,
          role: w.role,
          isActive: w.isActive,
          createdAt: '2025-01-15'
        }))
      });
    }

    if (apiPath === '/api/admin/waiters' && method === 'POST') {
      const body = readBody();
      const waiter = {
        id: state.waiters.length + 10,
        name: String(body.name),
        passcode: String(body.passcode || '123456'),
        role: (body.role || 'WAITER') as MockUser['role'],
        is_ghost: 0,
        isActive: true,
        terminals: ['REGULAR'] as MockUser['terminals']
      };
      state.waiters.push(waiter);
      return jsonResponse({ success: true, waiter });
    }

    const waiterIdMatch = apiPath.match(/^\/api\/admin\/waiters\/(\d+)(?:\/(reset-pin))?$/);
    if (waiterIdMatch) {
      if (method === 'DELETE') {
        const id = Number(waiterIdMatch[1]);
        state.waiters = state.waiters.filter((w) => w.id !== id);
        return jsonResponse({ success: true });
      }
      if (waiterIdMatch[2] === 'reset-pin' && method === 'POST') {
        return jsonResponse({ success: true, passcode: '654321', message: 'PIN reset to 654321 (demo)' });
      }
      if (method === 'PUT' || method === 'PATCH') {
        return jsonResponse({ success: true, message: 'Waiter updated (demo)' });
      }
    }

    if (apiPath === '/api/admin/auth/change-passcode' && method === 'POST') {
      return jsonResponse({ success: true, message: 'Passcode changed (demo)' });
    }

  // ── Admin analytics ────────────────────────────────────────────────
    if (apiPath.startsWith('/api/admin/analytics/ceo-snapshot')) {
      const stats = cashierStats(state);
      const kitchenBills = state.sessionItems.filter((i) => i.action_type === 'kitchen_print');
      const total = kitchenBills.reduce((sum, item) => sum + item.total_line, 0);
      return jsonResponse({
        success: true,
        data: {
          period: {
            startDate: searchParams.get('startDate') || new Date().toISOString().split('T')[0],
            endDate: searchParams.get('endDate') || new Date().toISOString().split('T')[0]
          },
          collections: {
            total_bills: stats.total_bills,
            total_amount: total,
            collected_bills: stats.collected_bills,
            collected_amount: stats.collected_revenue,
            pending_bills: stats.pending_bills,
            pending_amount: total - stats.collected_revenue
          }
        }
      });
    }

    if (apiPath.startsWith('/api/admin/analytics/live-activity')) {
      const records = filterDailySheetRecords(state.sessionItems, {
        startDate: searchParams.get('startDate'),
        endDate: searchParams.get('endDate'),
        terminal: searchParams.get('terminal')
      });
      return jsonResponse({ success: true, data: records.slice().reverse() });
    }

    if (apiPath.startsWith('/api/admin/analytics/revenue-report')) {
      return jsonResponse({ success: true, data: revenueReportData(14) });
    }

    if (apiPath.startsWith('/api/admin/analytics/terminal-performance')) {
      return jsonResponse({ success: true, data: terminalPerformanceData() });
    }

    if (apiPath.startsWith('/api/admin/analytics/product-search')) {
      const q = (searchParams.get('q') || '').toLowerCase();
      const items = terminalItems('REGULAR')
        .filter((i) => i.name.toLowerCase().includes(q))
        .slice(0, 12)
        .map((i) => ({ item_name: i.name, item_id: i.id }));
      return jsonResponse({ success: true, items });
    }

    if (apiPath.startsWith('/api/admin/analytics/product-trend')) {
      return jsonResponse({
        success: true,
        data: revenueReportData(7).map((d) => ({ ...d, units: Math.floor(d.orders * 1.5) }))
      });
    }

    if (apiPath.startsWith('/api/admin/analytics/')) {
      return jsonResponse({ success: true, data: [], products: [] });
    }

    if (apiPath.startsWith('/api/admin/inventory/drinks-profit')) {
      return jsonResponse({
        success: true,
        items: demoStock.map((s, i) => ({
          id: i + 1,
          name: s.name,
          sold: s.regularSold + s.vipSold,
          revenue: s.regularSold * s.regularPrice + s.vipSold * s.vipPrice,
          cost: (s.regularSold + s.vipSold) * s.buyPrice,
          profit: s.regularSold * (s.regularPrice - s.buyPrice) + s.vipSold * (s.vipPrice - s.buyPrice)
        }))
      });
    }

    if (apiPath === '/api/admin/foods' && method === 'GET') {
      const foods = terminalItems('KITCHEN').filter((i) => i.category === 'Food');
      return jsonResponse({ success: true, foods });
    }

  // ── Custom stock groups ────────────────────────────────────────────
    if (apiPath === '/api/v2/custom-stock-groups' && method === 'GET') {
      return jsonResponse({ success: true, groups: state.customStockGroups });
    }

    if (apiPath === '/api/v2/custom-stock-groups' && method === 'POST') {
      const body = readBody();
      const group = { id: state.nextGroupId++, name: String(body.name), items: [] as MockState['customStockGroups'][0]['items'] };
      state.customStockGroups.push(group);
      return jsonResponse({ success: true, group });
    }

    const customGroupMatch = apiPath.match(/^\/api\/v2\/custom-stock-groups\/(\d+)(?:\/items)?$/);
    if (customGroupMatch) {
      if (method === 'DELETE') {
        state.customStockGroups = state.customStockGroups.filter((g) => g.id !== Number(customGroupMatch[1]));
        return jsonResponse({ success: true });
      }
      if (method === 'PUT') {
        return jsonResponse({ success: true, message: 'Group updated (demo)' });
      }
    }

    if (apiPath.startsWith('/api/v2/custom-stock-summary')) {
      const summary = stockSummary();
      return jsonResponse({ ...summary, groups: state.customStockGroups });
    }

  // ── Email (admin) ──────────────────────────────────────────────────
    if (apiPath === '/api/admin/email/settings') {
      if (method === 'GET') {
        return jsonResponse({
          success: true,
          settings: {
            smtp_host: 'smtp.demo.local',
            smtp_port: 587,
            smtp_user: 'pos@triplenine.demo',
            from_email: 'alerts@triplenine.demo',
            from_name: 'Triple Nine POS',
            is_configured: 1
          }
        });
      }
      return jsonResponse({ success: true, message: 'Email settings saved (demo)' });
    }

    if (apiPath === '/api/admin/email/recipients') {
      if (method === 'GET') {
        return jsonResponse({
          success: true,
          recipients: [
            { id: 1, alert_type: 'LOW_STOCK', email: 'manager@triplenine.demo', name: 'Samuel Mwangi', is_active: 1 },
            { id: 2, alert_type: 'DAILY_REPORT', email: 'owner@triplenine.demo', name: 'Owner', is_active: 1 }
          ]
        });
      }
      return jsonResponse({ success: true, message: 'Recipient added (demo)' });
    }

    const deleteRecipient = apiPath.match(/^\/api\/admin\/email\/recipients\/(\d+)$/);
    if (deleteRecipient && method === 'DELETE') {
      return jsonResponse({ success: true });
    }

    if (apiPath === '/api/admin/email/alerts') {
      return jsonResponse({
        success: true,
        alerts: [
          { id: 1, alert_type: 'LOW_STOCK', enabled: 1, schedule_time: null, threshold_value: 10, last_sent: nowStamp() },
          { id: 2, alert_type: 'DAILY_REPORT', enabled: 1, schedule_time: '06:00', threshold_value: null, last_sent: nowStamp() }
        ]
      });
    }

    if (apiPath === '/api/admin/email/test-connection' && method === 'POST') {
      return jsonResponse({ success: true, message: 'SMTP connection successful (simulated)' });
    }

    const sendTestAlert = apiPath.match(/^\/api\/admin\/email\/send-test\/(.+)$/);
    if (sendTestAlert && method === 'POST') {
      return jsonResponse({ success: true, message: `Test ${sendTestAlert[1]} alert sent (simulated)` });
    }

  // ── Fallback for mutations ─────────────────────────────────────────
    if (method !== 'GET') {
      return jsonResponse({ success: true, demo: true, message: 'Action completed (simulated)' });
    }

    console.warn('[Mock API] Unhandled GET:', apiPath, searchParams.toString());
    return jsonResponse({ success: true, demo: true, data: [], items: [], records: [] });
  };
}

let globalState: MockState | null = null;

export function getMockState(): MockState {
  if (!globalState) globalState = createInitialMockState();
  return globalState;
}

export function resetMockState(): void {
  globalState = createInitialMockState();
}

export function installMockApi(): () => void {
  const state = getMockState();
  const originalFetch = window.fetch.bind(window);
  window.fetch = createMockFetch(state, originalFetch);
  console.info('%c[Mock API] Interview demo mode active — no backend required', 'color:#7c3aed;font-weight:bold');
  return () => {
    window.fetch = originalFetch;
  };
}
