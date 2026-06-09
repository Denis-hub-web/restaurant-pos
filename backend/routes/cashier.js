// Cashier Routes - Inventory, Daily Sheet, Collection Tracking
const express = require('express');
const { getBusinessDayFilter, getBusinessDayRange, getEATTimestamp } = require('../utils/timezone');

const normalizeItemName = (value) => {
    if (value === null || value === undefined) return value;
    const raw = String(value);

    // Fix common mojibake: UTF-8 bytes decoded as latin1
    // Only attempt if it looks suspicious (contains Ã/Â).
    let fixed = raw;
    if (/[ÃÂ]/.test(raw)) {
        try {
            const decoded = Buffer.from(raw, 'latin1').toString('utf8');
            if (!decoded.includes('�')) {
                fixed = decoded;
            }
        } catch {
            fixed = raw;
        }
    }

    // Normalize combining characters so e.g. a + ¨ becomes ä
    try {
        fixed = fixed.normalize('NFC');
    } catch {
        // ignore
    }

    // Collapse duplicated diaeresis combining marks if present
    fixed = fixed.replace(/\u0308{2,}/g, '\u0308');

    return fixed;
};

module.exports = (db) => {
    const router = express.Router();

    const hasV2Ledger = () => {
        try {
            return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='v2_ledger_events'").get();
        } catch {
            return false;
        }
    };

    const ensureV2LedgerCollectionColumns = () => {
        if (!hasV2Ledger()) return;
        const cols = db.prepare("PRAGMA table_info(v2_ledger_events)").all();
        const names = new Set((cols || []).map((c) => String(c.name)));
        if (!names.has('collected')) {
            db.prepare('ALTER TABLE v2_ledger_events ADD COLUMN collected INTEGER DEFAULT 0').run();
        }
        if (!names.has('collected_by')) {
            db.prepare('ALTER TABLE v2_ledger_events ADD COLUMN collected_by TEXT').run();
        }
        if (!names.has('collected_at')) {
            db.prepare('ALTER TABLE v2_ledger_events ADD COLUMN collected_at DATETIME').run();
        }
    };

    const ensureFootballModeTables = () => {
        db.prepare(`
            CREATE TABLE IF NOT EXISTS football_mode_state (
                id INTEGER PRIMARY KEY CHECK(id = 1),
                enabled INTEGER NOT NULL DEFAULT 0,
                updated_at DATETIME,
                updated_by TEXT
            )
        `).run();

        db.prepare(`
            INSERT OR IGNORE INTO football_mode_state (id, enabled)
            VALUES (1, 0)
        `).run();

        db.prepare(`
            CREATE TABLE IF NOT EXISTS football_price_overrides (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_name TEXT NOT NULL COLLATE NOCASE,
                terminal_role TEXT NOT NULL CHECK(terminal_role IN ('REGULAR','VIP','KITCHEN')),
                override_price REAL NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(item_name, terminal_role)
            )
        `).run();

        db.prepare(`
            CREATE INDEX IF NOT EXISTS idx_football_overrides_role
            ON football_price_overrides(terminal_role)
        `).run();
    };

    const ensureTerminalExchangesTable = () => {
        db.prepare(`
            CREATE TABLE IF NOT EXISTS terminal_exchanges (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER,
                item_name TEXT NOT NULL,
                from_terminal TEXT NOT NULL CHECK(from_terminal IN ('REGULAR', 'VIP')),
                to_terminal TEXT NOT NULL CHECK(to_terminal IN ('REGULAR', 'VIP')),
                qty REAL NOT NULL,
                sender_name TEXT NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                details TEXT
            )
        `).run();

        db.prepare(`
            CREATE INDEX IF NOT EXISTS idx_terminal_exchanges_ts
            ON terminal_exchanges(timestamp)
        `).run();

        // Backward-compatible schema upgrade: add item_id if missing
        try {
            const cols = db.prepare(`PRAGMA table_info(terminal_exchanges)`).all();
            const hasItemId = (cols || []).some((c) => String(c.name || '').toLowerCase() === 'item_id');
            if (!hasItemId) {
                db.prepare(`ALTER TABLE terminal_exchanges ADD COLUMN item_id INTEGER`).run();
            }
        } catch (e) {
            // ignore
        }
    };

    router.post('/stock/exchange', (req, res) => {
        const transaction = db.transaction(() => {
            const { item_name, from_terminal, to_terminal, qty, sender_name } = req.body || {};

            const safeName = normalizeItemName(item_name);
            if (!safeName) {
                throw new Error('Item name is required');
            }

            const from = String(from_terminal || '').toUpperCase();
            const to = String(to_terminal || '').toUpperCase();
            if ((from !== 'REGULAR' && from !== 'VIP') || (to !== 'REGULAR' && to !== 'VIP') || from === to) {
                throw new Error('Invalid terminals');
            }

            const q = Number(qty);
            if (!Number.isFinite(q) || q <= 0) {
                throw new Error('Quantity must be a positive number');
            }

            ensureTerminalExchangesTable();

            const fromTable = from === 'REGULAR' ? 'regular_items' : 'vip_items';
            const toTable = to === 'REGULAR' ? 'regular_items' : 'vip_items';

            const fromRow = db.prepare(`SELECT id, name, current_stock FROM ${fromTable} WHERE name = ? COLLATE NOCASE`).get(safeName);
            if (!fromRow) {
                throw new Error(`Item not found in ${from}`);
            }

            const toRow = db.prepare(`SELECT id, name, current_stock FROM ${toTable} WHERE name = ? COLLATE NOCASE`).get(safeName);
            if (!toRow) {
                throw new Error(`Item not found in ${to}`);
            }

            const available = Number(fromRow.current_stock || 0);
            if (available < q) {
                throw new Error(`Not enough stock in ${from}. Available: ${available}`);
            }

            db.prepare(`UPDATE ${fromTable} SET current_stock = current_stock - ? WHERE id = ?`).run(q, fromRow.id);
            db.prepare(`UPDATE ${toTable} SET current_stock = current_stock + ? WHERE id = ?`).run(q, toRow.id);

            db.prepare(`
                INSERT INTO terminal_exchanges (item_id, item_name, from_terminal, to_terminal, qty, sender_name, timestamp, details)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                fromRow.id,
                safeName,
                from,
                to,
                q,
                sender_name || null,
                getEATTimestamp(),
                JSON.stringify({ reason: 'TERMINAL_EXCHANGE' })
            );

            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, details)
                VALUES (?, ?, ?, ?)
            `).run(
                sender_name || 'SYSTEM',
                'BAR_EXCHANGE',
                `${fromTable},${toTable}`,
                `item_name=${safeName}; from=${from}; to=${to}; qty=${q}`
            );

            return { success: true, item_name: safeName, from_terminal: from, to_terminal: to, qty: q };
        });

        try {
            const result = transaction();
            res.json(result);
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    router.get('/football-mode', (req, res) => {
        try {
            ensureFootballModeTables();
            const state = db.prepare('SELECT enabled, updated_at, updated_by FROM football_mode_state WHERE id = 1').get() || { enabled: 0 };
            const overrides = db.prepare(`
                SELECT id, item_name, terminal_role, override_price, created_at, updated_at
                FROM football_price_overrides
                ORDER BY terminal_role, item_name
            `).all();
            res.json({ success: true, enabled: Number(state.enabled || 0) === 1, state, overrides });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/football-mode/toggle', (req, res) => {
        try {
            ensureFootballModeTables();
            const enabled = req.body && req.body.enabled !== undefined ? Number(req.body.enabled) : NaN;
            const flag = enabled === 1 ? 1 : 0;
            const user = (req.body && req.body.user_name) ? String(req.body.user_name) : 'SYSTEM';
            db.prepare(`
                UPDATE football_mode_state
                SET enabled = ?, updated_at = ?, updated_by = ?
                WHERE id = 1
            `).run(flag, getEATTimestamp(), user);
            res.json({ success: true, enabled: flag === 1 });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/football-mode/overrides', (req, res) => {
        try {
            ensureFootballModeTables();
            const itemName = normalizeItemName(req.body?.item_name);
            const role = String(req.body?.terminal_role || '').toUpperCase();
            const price = Number(req.body?.override_price);
            if (!itemName) {
                return res.status(400).json({ success: false, error: 'item_name is required' });
            }
            if (role !== 'REGULAR' && role !== 'VIP' && role !== 'KITCHEN') {
                return res.status(400).json({ success: false, error: 'terminal_role must be REGULAR, VIP, or KITCHEN' });
            }
            if (!Number.isFinite(price) || price <= 0) {
                return res.status(400).json({ success: false, error: 'override_price must be a positive number' });
            }

            db.prepare(`
                INSERT INTO football_price_overrides (item_name, terminal_role, override_price, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(item_name, terminal_role)
                DO UPDATE SET override_price = excluded.override_price, updated_at = excluded.updated_at
            `).run(itemName, role, price, getEATTimestamp());

            const row = db.prepare(`
                SELECT id, item_name, terminal_role, override_price, created_at, updated_at
                FROM football_price_overrides
                WHERE item_name = ? AND terminal_role = ?
            `).get(itemName, role);

            res.json({ success: true, override: row });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.delete('/football-mode/overrides/:id', (req, res) => {
        try {
            ensureFootballModeTables();
            const id = Number(req.params.id);
            if (!Number.isFinite(id)) {
                return res.status(400).json({ success: false, error: 'Invalid id' });
            }
            const row = db.prepare('SELECT id FROM football_price_overrides WHERE id = ?').get(id);
            if (!row) {
                return res.status(404).json({ success: false, error: 'Not found' });
            }
            db.prepare('DELETE FROM football_price_overrides WHERE id = ?').run(id);
            res.json({ success: true });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Simple health check for cashier routes
    router.get('/health', (req, res) => {
        res.json({ ok: true, module: 'cashier', timestamp: new Date().toISOString() });
    });

    // ... rest of the code ...

    router.get('/stock/global-summary', (req, res) => {
        try {
            const { startDate, endDate } = req.query;

            const hasV2Ledger = !!db
                .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='v2_ledger_events'")
                .get();

            const salesTable = hasV2Ledger ? 'v2_ledger_events' : 'daily_sheet';
            const actionColumn = hasV2Ledger ? 'action' : 'action_type';

            const businessDay = getBusinessDayFilter();
            const start = startDate ? getBusinessDayFilter(String(startDate)).start : businessDay.start;
            const end = endDate ? getBusinessDayFilter(String(endDate)).end : businessDay.end;

            ensureTerminalExchangesTable();

            const toSqlDateTime = (value) => String(value || '').replace('T', ' ').slice(0, 19);
            const startSql = toSqlDateTime(start);
            const endSql = toSqlDateTime(end);

            const baseDate = String(startDate || startSql.slice(0, 10));
            const prevDateObj = new Date(baseDate + 'T00:00:00Z');
            prevDateObj.setUTCDate(prevDateObj.getUTCDate() - 1);
            const pad = (n) => String(n).padStart(2, '0');
            const prevDate = `${prevDateObj.getUTCFullYear()}-${pad(prevDateObj.getUTCMonth() + 1)}-${pad(prevDateObj.getUTCDate())}`;
            const prevRange = getBusinessDayFilter(prevDate);
            const prevStartSql = toSqlDateTime(prevRange.start);
            const prevEndSql = toSqlDateTime(prevRange.end);

            const masterItems = db.prepare(`
                SELECT DISTINCT name FROM (
                    SELECT name FROM store_items
                    UNION SELECT name FROM regular_items WHERE category != 'FOOD'
                    UNION SELECT name FROM vip_items WHERE category != 'FOOD'
                )
                ORDER BY name
            `).all();

            const getBarSales = (itemName, itemId, terminalRole, rangeStart, rangeEnd) => {
                if (hasV2Ledger) {
                    const id = itemId === null || itemId === undefined ? null : Number(itemId);
                    const useId = id !== null && Number.isFinite(id);
                    return db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND ${useId ? 'k.item_id = e.item_id' : 'k.item_name = e.item_name'}
                                  AND k.terminal_role = e.terminal_role
                                  AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as qty,
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND ${useId ? 'k.item_id = e.item_id' : 'k.item_name = e.item_name'}
                                  AND k.terminal_role = e.terminal_role
                                  AND k.action = 'kitchen_print'
                            ) THEN total_line ELSE 0 END), 0) as amount
                        FROM v2_ledger_events e
                        WHERE ${useId ? 'item_id = ?' : 'item_name = ?'}
                          AND terminal_role = ?
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) BETWEEN datetime(?) AND datetime(?)
                    `).get(useId ? id : itemName, terminalRole, rangeStart, rangeEnd) || { qty: 0, amount: 0 };
                }

                return db.prepare(`
                    SELECT
                        COALESCE(SUM(qty), 0) as qty,
                        COALESCE(SUM(total_line), 0) as amount
                    FROM ${salesTable}
                    WHERE item_name = ?
                      AND terminal_role = ?
                      AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                      AND timestamp BETWEEN ? AND ?
                `).get(itemName, terminalRole, rangeStart, rangeEnd) || { qty: 0, amount: 0 };
            };

            const getBarSalesSince = (itemName, itemId, terminalRole, afterEnd) => {
                if (hasV2Ledger) {
                    const id = itemId === null || itemId === undefined ? null : Number(itemId);
                    const useId = id !== null && Number.isFinite(id);
                    return db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND ${useId ? 'k.item_id = e.item_id' : 'k.item_name = e.item_name'}
                                  AND k.terminal_role = e.terminal_role
                                  AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as qty,
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND ${useId ? 'k.item_id = e.item_id' : 'k.item_name = e.item_name'}
                                  AND k.terminal_role = e.terminal_role
                                  AND k.action = 'kitchen_print'
                            ) THEN total_line ELSE 0 END), 0) as amount
                        FROM v2_ledger_events e
                        WHERE ${useId ? 'item_id = ?' : 'item_name = ?'}
                          AND terminal_role = ?
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) > datetime(?)
                    `).get(useId ? id : itemName, terminalRole, afterEnd) || { qty: 0, amount: 0 };
                }

                return db.prepare(`
                    SELECT
                        COALESCE(SUM(qty), 0) as qty,
                        COALESCE(SUM(total_line), 0) as amount
                    FROM ${salesTable}
                    WHERE item_name = ?
                      AND terminal_role = ?
                      AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                      AND timestamp > ?
                `).get(itemName, terminalRole, afterEnd) || { qty: 0, amount: 0 };
            };

            const getExchangeNet = (itemName, itemId, rangeStart, rangeEnd) => {
                const id = itemId === null || itemId === undefined ? null : Number(itemId);
                const useId = id !== null && Number.isFinite(id);
                return db.prepare(`
                    SELECT
                        COALESCE(SUM(CASE WHEN to_terminal = 'REGULAR' THEN qty ELSE 0 END), 0) -
                        COALESCE(SUM(CASE WHEN from_terminal = 'REGULAR' THEN qty ELSE 0 END), 0) as net_reg,
                        COALESCE(SUM(CASE WHEN to_terminal = 'VIP' THEN qty ELSE 0 END), 0) -
                        COALESCE(SUM(CASE WHEN from_terminal = 'VIP' THEN qty ELSE 0 END), 0) as net_vip
                    FROM terminal_exchanges
                    WHERE ${useId ? 'item_id = ?' : 'item_name = ?'}
                      AND datetime(timestamp) BETWEEN datetime(?) AND datetime(?)
                `).get(useId ? id : itemName, rangeStart, rangeEnd) || { net_reg: 0, net_vip: 0 };
            };

            const getExchangeNetSince = (itemName, itemId, afterEnd) => {
                const id = itemId === null || itemId === undefined ? null : Number(itemId);
                const useId = id !== null && Number.isFinite(id);
                return db.prepare(`
                    SELECT
                        COALESCE(SUM(CASE WHEN to_terminal = 'REGULAR' THEN qty ELSE 0 END), 0) -
                        COALESCE(SUM(CASE WHEN from_terminal = 'REGULAR' THEN qty ELSE 0 END), 0) as net_reg,
                        COALESCE(SUM(CASE WHEN to_terminal = 'VIP' THEN qty ELSE 0 END), 0) -
                        COALESCE(SUM(CASE WHEN from_terminal = 'VIP' THEN qty ELSE 0 END), 0) as net_vip
                    FROM terminal_exchanges
                    WHERE ${useId ? 'item_id = ?' : 'item_name = ?'}
                      AND datetime(timestamp) > datetime(?)
                `).get(useId ? id : itemName, afterEnd) || { net_reg: 0, net_vip: 0 };
            };

            const barSummary = masterItems.map((m) => {
                const name = m.name;

                const storeItem = db.prepare('SELECT id, current_stock, purchase_price FROM store_items WHERE name = ?').get(name) || { id: null, current_stock: 0, purchase_price: 0 };
                const regItem = db.prepare('SELECT id, current_stock, sell_price, is_available FROM regular_items WHERE name = ?').get(name) || { id: null, current_stock: 0, sell_price: 0, is_available: 0 };
                const vipItem = db.prepare('SELECT id, current_stock, sell_price, is_available FROM vip_items WHERE name = ?').get(name) || { id: null, current_stock: 0, sell_price: 0, is_available: 0 };

                const transfersReg = db.prepare(`
                    SELECT COALESCE(SUM(qty), 0) as total
                    FROM store_transfers
                    WHERE target_terminal = 'REGULAR'
                      AND timestamp BETWEEN ? AND ?
                      AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)
                `).get(startSql, endSql, name)?.total || 0;
                const transfersVip = db.prepare(`
                    SELECT COALESCE(SUM(qty), 0) as total
                    FROM store_transfers
                    WHERE target_terminal = 'VIP'
                      AND timestamp BETWEEN ? AND ?
                      AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)
                `).get(startSql, endSql, name)?.total || 0;

                const transfersSinceEndReg = db.prepare(`
                    SELECT COALESCE(SUM(qty), 0) as total
                    FROM store_transfers
                    WHERE target_terminal = 'REGULAR'
                      AND timestamp > ?
                      AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)
                `).get(endSql, name)?.total || 0;
                const transfersSinceEndVip = db.prepare(`
                    SELECT COALESCE(SUM(qty), 0) as total
                    FROM store_transfers
                    WHERE target_terminal = 'VIP'
                      AND timestamp > ?
                      AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)
                `).get(endSql, name)?.total || 0;

                const exchangeRow = getExchangeNet(name, null, startSql, endSql);
                const exchangeReg = Number(exchangeRow.net_reg || 0);
                const exchangeVip = Number(exchangeRow.net_vip || 0);

                const exchangeSinceEndRow = getExchangeNetSince(name, null, endSql);
                const exchangeSinceEndReg = Number(exchangeSinceEndRow.net_reg || 0);
                const exchangeSinceEndVip = Number(exchangeSinceEndRow.net_vip || 0);

                const salesRegStock = getBarSales(name, regItem.id, 'REGULAR', startSql, endSql);
                const salesVipStock = getBarSales(name, vipItem.id, 'VIP', startSql, endSql);

                const salesSinceEndReg = getBarSalesSince(name, regItem.id, 'REGULAR', endSql);
                const salesSinceEndVip = getBarSalesSince(name, vipItem.id, 'VIP', endSql);

                const remainingReg = Number(regItem.current_stock || 0) + Number(salesSinceEndReg.qty || 0) - Number(transfersSinceEndReg || 0) - exchangeSinceEndReg;
                const remainingVip = Number(vipItem.current_stock || 0) + Number(salesSinceEndVip.qty || 0) - Number(transfersSinceEndVip || 0) - exchangeSinceEndVip;

                const openReg = remainingReg - Number(transfersReg || 0) - exchangeReg + Number(salesRegStock.qty || 0);
                const openVip = remainingVip - Number(transfersVip || 0) - exchangeVip + Number(salesVipStock.qty || 0);

                const prevSales = getBarSales(name, regItem.id, 'REGULAR', prevStartSql, prevEndSql);
                const prevSalesVip = getBarSales(name, vipItem.id, 'VIP', prevStartSql, prevEndSql);
                const prevSold = Number(prevSales.qty || 0) + Number(prevSalesVip.qty || 0);
                const currentSold = Number(salesRegStock.qty || 0) + Number(salesVipStock.qty || 0);
                let trend = 'stable';
                if (currentSold > prevSold) trend = 'up';
                else if (currentSold < prevSold) trend = 'down';

                const buyingPrice = Number(storeItem.purchase_price || 0);
                const soldReg = Number(salesRegStock.qty || 0);
                const soldVip = Number(salesVipStock.qty || 0);
                const amountReg = Number(salesRegStock.amount || 0);
                const amountVip = Number(salesVipStock.amount || 0);

                return {
                    store_item_id: storeItem.id ?? null,
                    regular_item_id: regItem.id ?? null,
                    vip_item_id: vipItem.id ?? null,
                    item_name: name,
                    reg_is_available: regItem.is_available === undefined || regItem.is_available === null ? 1 : Number(regItem.is_available) ? 1 : 0,
                    vip_is_available: vipItem.is_available === undefined || vipItem.is_available === null ? 1 : Number(vipItem.is_available) ? 1 : 0,
                    store_qty: Number(storeItem.current_stock || 0),
                    buying_price: buyingPrice,
                    open_reg: openReg,
                    open_vip: openVip,
                    transfer_reg: Number(transfersReg || 0),
                    transfer_vip: Number(transfersVip || 0),
                    exchange_reg: exchangeReg,
                    exchange_vip: exchangeVip,
                    total_reg_qty: openReg + Number(transfersReg || 0) + exchangeReg,
                    total_vip_qty: openVip + Number(transfersVip || 0) + exchangeVip,
                    sold_reg: soldReg,
                    sold_vip: soldVip,
                    price_reg: Number(regItem.sell_price || 0),
                    price_vip: Number(vipItem.sell_price || 0),
                    amount_reg: amountReg,
                    amount_vip: amountVip,
                    cost_reg: soldReg * buyingPrice,
                    cost_vip: soldVip * buyingPrice,
                    revenue_reg: amountReg,
                    revenue_vip: amountVip,
                    profit_reg: amountReg - (soldReg * buyingPrice),
                    profit_vip: amountVip - (soldVip * buyingPrice),
                    trend,
                    remaining_reg: remainingReg,
                    remaining_vip: remainingVip
                };
            });

            const kitchenItems = db.prepare(`
                SELECT
                    id,
                    name,
                    buy_price,
                    sell_price_regular,
                    sell_price_vip,
                    is_available
                FROM items
                WHERE requires_kitchen = 1
                ORDER BY name
            `).all();

            const kitchenSummary = kitchenItems.map(item => {
                const salesReg = hasV2Ledger
                    ? (db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as qty,
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN total_line ELSE 0 END), 0) as amount
                        FROM v2_ledger_events e
                        WHERE item_id = ?
                          AND terminal_role = 'REGULAR'
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) BETWEEN datetime(?) AND datetime(?)
                    `).get(item.id, startSql, endSql) || { qty: 0, amount: 0 })
                    : (db.prepare(`
                        SELECT SUM(qty) as qty, SUM(total_line) as amount
                        FROM ${salesTable}
                        WHERE item_name = ?
                          AND terminal_role = 'REGULAR'
                          AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                          AND timestamp BETWEEN ? AND ?
                    `).get(item.name, startSql, endSql) || { qty: 0, amount: 0 });

                const salesVip = hasV2Ledger
                    ? (db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as qty,
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN total_line ELSE 0 END), 0) as amount
                        FROM v2_ledger_events e
                        WHERE item_id = ?
                          AND terminal_role = 'VIP'
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) BETWEEN datetime(?) AND datetime(?)
                    `).get(item.id, startSql, endSql) || { qty: 0, amount: 0 })
                    : (db.prepare(`
                        SELECT SUM(qty) as qty, SUM(total_line) as amount
                        FROM ${salesTable}
                        WHERE item_name = ?
                          AND terminal_role = 'VIP'
                          AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                          AND timestamp BETWEEN ? AND ?
                    `).get(item.name, startSql, endSql) || { qty: 0, amount: 0 });

                const salesKitchen = hasV2Ledger
                    ? (db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as qty,
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN total_line ELSE 0 END), 0) as amount
                        FROM v2_ledger_events e
                        WHERE item_id = ?
                          AND terminal_role = 'KITCHEN'
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) BETWEEN datetime(?) AND datetime(?)
                    `).get(item.id, startSql, endSql) || { qty: 0, amount: 0 })
                    : (db.prepare(`
                        SELECT SUM(qty) as qty, SUM(total_line) as amount
                        FROM ${salesTable}
                        WHERE item_name = ?
                          AND terminal_role = 'KITCHEN'
                          AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                          AND timestamp BETWEEN ? AND ?
                    `).get(item.name, startSql, endSql) || { qty: 0, amount: 0 });

                const totalQty = (salesReg.qty || 0) + (salesVip.qty || 0) + (salesKitchen.qty || 0);
                const totalAmount = (salesReg.amount || 0) + (salesVip.amount || 0) + (salesKitchen.amount || 0);
                const totalCost = totalQty * (item.buy_price || 0);
                const totalProfit = totalAmount - totalCost;

                const prevDayStart = new Date(new Date(startSql).getTime() - 86400000).toISOString().replace('T', ' ').substring(0, 19);
                const prevDayEnd = new Date(new Date(endSql).getTime() - 86400000).toISOString().replace('T', ' ').substring(0, 19);
                const prevSales = hasV2Ledger
                    ? (db.prepare(`
                        SELECT
                            COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN qty ELSE 0 END), 0) +
                            COALESCE(SUM(CASE WHEN action = 'bill_print' AND NOT EXISTS (
                                SELECT 1
                                FROM v2_ledger_events k
                                WHERE k.session_id = e.session_id
                                  AND k.item_id = e.item_id
                                      AND k.terminal_role = e.terminal_role
                                      AND k.action = 'kitchen_print'
                            ) THEN qty ELSE 0 END), 0) as total
                        FROM v2_ledger_events e
                        WHERE item_id = ?
                          AND terminal_role IN ('REGULAR','VIP')
                          AND action IN ('kitchen_print','bill_print')
                          AND datetime(substr(replace(timestamp,'T',' '), 1, 19)) BETWEEN datetime(?) AND datetime(?)
                    `).get(item.id, prevDayStart, prevDayEnd)?.total || 0)
                    : (db.prepare(`
                        SELECT SUM(qty) as total
                        FROM ${salesTable}
                        WHERE item_name = ?
                          AND ${actionColumn} IN ('order', 'kitchen_print', 'bill_print')
                          AND timestamp BETWEEN ? AND ?
                    `).get(item.name, prevDayStart, prevDayEnd)?.total || 0);
                let trend = 'stable';
                if (totalQty > prevSales) trend = 'up';
                else if (totalQty < prevSales) trend = 'down';

                return {
                    id: item.id,
                    item_name: item.name,
                    purchase_price: item.buy_price,
                    price_regular: item.sell_price_regular,
                    price_vip: item.sell_price_vip,
                    is_available: item.is_available,
                    sold_reg: salesReg.qty || 0,
                    sold_vip: salesVip.qty || 0,
                    sold_kitchen: salesKitchen.qty || 0,
                    amount_reg: salesReg.amount || 0,
                    amount_vip: salesVip.amount || 0,
                    amount_kitchen: salesKitchen.amount || 0,
                    cost_reg: (salesReg.qty || 0) * (item.buy_price || 0),
                    cost_vip: (salesVip.qty || 0) * (item.buy_price || 0),
                    cost_kitchen: (salesKitchen.qty || 0) * (item.buy_price || 0),
                    profit_reg: (salesReg.amount || 0) - ((salesReg.qty || 0) * (item.buy_price || 0)),
                    profit_vip: (salesVip.amount || 0) - ((salesVip.qty || 0) * (item.buy_price || 0)),
                    profit_kitchen: (salesKitchen.amount || 0) - ((salesKitchen.qty || 0) * (item.buy_price || 0)),
                    sold: totalQty,
                    amount: totalAmount,
                    cost: totalCost,
                    profit: totalProfit,
                    trend
                };
            });

            const normalizedBar = (barSummary || []).map((b) => ({
                ...b,
                item_name: normalizeItemName(b.item_name)
            }));
            const normalizedKitchen = (kitchenSummary || []).map((k) => ({
                ...k,
                item_name: normalizeItemName(k.item_name)
            }));

            res.json({ success: true, bar: normalizedBar, kitchen: normalizedKitchen });
        } catch (error) {
            console.error('Cashier global summary error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // CASHIER KITCHEN FOODS (CRUD)
    // ========================================

    router.get('/foods', (req, res) => {
        try {
            const foods = db.prepare(`
                SELECT
                    id,
                    name,
                    category,
                    buy_price,
                    sell_price_regular,
                    sell_price_vip,
                    is_available
                FROM items
                WHERE requires_kitchen = 1
                ORDER BY name
            `).all();

            res.json({ success: true, foods });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/foods', (req, res) => {
        try {
            const { name, sell_price_regular, sell_price_vip, purchase_price } = req.body || {};

            const trimmedName = String(name || '').trim();
            if (!trimmedName) {
                return res.status(400).json({ success: false, error: 'Food name is required' });
            }

            const sellRegular = Number(sell_price_regular);
            const sellVip = sell_price_vip === undefined || sell_price_vip === null || String(sell_price_vip).trim() === '' ? 0 : Number(sell_price_vip);
            const buy = purchase_price === undefined || purchase_price === null ? 0 : Number(purchase_price);

            if (!Number.isFinite(sellRegular) || sellRegular <= 0) {
                return res.status(400).json({ success: false, error: 'Regular selling price must be a positive number' });
            }

            if (!Number.isFinite(sellVip) || sellVip < 0) {
                return res.status(400).json({ success: false, error: 'VIP selling price must be a valid number' });
            }

            if (!Number.isFinite(buy) || buy < 0) {
                return res.status(400).json({ success: false, error: 'Purchase price must be a valid number' });
            }

            const existingKitchen = db
                .prepare('SELECT 1 FROM items WHERE requires_kitchen = 1 AND name = ?')
                .get(trimmedName);
            if (existingKitchen) {
                return res.status(400).json({ success: false, error: 'Food already exists' });
            }

            db.prepare(`
                INSERT INTO items
                    (name, category, buy_price, sell_price_regular, sell_price_vip, stock_type, requires_kitchen, is_available)
                VALUES
                    (?, 'FOOD', ?, ?, ?, 'NONE', 1, 1)
            `).run(trimmedName, buy, sellRegular, sellVip);

            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, details)
                VALUES (?, ?, ?, ?)
            `).run('CASHIER', 'CREATE_FOOD', 'items', `Created FOOD: ${trimmedName}`);

            res.json({ success: true, message: 'Food created successfully' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.put('/foods/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { name, purchase_price, sell_price_regular, sell_price_vip, is_available } = req.body || {};

            const row = db.prepare('SELECT id, name FROM items WHERE id = ? AND requires_kitchen = 1').get(id);
            if (!row) {
                return res.status(404).json({ success: false, error: 'Food not found' });
            }

            const trimmedName = name === undefined ? row.name : String(name || '').trim();
            if (!trimmedName) {
                return res.status(400).json({ success: false, error: 'Food name is required' });
            }

            const buy = purchase_price === undefined || purchase_price === null ? undefined : Number(purchase_price);
            const sellReg = sell_price_regular === undefined || sell_price_regular === null ? undefined : Number(sell_price_regular);
            const sellVip = sell_price_vip === undefined || sell_price_vip === null ? undefined : Number(sell_price_vip);
            const avail = is_available === undefined || is_available === null ? undefined : Number(is_available) ? 1 : 0;

            if (buy !== undefined && (!Number.isFinite(buy) || buy < 0)) {
                return res.status(400).json({ success: false, error: 'Purchase price must be a valid number' });
            }

            if (sellReg !== undefined && (!Number.isFinite(sellReg) || sellReg <= 0)) {
                return res.status(400).json({ success: false, error: 'Regular selling price must be a positive number' });
            }

            if (sellVip !== undefined && (!Number.isFinite(sellVip) || sellVip < 0)) {
                return res.status(400).json({ success: false, error: 'VIP selling price must be a valid number' });
            }

            const sets = [];
            const params = [];

            if (trimmedName !== row.name) {
                const exists = db.prepare('SELECT 1 FROM items WHERE requires_kitchen = 1 AND name = ? AND id != ?').get(trimmedName, id);
                if (exists) {
                    return res.status(400).json({ success: false, error: 'Another food with this name already exists' });
                }
                sets.push('name = ?');
                params.push(trimmedName);
            }

            if (buy !== undefined) {
                sets.push('buy_price = ?');
                params.push(buy);
            }

            if (sellReg !== undefined) {
                sets.push('sell_price_regular = ?');
                params.push(sellReg);
            }

            if (sellVip !== undefined) {
                sets.push('sell_price_vip = ?');
                params.push(sellVip);
            }

            if (avail !== undefined) {
                sets.push('is_available = ?');
                params.push(avail);
            }

            if (sets.length === 0) {
                return res.json({ success: true, message: 'No changes' });
            }

            params.push(id);
            db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = ? AND requires_kitchen = 1`).run(...params);

            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details)
                VALUES (?, ?, ?, ?, ?)
            `).run('CASHIER', 'UPDATE_FOOD', 'items', id, `Updated FOOD: ${row.name} -> ${trimmedName}`);

            res.json({ success: true, message: 'Food updated successfully' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/cashier/inventory/add
     * Add new item to inventory
     */
    router.post('/inventory/add', (req, res) => {
        try {
            const { terminal, name, category, purchase_price, sell_price, stock } = req.body;

            const safeName = normalizeItemName(name);

            if (terminal === 'REGULAR' || terminal === 'VIP') {
                // First ensure item exists in store_items with opening stock
                const existingStore = db.prepare('SELECT id FROM store_items WHERE name = ?').get(safeName);
                if (!existingStore) {
                    db.prepare(`
                        INSERT INTO store_items (name, category, purchase_price, opening_stock)
                        VALUES (?, ?, ?, ?)
                    `).run(safeName, category, purchase_price || 0, stock || 0);
                } else {
                    // Update opening stock if item already exists
                    db.prepare(`
                        UPDATE store_items 
                        SET opening_stock = ?, purchase_price = ?
                        WHERE name = ?
                    `).run(stock || 0, purchase_price || 0, safeName);
                }

                // Then add to terminal table
                const tableName = terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
                const existingTerminal = db.prepare(`SELECT id FROM ${tableName} WHERE name = ?`).get(safeName);
                if (!existingTerminal) {
                    db.prepare(`
                        INSERT INTO ${tableName} (name, category, purchase_price, sell_price, current_stock, is_available)
                        VALUES (?, ?, ?, ?, ?, 1)
                    `).run(safeName, category, purchase_price || 0, sell_price, 0); // Start with 0 current stock
                } else {
                    db.prepare(`
                        UPDATE ${tableName}
                        SET category = ?, purchase_price = ?, sell_price = ?
                        WHERE name = ?
                    `).run(category, purchase_price || 0, sell_price, safeName);
                }
            } else {
                // Kitchen/items table uses different field names
                db.prepare(`
                    INSERT INTO items (name, category, buy_price, sell_price_regular, sell_price_vip, stock_type, requires_kitchen, is_available)
                    VALUES (?, ?, ?, ?, ?, 'NONE', 1, 1)
                `).run(safeName, category, purchase_price || 0, sell_price, 0);
            }

            res.json({
                success: true,
                message: 'Item added successfully'
            });
        } catch (error) {
            console.error('Inventory add error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/inventory/bar-item', (req, res) => {
        try {
            const { original_name, name, category, purchase_price, sell_price_regular, sell_price_vip } = req.body || {};

            const safeName = normalizeItemName(name);
            if (!safeName) {
                return res.status(400).json({ success: false, error: 'Item name is required' });
            }

            const safeOriginalNameRaw = original_name === undefined || original_name === null ? '' : String(original_name);
            const safeOriginalName = normalizeItemName(safeOriginalNameRaw);
            const isRename = !!safeOriginalName && safeOriginalName.toLowerCase() !== safeName.toLowerCase();

            const buy = purchase_price === undefined || purchase_price === null || String(purchase_price).trim() === '' ? 0 : Number(purchase_price);
            const sellReg = sell_price_regular === undefined || sell_price_regular === null || String(sell_price_regular).trim() === '' ? NaN : Number(sell_price_regular);
            const sellVipRaw = sell_price_vip === undefined || sell_price_vip === null || String(sell_price_vip).trim() === '' ? undefined : Number(sell_price_vip);

            if (!Number.isFinite(buy) || buy < 0) {
                return res.status(400).json({ success: false, error: 'Purchase price must be a valid number' });
            }

            if (!Number.isFinite(sellReg) || sellReg < 0) {
                return res.status(400).json({ success: false, error: 'Regular sell price must be a valid number' });
            }

            const sellVip = sellVipRaw === undefined ? sellReg : sellVipRaw;
            if (!Number.isFinite(sellVip) || sellVip < 0) {
                return res.status(400).json({ success: false, error: 'VIP sell price must be a valid number' });
            }

            const categoryTrimmed = String(category || '').trim();

            const created = { store: false, regular: false, vip: false };

            const tx = db.transaction(() => {
                // If renaming, do it first so subsequent updates apply to the new name
                if (isRename) {
                    // Update core tables
                    db.prepare(`UPDATE store_items SET name = ? WHERE name = ? COLLATE NOCASE`).run(safeName, safeOriginalName);
                    db.prepare(`UPDATE regular_items SET name = ? WHERE name = ? COLLATE NOCASE`).run(safeName, safeOriginalName);
                    db.prepare(`UPDATE vip_items SET name = ? WHERE name = ? COLLATE NOCASE`).run(safeName, safeOriginalName);

                    // Best-effort update related tables that store item_name
                    try {
                        db.prepare(`UPDATE daily_opening_stock_terminals SET item_name = ? WHERE item_name = ? COLLATE NOCASE`).run(safeName, safeOriginalName);
                    } catch (e) {
                        // ignore
                    }

                    try {
                        // terminal_exchanges may not exist in older DBs
                        db.prepare(`UPDATE terminal_exchanges SET item_name = ? WHERE item_name = ? COLLATE NOCASE`).run(safeName, safeOriginalName);
                    } catch (e) {
                        // ignore
                    }
                }

                const storeRow = db.prepare('SELECT id, category FROM store_items WHERE name = ?').get(safeName);
                if (!storeRow) {
                    created.store = true;
                    db.prepare(`
                        INSERT INTO store_items (name, category, purchase_price, current_stock)
                        VALUES (?, ?, ?, 0)
                    `).run(safeName, categoryTrimmed || 'BEVERAGES', buy);
                } else {
                    const nextCategory = categoryTrimmed || storeRow.category;
                    db.prepare(`
                        UPDATE store_items
                        SET category = ?, purchase_price = ?
                        WHERE id = ?
                    `).run(nextCategory, buy, storeRow.id);
                }

                const regRow = db.prepare('SELECT id, category FROM regular_items WHERE name = ?').get(safeName);
                if (!regRow) {
                    created.regular = true;
                    db.prepare(`
                        INSERT INTO regular_items (name, category, purchase_price, sell_price, current_stock, is_available)
                        VALUES (?, ?, ?, ?, 0, 1)
                    `).run(safeName, categoryTrimmed || 'BEVERAGES', buy, sellReg);
                } else {
                    const nextCategory = categoryTrimmed || regRow.category;
                    db.prepare(`
                        UPDATE regular_items
                        SET category = ?, purchase_price = ?, sell_price = ?
                        WHERE id = ?
                    `).run(nextCategory, buy, sellReg, regRow.id);
                }

                const vipRow = db.prepare('SELECT id, category FROM vip_items WHERE name = ?').get(safeName);
                if (!vipRow) {
                    created.vip = true;
                    db.prepare(`
                        INSERT INTO vip_items (name, category, purchase_price, sell_price, current_stock, is_available)
                        VALUES (?, ?, ?, ?, 0, 1)
                    `).run(safeName, categoryTrimmed || 'BEVERAGES', buy, sellVip);
                } else {
                    const nextCategory = categoryTrimmed || vipRow.category;
                    db.prepare(`
                        UPDATE vip_items
                        SET category = ?, purchase_price = ?, sell_price = ?
                        WHERE id = ?
                    `).run(nextCategory, buy, sellVip, vipRow.id);
                }

                try {
                    db.prepare(`
                        UPDATE daily_opening_stock_terminals
                        SET purchase_price = ?
                        WHERE item_name = ?
                    `).run(buy, safeName);
                } catch (e) {
                    // ignore
                }
            });

            tx();

            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, details)
                VALUES (?, ?, ?, ?)
            `).run(
                'CASHIER',
                'UPSERT_BAR_ITEM',
                'store_items',
                `name=${safeName}; buy=${buy}; sell_reg=${sellReg}; sell_vip=${sellVip}; created_store=${created.store ? 1 : 0}; created_regular=${created.regular ? 1 : 0}; created_vip=${created.vip ? 1 : 0}`
            );

            res.json({ success: true, message: isRename ? 'Bar item renamed successfully' : 'Bar item updated successfully', item_name: safeName });
        } catch (error) {
            console.error('Bar item update error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.patch('/inventory/bar-item/availability', (req, res) => {
        try {
            const name = normalizeItemName(req.body?.name);
            const flagRaw = req.body?.is_available;
            const flag = Number(flagRaw) ? 1 : 0;
            if (!name) {
                return res.status(400).json({ success: false, error: 'name is required' });
            }

            const tx = db.transaction(() => {
                const reg = db.prepare(`UPDATE regular_items SET is_available = ? WHERE name = ? COLLATE NOCASE`).run(flag, name);
                const vip = db.prepare(`UPDATE vip_items SET is_available = ? WHERE name = ? COLLATE NOCASE`).run(flag, name);
                return { reg: reg.changes || 0, vip: vip.changes || 0 };
            });

            const changes = tx();
            if (!changes.reg && !changes.vip) {
                return res.status(404).json({ success: false, error: 'Item not found in regular_items/vip_items' });
            }

            res.json({ success: true, name, is_available: flag, updated: changes });
        } catch (error) {
            console.error('Bar item availability error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PUT /api/cashier/inventory/:id
     * Update existing item
     */
    router.put('/inventory/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { terminal, name, category, purchase_price, sell_price, stock } = req.body;

            const safeName = normalizeItemName(name);
            console.log('🔧 Inventory update request:', { id, terminal, name: safeName, stock });

            // For REGULAR and VIP terminals, update opening_stock in store_items instead of current_stock
            if (terminal === 'REGULAR' || terminal === 'VIP') {
                // First, get the current item name from terminal table
                const tableName = terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
                const currentItem = db.prepare(`SELECT name FROM ${tableName} WHERE id = ?`).get(id);
                
                if (!currentItem) {
                    return res.status(404).json({ success: false, error: 'Item not found in terminal table' });
                }
                
                console.log('📦 Current item name:', currentItem.name);
                
                // Update opening stock in store_items using the current name
                const updateResult = db.prepare(`
                    UPDATE store_items 
                    SET opening_stock = ? 
                    WHERE name = ?
                `).run(stock || 0, currentItem.name);
                
                console.log('📊 Store items update result:', { changes: updateResult.changes });
                
                if (updateResult.changes === 0) {
                    // If no store item exists, create one
                    db.prepare(`
                        INSERT INTO store_items (name, category, purchase_price, opening_stock)
                        VALUES (?, ?, ?, ?)
                    `).run(currentItem.name, category || 'BEVERAGES', purchase_price || 0, stock || 0);
                    console.log('✅ Created new store item');
                }
                
                // Also update the terminal item info (name, category, prices)
                db.prepare(`
                    UPDATE ${tableName} 
                    SET name = ?, category = ?, purchase_price = ?, sell_price = ?
                    WHERE id = ?
                `).run(
                    safeName,
                    category,
                    purchase_price || 0,
                    sell_price,
                    id
                );
                
                console.log('✅ Updated terminal item');
            } else {
                // For KITCHEN items, update as before
                db.prepare(`
                    UPDATE items 
                    SET name = ?, category = ?, buy_price = ?, sell_price_regular = ?
                    WHERE id = ?
                `).run(
                    safeName,
                    category,
                    purchase_price || 0,
                    sell_price,
                    id
                );
            }

            res.json({ success: true, message: 'Item updated successfully' });
        } catch (error) {
            console.error('Inventory update error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * DELETE /api/cashier/inventory/:id
     * Delete an inventory item
     */
    router.delete('/inventory/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { terminal } = req.query;

            let tableName;
            if (terminal === 'REGULAR') {
                tableName = 'regular_items';
            } else if (terminal === 'VIP') {
                tableName = 'vip_items';
            } else if (terminal === 'KITCHEN') {
                tableName = 'items';
            } else {
                return res.status(400).json({ success: false, error: 'Invalid terminal specified' });
            }

            // Delete the item
            const result = db.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);

            if (result.changes === 0) {
                return res.status(404).json({ success: false, error: 'Item not found' });
            }

            // Log the deletion in audit_log
            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details)
                VALUES (?, ?, ?, ?, ?)
            `).run(
                'CASHIER',
                'DELETE_ITEM',
                tableName,
                id,
                `Deleted item from ${terminal} inventory`
            );

            res.json({ success: true, message: 'Item deleted successfully' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PATCH /api/cashier/inventory/:id/stock
     * Adjust stock level
     */
    router.patch('/inventory/:id/stock', (req, res) => {
        try {
            const { id } = req.params;
            const { terminal, adjustment, reason } = req.body;

            let tableName, stockField;
            if (terminal === 'REGULAR' || terminal === 'VIP') {
                tableName = terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
                stockField = 'current_stock';
            } else {
                tableName = 'items';
                stockField = 'stock_type';  // items table doesn't track stock
                return res.status(400).json({ success: false, error: 'Stock adjustments not supported for KITCHEN items' });
            }

            // Get current stock
            const item = db.prepare(`SELECT ${stockField} FROM ${tableName} WHERE id = ?`).get(id);
            const newStock = (item[stockField] || 0) + adjustment;

            // Update stock
            db.prepare(`UPDATE ${tableName} SET ${stockField} = ? WHERE id = ?`).run(newStock, id);

            // Log the adjustment in audit_log
            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details)
                VALUES (?, ?, ?, ?, ?)
            `).run(
                'CASHIER',
                'STOCK_ADJUSTMENT',
                tableName,
                id,
                `Adjusted stock by ${adjustment}. Reason: ${reason || 'N/A'}`
            );

            res.json({
                success: true,
                message: 'Stock adjusted successfully',
                newStock
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // DAILY SHEET ACCESS
    // ========================================

    /**
     * GET /api/cashier/daily-sheet
     * Get daily sheet with filtering options
     */
    const dailySheetHandler = (req, res) => {
        try {
            const { startDate, endDate, date, terminal, waiter_id, collected, actionType } = req.query;

            console.log('📅 [CASHIER] Daily Sheet Request:', { startDate, endDate, date, terminal, waiter_id, collected, actionType });

            const term = terminal ? String(terminal).toUpperCase() : 'ALL';
            const kitchenFilter = term === 'KITCHEN';
            const requiresKitchenWhere = `item_id IN (SELECT id FROM items WHERE requires_kitchen = 1)`;

            const useV2 = hasV2Ledger();
            if (useV2) {
                ensureV2LedgerCollectionColumns();
            }

            const baseTable = useV2 ? 'v2_ledger_events' : 'daily_sheet';
            const actionColumn = useV2 ? 'action' : 'action_type';

            let query = `
                SELECT t.*, w.name as current_waiter_name 
                FROM ${baseTable} t
                LEFT JOIN waiters w ON t.waiter_id = w.id
                WHERE 1=1
            `;
            const params = [];

            const businessDay = getBusinessDayFilter();
            let start = businessDay.start;
            let end = businessDay.end;

            if (startDate && endDate) {
                start = getBusinessDayFilter(String(startDate)).start;
                end = getBusinessDayFilter(String(endDate)).end;
            } else if (date) {
                start = getBusinessDayFilter(String(date)).start;
                end = getBusinessDayFilter(String(date)).end;
            }

            if (useV2) {
                query += ' AND datetime(timestamp) >= datetime(?) AND datetime(timestamp) <= datetime(?)';
            } else {
                query += ' AND datetime(timestamp) >= datetime(?) AND datetime(timestamp) <= datetime(?)';
            }
            params.push(start, end);

            if (term && term !== 'ALL' && !kitchenFilter) {
                query += ' AND terminal_role = ?';
                params.push(term);

                // If filtering a bar terminal, exclude kitchen-required items.
                // Those should be reported under Kitchen to avoid duplicates across terminal filters.
                if (term === 'REGULAR' || term === 'VIP') {
                    query += ` AND item_id NOT IN (SELECT id FROM items WHERE requires_kitchen = 1)`;
                }
            }

            if (kitchenFilter) {
                query += ` AND ${requiresKitchenWhere}`;
            }

            if (waiter_id) {
                query += ' AND waiter_id = ?';
                params.push(waiter_id);
            }

            const actionTypeStr = actionType ? String(actionType).toLowerCase() : 'all';
            if (actionTypeStr && actionTypeStr !== 'all') {
                query += ` AND ${actionColumn} = ?`;
                params.push(actionTypeStr);
            }

            if (collected !== undefined) {
                if (useV2) {
                    query += ' AND collected = ?';
                    params.push(collected);
                } else {
                    query += ' AND collected = ?';
                    params.push(collected);
                }
            }

            query += ' ORDER BY datetime(timestamp) DESC';

            console.log('  → SQL:', query);
            console.log('  → Params:', params);

            const rows = db.prepare(query).all(...params);

            let records = rows;
            if (useV2) {
                records = rows.map((r) => ({
                    ...r,
                    action_type: r.action,
                    waiter_name: r.current_waiter_name || r.waiter_name,
                    collected: r.collected === undefined || r.collected === null ? 0 : r.collected,
                    collected_by: r.collected_by || null,
                    collected_at: r.collected_at || null
                }));
            } else {
                records = rows.map((r) => ({
                    ...r,
                    waiter_name: r.current_waiter_name || r.waiter_name
                }));
            }

            let normalizedRecords = records;

            if (kitchenFilter) {
                normalizedRecords = records.map((r) => ({ ...r, terminal_role: 'KITCHEN' }));
            } else if (term === 'ALL') {
                const kitchenIds = new Set(
                    db.prepare('SELECT id FROM items WHERE requires_kitchen = 1').all().map((row) => Number(row.id))
                );
                normalizedRecords = records.map((r) => {
                    const id = r && r.item_id !== undefined && r.item_id !== null ? Number(r.item_id) : NaN;
                    if (Number.isFinite(id) && kitchenIds.has(id)) {
                        return { ...r, terminal_role: 'KITCHEN' };
                    }
                    return r;
                });
            }

            console.log('  → Returned', normalizedRecords.length, 'records');

            res.json({ success: true, records: normalizedRecords });
        } catch (error) {
            console.error('❌ [CASHIER] Daily sheet error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    };

    router.get('/daily-sheet', dailySheetHandler);
    router.get('/v2/daily-sheet', dailySheetHandler);

    /**
     * GET /api/cashier/daily-sheet/calendar
     * Get daily summaries for calendar view
     */
    router.get('/daily-sheet/calendar', (req, res) => {
        try {
            const { month } = req.query; // Format: 2026-01

            const summaries = db.prepare(`
        SELECT 
          date(timestamp) as date,
          COUNT(*) as total_transactions,
          SUM(CASE WHEN action_type = 'bill_print' THEN total_line ELSE 0 END) as total_revenue,
          SUM(CASE WHEN action_type = 'bill_print' AND collected = 1 THEN 1 ELSE 0 END) as collected_count,
          SUM(CASE WHEN action_type = 'bill_print' THEN 1 ELSE 0 END) as bill_count
        FROM daily_sheet
        WHERE strftime('%Y-%m', timestamp) = ?
        GROUP BY date(timestamp)
        ORDER BY date
      `).all(month);

            res.json({ success: true, summaries });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/cashier/daily-sheet/bulk-mark-collected
     * Mark all pending bills for a specific waiter as collected
     */
    const bulkMarkCollectedHandler = (req, res) => {
        try {
            const { waiter_id, waiter_name, startDate, endDate, cashier_name } = req.body;

            if (!waiter_id && !waiter_name) {
                return res.status(400).json({ success: false, error: 'waiter_id or waiter_name is required' });
            }

            const useV2 = hasV2Ledger();
            if (useV2) {
                ensureV2LedgerCollectionColumns();
                const start = startDate ? getBusinessDayFilter(String(startDate)).start : getBusinessDayFilter().start;
                const end = endDate ? getBusinessDayFilter(String(endDate)).end : getBusinessDayFilter().end;

                const affectedTables = db.prepare(`
                    SELECT DISTINCT table_id FROM v2_ledger_events
                    WHERE (waiter_id = ? OR waiter_name = ?)
                    AND action = 'kitchen_print'
                    AND datetime(timestamp) BETWEEN datetime(?) AND datetime(?)
                    AND COALESCE(collected, 0) = 0
                `).all(waiter_id || -1, waiter_name, start, end);

                db.prepare(`
                    UPDATE v2_ledger_events
                    SET collected = 1, collected_by = ?, collected_at = ?
                    WHERE (waiter_id = ? OR waiter_name = ?)
                    AND action = 'kitchen_print'
                    AND datetime(timestamp) BETWEEN datetime(?) AND datetime(?)
                    AND COALESCE(collected, 0) = 0
                `).run(cashier_name, getEATTimestamp(), waiter_id || -1, waiter_name, start, end);

                const updateTable = db.prepare(`
                    UPDATE tables
                    SET status = 'available', opened_at = NULL, closed_at = NULL
                    WHERE id = ? AND status = 'billed'
                `);

                affectedTables.forEach(row => {
                    if (row.table_id) updateTable.run(row.table_id);
                });

                return res.json({ success: true, message: `All bills for ${waiter_name} marked as collected` });
            }

            const affectedTables = db.prepare(`
                SELECT DISTINCT table_id FROM daily_sheet
                WHERE (waiter_id = ? OR waiter_name = ?) 
                AND action_type = 'kitchen_print'
                AND date(timestamp) BETWEEN date(?) AND date(?)
                AND collected = 0
            `).all(waiter_id || -1, waiter_name, startDate, endDate);

            db.prepare(`
                UPDATE daily_sheet 
                SET collected = 1, collected_by = ?, collected_at = ?
                WHERE (waiter_id = ? OR waiter_name = ?) 
                AND action_type = 'kitchen_print'
                AND date(timestamp) BETWEEN date(?) AND date(?)
                AND collected = 0
            `).run(cashier_name, getEATTimestamp(), waiter_id || -1, waiter_name, startDate, endDate);

            const updateTable = db.prepare(`
                UPDATE tables 
                SET status = 'available', opened_at = NULL, closed_at = NULL
                WHERE id = ? AND status = 'billed'
            `);

            affectedTables.forEach(row => {
                if (row.table_id) updateTable.run(row.table_id);
            });

            res.json({ success: true, message: `All bills for ${waiter_name} marked as collected` });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    };

    router.post('/daily-sheet/bulk-mark-collected', bulkMarkCollectedHandler);
    router.post('/v2/daily-sheet/bulk-mark-collected', bulkMarkCollectedHandler);

    /**
     * POST /api/cashier/daily-sheet/:id/mark-collected
     * Mark a bill as collected
     */
    const markCollectedHandler = (req, res) => {
        try {
            const { id } = req.params;
            const { cashier_name } = req.body;

            const useV2 = hasV2Ledger();
            if (useV2) {
                ensureV2LedgerCollectionColumns();
                const record = db.prepare('SELECT table_id FROM v2_ledger_events WHERE id = ?').get(id);
                db.prepare(`
                    UPDATE v2_ledger_events
                    SET collected = 1, collected_by = ?, collected_at = ?
                    WHERE id = ?
                `).run(cashier_name, getEATTimestamp(), id);

                if (record && record.table_id) {
                    db.prepare(`
                        UPDATE tables
                        SET status = 'available', opened_at = NULL, closed_at = NULL
                        WHERE id = ? AND status = 'billed'
                    `).run(record.table_id);
                }

                return res.json({ success: true, message: 'Marked as collected' });
            }

            const record = db.prepare('SELECT table_id FROM daily_sheet WHERE id = ?').get(id);

            db.prepare(`
                UPDATE daily_sheet 
                SET collected = 1, collected_by = ?, collected_at = ?
                WHERE id = ?
            `).run(cashier_name, getEATTimestamp(), id);

            if (record && record.table_id) {
                db.prepare(`
                    UPDATE tables 
                    SET status = 'available', opened_at = NULL, closed_at = NULL
                    WHERE id = ? AND status = 'billed'
                `).run(record.table_id);
            }

            res.json({ success: true, message: 'Marked as collected' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    };

    router.post('/daily-sheet/:id/mark-collected', markCollectedHandler);
    router.post('/v2/daily-sheet/:id/mark-collected', markCollectedHandler);

    /**
     * POST /api/cashier/daily-sheet/:id/unmark-collected
     * Unmark a bill as collected
     */
    const unmarkCollectedHandler = (req, res) => {
        try {
            const { id } = req.params;

            const useV2 = hasV2Ledger();
            if (useV2) {
                ensureV2LedgerCollectionColumns();
                db.prepare(`
                    UPDATE v2_ledger_events
                    SET collected = 0, collected_by = NULL, collected_at = NULL
                    WHERE id = ?
                `).run(id);
                return res.json({ success: true, message: 'Unmarked as collected' });
            }

            db.prepare(`
        UPDATE daily_sheet 
        SET collected = 0, collected_by = NULL, collected_at = NULL
        WHERE id = ?
      `).run(id);

            res.json({ success: true, message: 'Unmarked as collected' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    };

    router.post('/daily-sheet/:id/unmark-collected', unmarkCollectedHandler);
    router.post('/v2/daily-sheet/:id/unmark-collected', unmarkCollectedHandler);

    const ghostDeleteDailySheetHandler = (req, res) => {
        try {
            const { id } = req.params;
            const { ghost_waiter_id, ghost_user_id, ghost_name, reason } = req.body || {};
            const ghostId = ghost_waiter_id || ghost_user_id;

            if (!ghostId && !ghost_name) {
                return res.status(403).json({ success: false, error: 'Ghost user authorization required' });
            }

            const ghost = db.prepare(`
                SELECT id, name, is_ghost
                FROM waiters
                WHERE is_active = 1
                  AND is_ghost = 1
                  AND (? IS NULL OR id = ?)
                  AND (? IS NULL OR name = ?)
                ORDER BY id
                LIMIT 1
            `).get(ghostId || null, ghostId || null, ghost_name || null, ghost_name || null);

            if (!ghost) {
                return res.status(403).json({ success: false, error: 'Ghost user authorization required' });
            }

            const useV2 = hasV2Ledger();
            if (useV2) {
                ensureV2LedgerCollectionColumns();
                const record = db.prepare('SELECT * FROM v2_ledger_events WHERE id = ?').get(id);
                if (!record) {
                    return res.status(404).json({ success: false, error: 'Daily sheet record not found' });
                }

                const tx = db.transaction(() => {
                    db.prepare('DELETE FROM v2_ledger_events WHERE id = ?').run(id);
                    db.prepare(`
                        INSERT INTO audit_log (user_id, user_name, action, table_name, record_id, old_value, details, timestamp)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `).run(
                        ghost.id,
                        ghost.name,
                        'GHOST_DELETE_DAILY_SHEET_RECORD',
                        'v2_ledger_events',
                        id,
                        JSON.stringify(record),
                        reason || 'Ghost deletion from daily sheet',
                        getEATTimestamp()
                    );
                });

                tx();
                return res.json({ success: true, message: 'Daily sheet record deleted by ghost user', deleted: record });
            }

            const record = db.prepare('SELECT * FROM daily_sheet WHERE id = ?').get(id);
            if (!record) {
                return res.status(404).json({ success: false, error: 'Daily sheet record not found' });
            }

            const tx = db.transaction(() => {
                db.prepare('DELETE FROM daily_sheet WHERE id = ?').run(id);
                db.prepare(`
                    INSERT INTO audit_log (user_id, user_name, action, table_name, record_id, old_value, details, timestamp)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                    ghost.id,
                    ghost.name,
                    'GHOST_DELETE_DAILY_SHEET_RECORD',
                    'daily_sheet',
                    id,
                    JSON.stringify(record),
                    reason || 'Ghost deletion from daily sheet',
                    getEATTimestamp()
                );
            });

            tx();
            res.json({ success: true, message: 'Daily sheet record deleted by ghost user', deleted: record });
        } catch (error) {
            console.error('Ghost delete daily sheet error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    };

    router.delete('/daily-sheet/:id/ghost-delete', ghostDeleteDailySheetHandler);
    router.delete('/v2/daily-sheet/:id/ghost-delete', ghostDeleteDailySheetHandler);

    // ========================================
    // CASHIER STATS
    // ========================================

    /**
     * GET /api/cashier/stats/today
     * Get today's statistics
     */
    router.get('/stats/today', (req, res) => {
        try {
            // Use business day filter for today's stats
            const businessDay = require('../utils/timezone').getBusinessDayFilter();
            const start = businessDay.start;
            const end = businessDay.end;

            const stats = db.prepare(`
        SELECT 
            COUNT(*) as total_bills,
            SUM(total_line) as total_revenue,
            SUM(CASE WHEN collected = 1 THEN total_line ELSE 0 END) as collected_revenue,
            COUNT(CASE WHEN collected = 1 THEN 1 ELSE 0 END) as collected_bills,
            COUNT(CASE WHEN collected = 0 THEN 1 ELSE 0 END) as pending_bills
        FROM daily_sheet
        WHERE timestamp BETWEEN ? AND ?
      `).get(start, end);

            console.log('📊 Stats (business day adjusted):', { start, end, businessDay });

            res.json({ success: true, stats });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/cashier/collection-report
     * Get collection report for date range
     */
    router.get('/collection-report', (req, res) => {
        try {
            const { startDate, endDate } = req.query;

            // Use business day filter if not provided
            const businessDay = require('../utils/timezone').getBusinessDayFilter();
            const start = startDate ? require('../utils/timezone').getBusinessDayFilter(startDate).start : businessDay.start;
            const end = endDate ? require('../utils/timezone').getBusinessDayFilter(endDate).end : businessDay.end;

            const report = db.prepare(`
                SELECT 
                    date(timestamp) as date,
                    COUNT(*) as total_bills,
                    SUM(total_line) as total_revenue,
                    SUM(CASE WHEN collected = 1 THEN total_line ELSE 0 END) as collected_revenue,
                    COUNT(CASE WHEN collected = 1 THEN 1 ELSE 0 END) as collected_bills,
                    COUNT(CASE WHEN collected = 0 THEN 1 ELSE 0 END) as pending_bills
                FROM daily_sheet
                WHERE timestamp BETWEEN ? AND ?
                GROUP BY date(timestamp)
                ORDER BY date
            `).all(start, end);

            console.log('📊 Collection report (business day adjusted):', { start, end, startDate, endDate, businessDay, rows: report.length });

            res.json({ success: true, report });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Debug: log registered routes
    console.log('🛣️ Cashier routes registered:', router.stack.map(r => r.route?.path || (r.regexp && r.regexp.toString())).filter(Boolean));

    return router;
};
