const express = require('express');
const dbManager = require('../database/db');
const multer = require('multer');
const path = require('path');

// Configure multer for photo uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/photos'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'waiter-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

module.exports = () => {
    const router = express.Router();

    /**
     * GET /api/admin/waiters
     * Get all waiters
     */
    router.get('/waiters', (req, res) => {
        try {
            const db = dbManager.getDatabase();
            const waiters = db.prepare(`
          SELECT id, name, passcode, photo_path, role, is_active, created_at, is_ghost
          FROM waiters
          WHERE is_ghost = 0
          ORDER BY created_at DESC
        `).all();

            res.json({
                success: true,
                waiters: waiters.map(w => ({
                    id: w.id,
                    name: w.name,
                    passcode: w.passcode,
                    photo: w.photo_path,
                    role: w.role,
                    isActive: w.is_active === 1,
                    createdAt: w.created_at
                }))
            });
        } catch (error) {
            console.error('Get waiters error:', error);
            res.status(500).json({ success: false, error: 'Failed to fetch waiters' });
        }
    });

    /**
     * POST /api/admin/waiters
     * Create new waiter
     */
    router.post('/waiters', upload.single('photo'), (req, res) => {
        try {
            const { name, passcode, role } = req.body;

            // Validate input
            if (!name || !passcode || !role) {
                return res.status(400).json({
                    success: false,
                    error: 'Name, passcode, and role are required'
                });
            }

            // Validate passcode (must be exactly 6 digits)
            if (!/^\d{6}$/.test(passcode)) {
                return res.status(400).json({
                    success: false,
                    error: 'Passcode must be exactly 6 digits'
                });
            }

            // Validate role
            const validRoles = ['WAITER', 'CASHIER', 'ADMIN'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid role'
                });
            }

            const db = dbManager.getDatabase();

            // Check if passcode already exists
            const existing = db.prepare('SELECT id FROM waiters WHERE passcode = ?').get(passcode);
            if (existing) {
                return res.status(400).json({
                    success: false,
                    error: 'Passcode already in use'
                });
            }

            // Insert new waiter
            const photoPath = req.file ? `/uploads/photos/${req.file.filename}` : null;
            const result = db.prepare(`
          INSERT INTO waiters (name, passcode, photo_path, role, is_active)
          VALUES (?, ?, ?, ?, 1)
        `).run(name, passcode, photoPath, role);

            // Log in audit
            db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details)
          VALUES (?, ?, ?, ?, ?)
        `).run(null, 'ADMIN', 'CREATE_WAITER', 'waiters', `Created staff: ${name}`);

            res.json({
                success: true,
                waiter: {
                    id: result.lastInsertRowid,
                    name,
                    passcode,
                    photo: photoPath,
                    role,
                    isActive: true
                }
            });

        } catch (error) {
            console.error('Create waiter error:', error);
            res.status(500).json({ success: false, error: 'Failed to create waiter' });
        }
    });

    /**
     * PUT /api/admin/waiters/:id
     * Update waiter
     */
    router.put('/waiters/:id', upload.single('photo'), (req, res) => {
        try {
            const { id } = req.params;
            const { name, passcode, role, isActive } = req.body;

            const db = dbManager.getDatabase();

            // Check if waiter exists
            const waiter = db.prepare('SELECT * FROM waiters WHERE id = ?').get(id);
            if (!waiter) {
                return res.status(404).json({ success: false, error: 'Waiter not found' });
            }

            // Validate passcode if provided
            if (passcode && !/^\d{6}$/.test(passcode)) {
                return res.status(400).json({
                    success: false,
                    error: 'Passcode must be exactly 6 digits'
                });
            }

            // Validate role if provided
            const validRoles = ['WAITER', 'CASHIER', 'ADMIN'];
            if (role && !validRoles.includes(role)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid role'
                });
            }

            // Check if new passcode is already in use by another waiter
            if (passcode && passcode !== waiter.passcode) {
                const existing = db.prepare('SELECT id FROM waiters WHERE passcode = ? AND id != ?').get(passcode, id);
                if (existing) {
                    return res.status(400).json({
                        success: false,
                        error: 'Passcode already in use'
                    });
                }
            }

            // Build update query
            const updates = [];
            const values = [];

            if (name) {
                updates.push('name = ?');
                values.push(name);
            }
            if (passcode) {
                updates.push('passcode = ?');
                values.push(passcode);
            }
            if (role) {
                updates.push('role = ?');
                values.push(role);
            }
            if (isActive !== undefined) {
                updates.push('is_active = ?');
                // Handle both boolean and string "true"/"false" from FormData
                const isActiveBool = isActive === true || isActive === 'true' || isActive === '1';
                values.push(isActiveBool ? 1 : 0);
            }
            if (req.file) {
                updates.push('photo_path = ?');
                values.push(`/uploads/photos/${req.file.filename}`);
            }

            if (updates.length === 0) {
                return res.status(400).json({ success: false, error: 'No fields to update' });
            }

            values.push(id);
            const query = `UPDATE waiters SET ${updates.join(', ')} WHERE id = ?`;
            
            const tx = db.transaction(() => {
                db.prepare(query).run(...values);

                // If name was changed, update all historical records that store waiter_name redundantly
                if (name && name !== waiter.name) {
                    console.log(`[ADMIN] Renaming staff (ID: ${id}) from "${waiter.name}" to "${name}". Updating historical records...`);
                    
                    // 1. Daily Sheet
                    db.prepare('UPDATE daily_sheet SET waiter_name = ? WHERE waiter_id = ?').run(name, id);
                    
                    // 2. V2 Sessions
                    db.prepare('UPDATE v2_table_sessions SET opened_by_waiter_name = ? WHERE opened_by_waiter_id = ?').run(name, id);
                    
                    // 3. V2 Session Items
                    db.prepare('UPDATE v2_session_items SET added_by_waiter_name = ? WHERE added_by_waiter_id = ?').run(name, id);
                    
                    // 4. V2 Ledger Events (Central truth for new reports)
                    db.prepare('UPDATE v2_ledger_events SET waiter_name = ? WHERE waiter_id = ?').run(name, id);
                    
                    console.log(`[ADMIN] Successfully updated historical records for staff ID: ${id}`);
                }
            });

            tx();

            // Log in audit
            db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details)
          VALUES (?, ?, ?, ?, ?)
        `).run(null, 'ADMIN', 'UPDATE_WAITER', 'waiters', `Updated staff ID: ${id}`);

            // Get updated waiter
            const updated = db.prepare('SELECT * FROM waiters WHERE id = ?').get(id);

            res.json({
                success: true,
                waiter: {
                    id: updated.id,
                    name: updated.name,
                    passcode: updated.passcode,
                    photo: updated.photo_path,
                    role: updated.role,
                    isActive: updated.is_active === 1
                }
            });

        } catch (error) {
            console.error('Update waiter error:', error);
            res.status(500).json({ success: false, error: 'Failed to update waiter' });
        }
    });

    /**
     * DELETE /api/admin/waiters/:id
     * Soft delete waiter (set is_active = 0)
     */
    router.delete('/waiters/:id', (req, res) => {
        try {
            const { id } = req.params;
            const db = dbManager.getDatabase();

            // Check if waiter exists
            const waiter = db.prepare('SELECT * FROM waiters WHERE id = ?').get(id);
            if (!waiter) {
                return res.status(404).json({ success: false, error: 'Waiter not found' });
            }

            // Soft delete
            db.prepare('UPDATE waiters SET is_active = 0 WHERE id = ?').run(id);

            // Log in audit
            db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details)
          VALUES (?, ?, ?, ?, ?)
        `).run(null, 'ADMIN', 'DELETE_WAITER', 'waiters', `Deleted staff: ${waiter.name}`);

            res.json({ success: true, message: 'Waiter deleted successfully' });

        } catch (error) {
            console.error('Delete waiter error:', error);
            res.status(500).json({ success: false, error: 'Failed to delete waiter' });
        }
    });

    /**
     * POST /api/admin/waiters/:id/reset-pin
     * Reset waiter PIN
     */
    router.post('/waiters/:id/reset-pin', (req, res) => {
        try {
            const { id } = req.params;
            const { newPasscode } = req.body;

            // Validate passcode
            if (!newPasscode || !/^\d{6}$/.test(newPasscode)) {
                return res.status(400).json({
                    success: false,
                    error: 'Passcode must be exactly 6 digits'
                });
            }

            const db = dbManager.getDatabase();

            // Check if waiter exists
            const waiter = db.prepare('SELECT * FROM waiters WHERE id = ?').get(id);
            if (!waiter) {
                return res.status(404).json({ success: false, error: 'Waiter not found' });
            }

            // Check if passcode is already in use
            const existing = db.prepare('SELECT id FROM waiters WHERE passcode = ? AND id != ?').get(newPasscode, id);
            if (existing) {
                return res.status(400).json({
                    success: false,
                    error: 'Passcode already in use'
                });
            }

            // Update passcode
            db.prepare('UPDATE waiters SET passcode = ? WHERE id = ?').run(newPasscode, id);

            // Log in audit
            db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details)
          VALUES (?, ?, ?, ?, ?)
        `).run(null, 'ADMIN', 'RESET_PIN', 'waiters', `Reset PIN for staff: ${waiter.name}`);

            res.json({ success: true, message: 'PIN reset successfully' });

        } catch (error) {
            console.error('Reset PIN error:', error);
            res.status(500).json({ success: false, error: 'Failed to reset PIN' });
        }
    });

    router.get('/foods', (req, res) => {
        try {
            const db = dbManager.getDatabase();

            // Kitchen terminal uses the `items` table and filters client-side by is_available.
            // Admin should show the same set, but only currently-available items.
            const items = db.prepare(`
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
                  AND is_available = 1
                ORDER BY name
            `).all();

            res.json({ success: true, foods: items });
        } catch (error) {
            console.error('Get foods error:', error);
            res.status(500).json({ success: false, error: 'Failed to fetch foods' });
        }
    });

    router.post('/foods', (req, res) => {
        try {
            const { name, sell_price, sell_price_regular, sell_price_vip, purchase_price } = req.body || {};

            const trimmedName = String(name || '').trim();
            if (!trimmedName) {
                return res.status(400).json({ success: false, error: 'Food name is required' });
            }

            const sellRegular = Number(sell_price_regular !== undefined ? sell_price_regular : sell_price);
            const sellVip = sell_price_vip === undefined || sell_price_vip === null || String(sell_price_vip).trim() === '' ? 0 : Number(sell_price_vip);
            const buy = purchase_price === undefined || purchase_price === null ? 0 : Number(purchase_price);

            if (!Number.isFinite(sellRegular) || sellRegular <= 0) {
                return res.status(400).json({ success: false, error: 'Selling price must be a positive number' });
            }

            if (!Number.isFinite(sellVip) || sellVip < 0) {
                return res.status(400).json({ success: false, error: 'VIP selling price must be a valid number' });
            }

            if (!Number.isFinite(buy) || buy < 0) {
                return res.status(400).json({ success: false, error: 'Purchase price must be a valid number' });
            }

            const db = dbManager.getDatabase();

            const existingKitchen = db
                .prepare('SELECT 1 FROM items WHERE requires_kitchen = 1 AND name = ?')
                .get(trimmedName);
            if (existingKitchen) {
                return res.status(400).json({ success: false, error: 'Food already exists' });
            }

            // For food: stock_type = NONE, requires_kitchen = 1
            db.prepare(`
                INSERT INTO items
                    (name, category, buy_price, sell_price_regular, sell_price_vip, stock_type, requires_kitchen, is_available)
                VALUES
                    (?, 'FOOD', ?, ?, ?, 'NONE', 1, 1)
            `).run(trimmedName, buy, sellRegular, sellVip);

            db.prepare(`
                INSERT INTO audit_log (user_id, user_name, action, table_name, details)
                VALUES (?, ?, ?, ?, ?)
            `).run(null, 'ADMIN', 'CREATE_FOOD', 'items', `Created FOOD: ${trimmedName}`);

            res.json({ success: true, message: 'Food created successfully' });
        } catch (error) {
            console.error('Create food error:', error);
            const msg = String(error && error.message ? error.message : 'Failed to create food');
            res.status(500).json({ success: false, error: msg });
        }
    });

    router.post('/inventory/opening-snapshots/delete', (req, res) => {
        try {
            const { dates, fromDate } = req.body || {};
            const db = dbManager.getDatabase();

            const toDateString = (v) => (v === null || v === undefined ? '' : String(v));

            const normalizedDates = Array.isArray(dates)
                ? dates.map(toDateString).filter(Boolean)
                : [];
            const normalizedFromDate = toDateString(fromDate);

            if (normalizedDates.length === 0 && !normalizedFromDate) {
                return res.status(400).json({ success: false, error: 'Provide dates[] or fromDate' });
            }

            const before = (() => {
                if (normalizedDates.length > 0) {
                    const placeholders = normalizedDates.map(() => '?').join(',');
                    return db.prepare(`
                        SELECT business_date, terminal_role, COUNT(*) as count
                        FROM daily_opening_stock_terminals
                        WHERE business_date IN (${placeholders})
                        GROUP BY business_date, terminal_role
                        ORDER BY business_date, terminal_role
                    `).all(...normalizedDates);
                }

                return db.prepare(`
                    SELECT business_date, terminal_role, COUNT(*) as count
                    FROM daily_opening_stock_terminals
                    WHERE business_date >= ?
                    GROUP BY business_date, terminal_role
                    ORDER BY business_date, terminal_role
                `).all(normalizedFromDate);
            })();

            const deleted = db.transaction(() => {
                if (normalizedDates.length > 0) {
                    const placeholders = normalizedDates.map(() => '?').join(',');
                    return db.prepare(`
                        DELETE FROM daily_opening_stock_terminals
                        WHERE business_date IN (${placeholders})
                    `).run(...normalizedDates).changes;
                }

                return db.prepare(`
                    DELETE FROM daily_opening_stock_terminals
                    WHERE business_date >= ?
                `).run(normalizedFromDate).changes;
            })();

            const after = (() => {
                if (normalizedDates.length > 0) {
                    const placeholders = normalizedDates.map(() => '?').join(',');
                    return db.prepare(`
                        SELECT business_date, terminal_role, COUNT(*) as count
                        FROM daily_opening_stock_terminals
                        WHERE business_date IN (${placeholders})
                        GROUP BY business_date, terminal_role
                        ORDER BY business_date, terminal_role
                    `).all(...normalizedDates);
                }

                return db.prepare(`
                    SELECT business_date, terminal_role, COUNT(*) as count
                    FROM daily_opening_stock_terminals
                    WHERE business_date >= ?
                    GROUP BY business_date, terminal_role
                    ORDER BY business_date, terminal_role
                `).all(normalizedFromDate);
            })();

            res.json({
                success: true,
                deleted,
                before,
                after
            });
        } catch (error) {
            console.error('Delete opening snapshots error:', error);
            res.status(500).json({ success: false, error: 'Failed to delete opening snapshots' });
        }
    });

    router.post('/inventory/stock-summary/go-live', (req, res) => {
        try {
            const { baselineDate, resetTerminalStocks } = req.body || {};
            const date = String(baselineDate || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                return res.status(400).json({ success: false, error: 'baselineDate must be YYYY-MM-DD' });
            }

            const db = dbManager.getDatabase();
            db.prepare('CREATE TABLE IF NOT EXISTS system_config (key TEXT PRIMARY KEY, value TEXT)').run();

            const itemNames = db.prepare(`
                SELECT DISTINCT name FROM (
                    SELECT name FROM store_items
                    UNION SELECT name FROM regular_items WHERE category != 'FOOD'
                    UNION SELECT name FROM vip_items WHERE category != 'FOOD'
                )
                ORDER BY name
            `).all().map(r => r.name);

            const tx = db.transaction(() => {
                db.prepare('INSERT OR REPLACE INTO system_config (key, value) VALUES (?, ?)').run('stock_summary_baseline_date', date);
                db.prepare('INSERT OR REPLACE INTO system_config (key, value) VALUES (?, ?)').run('stock_summary_baseline_strict', '1');
                db.prepare('INSERT OR REPLACE INTO system_config (key, value) VALUES (?, ?)').run('last_opening_stock_update', date);

                db.prepare(`DELETE FROM daily_opening_stock_terminals WHERE business_date >= ?`).run(date);

                if (resetTerminalStocks) {
                    db.prepare("UPDATE regular_items SET current_stock = 0 WHERE category != 'FOOD'").run();
                    db.prepare("UPDATE vip_items SET current_stock = 0 WHERE category != 'FOOD'").run();
                }

                const insert = db.prepare(`
                    INSERT OR REPLACE INTO daily_opening_stock_terminals (business_date, terminal_role, item_name, opening_stock, purchase_price)
                    VALUES (?, ?, ?, ?, ?)
                `);

                itemNames.forEach((name) => {
                    const purchasePrice = db.prepare('SELECT purchase_price FROM store_items WHERE name = ?').get(name)?.purchase_price || 0;
                    insert.run(date, 'REGULAR', name, 0, purchasePrice);
                    insert.run(date, 'VIP', name, 0, purchasePrice);
                });
            });

            tx();

            res.json({
                success: true,
                baselineDate: date,
                resetTerminalStocks: !!resetTerminalStocks,
                items: itemNames.length
            });
        } catch (error) {
            console.error('Go-live stock summary error:', error);
            res.status(500).json({ success: false, error: 'Failed to run go-live reset' });
        }
    });

    router.post('/inventory/terminal-items/ensure', (req, res) => {
        try {
            const { terminal, items } = req.body || {};
            const terminalRole = String(terminal || '').toUpperCase();
            if (terminalRole !== 'REGULAR' && terminalRole !== 'VIP') {
                return res.status(400).json({ success: false, error: 'terminal must be REGULAR or VIP' });
            }
            if (!Array.isArray(items) || items.length === 0) {
                return res.status(400).json({ success: false, error: 'items must be a non-empty array of names' });
            }

            const db = dbManager.getDatabase();
            const table = terminalRole === 'REGULAR' ? 'regular_items' : 'vip_items';

            const select = db.prepare(`SELECT id, name FROM ${table} WHERE name = ? COLLATE NOCASE LIMIT 1`);
            const insert = db.prepare(`
                INSERT OR IGNORE INTO ${table} (name, category, purchase_price, sell_price, current_stock, is_available)
                VALUES (?, ?, ?, ?, 0, 1)
            `);
            const selectStorePrice = db.prepare(`SELECT purchase_price FROM store_items WHERE name = ? COLLATE NOCASE LIMIT 1`);

            const created = [];
            const existed = [];
            const stillMissing = [];

            const tx = db.transaction(() => {
                for (const it of items) {
                    const name = String(typeof it === 'string' ? it : it?.name || it?.item_name || '').trim();
                    if (!name) continue;

                    const already = select.get(name);
                    if (already) {
                        existed.push({ name: already.name, id: already.id });
                        continue;
                    }

                    const pp = Number(selectStorePrice.get(name)?.purchase_price || 0);
                    insert.run(name, 'GO_LIVE', pp, 0);

                    const after = select.get(name);
                    if (after) created.push({ name: after.name, id: after.id });
                    else stillMissing.push({ name });
                }
            });

            tx();

            res.json({
                success: stillMissing.length === 0,
                terminal: terminalRole,
                created,
                existed,
                stillMissing
            });
        } catch (error) {
            console.error('Ensure terminal items error:', error);
            res.status(500).json({ success: false, error: 'Failed to ensure terminal items' });
        }
    });

    router.post('/inventory/store-transfers/delete', (req, res) => {
        try {
            const { fromDateTime, fromDate, sender_name } = req.body || {};
            const from = String(fromDateTime || (fromDate ? `${fromDate} 00:00:00` : '')).trim();
            if (!from) {
                return res.status(400).json({ success: false, error: 'fromDateTime or fromDate is required' });
            }

            const sender = sender_name ? String(sender_name).trim() : null;
            const db = dbManager.getDatabase();

            const before = db.prepare('SELECT COUNT(1) as cnt FROM store_transfers').get()?.cnt || 0;
            let deleted = 0;
            if (sender) {
                deleted = db.prepare(`
                    DELETE FROM store_transfers
                    WHERE sender_name = ?
                      AND datetime(timestamp) >= datetime(?)
                `).run(sender, from).changes;
            } else {
                deleted = db.prepare(`
                    DELETE FROM store_transfers
                    WHERE datetime(timestamp) >= datetime(?)
                `).run(from).changes;
            }
            const after = db.prepare('SELECT COUNT(1) as cnt FROM store_transfers').get()?.cnt || 0;

            res.json({ success: true, from, sender_name: sender, deleted, before, after });
        } catch (error) {
            console.error('Delete store transfers error:', error);
            res.status(500).json({ success: false, error: 'Failed to delete store transfers' });
        }
    });

    router.post('/inventory/store-transfers/rollback', (req, res) => {
        try {
            const { fromDateTime, fromDate, sender_name } = req.body || {};
            const from = String(fromDateTime || (fromDate ? `${fromDate} 00:00:00` : '')).trim();
            if (!from) {
                return res.status(400).json({ success: false, error: 'fromDateTime or fromDate is required' });
            }

            const sender = sender_name ? String(sender_name).trim() : null;
            const db = dbManager.getDatabase();

            const transfers = sender
                ? db.prepare(`
                    SELECT id, store_item_id, target_terminal, target_item_id, qty
                    FROM store_transfers
                    WHERE sender_name = ?
                      AND datetime(timestamp) >= datetime(?)
                    ORDER BY id ASC
                `).all(sender, from)
                : db.prepare(`
                    SELECT id, store_item_id, target_terminal, target_item_id, qty
                    FROM store_transfers
                    WHERE datetime(timestamp) >= datetime(?)
                    ORDER BY id ASC
                `).all(from);

            const tx = db.transaction(() => {
                let rolledBack = 0;
                const updateStoreAdd = db.prepare('UPDATE store_items SET current_stock = current_stock + ? WHERE id = ?');
                const updateRegSub = db.prepare("UPDATE regular_items SET current_stock = current_stock - ? WHERE id = ?");
                const updateVipSub = db.prepare("UPDATE vip_items SET current_stock = current_stock - ? WHERE id = ?");
                const getRegStock = db.prepare('SELECT current_stock FROM regular_items WHERE id = ?');
                const getVipStock = db.prepare('SELECT current_stock FROM vip_items WHERE id = ?');
                const del = db.prepare('DELETE FROM store_transfers WHERE id = ?');

                for (const t of transfers) {
                    const qty = Number(t.qty || 0);
                    if (!qty || qty <= 0) continue;

                    if (t.target_terminal === 'REGULAR') {
                        const cur = Number(getRegStock.get(t.target_item_id)?.current_stock || 0);
                        if (cur < qty) throw new Error(`Cannot rollback transfer ${t.id}: REGULAR item_id=${t.target_item_id} stock ${cur} < qty ${qty}`);
                        updateRegSub.run(qty, t.target_item_id);
                    } else if (t.target_terminal === 'VIP') {
                        const cur = Number(getVipStock.get(t.target_item_id)?.current_stock || 0);
                        if (cur < qty) throw new Error(`Cannot rollback transfer ${t.id}: VIP item_id=${t.target_item_id} stock ${cur} < qty ${qty}`);
                        updateVipSub.run(qty, t.target_item_id);
                    } else {
                        throw new Error(`Cannot rollback transfer ${t.id}: invalid target_terminal ${t.target_terminal}`);
                    }

                    updateStoreAdd.run(qty, t.store_item_id);
                    del.run(t.id);
                    rolledBack += 1;
                }

                return rolledBack;
            });

            const rolledBack = tx();
            res.json({ success: true, from, sender_name: sender, found: transfers.length, rolledBack });
        } catch (error) {
            console.error('Rollback store transfers error:', error);
            res.status(400).json({ success: false, error: error.message });
        }
    });

    router.post('/inventory/items/rename', (req, res) => {
        try {
            const { fromName, toName } = req.body || {};
            const from = String(fromName || '').trim();
            const to = String(toName || '').trim();

            if (!from || !to) {
                return res.status(400).json({ success: false, error: 'fromName and toName are required' });
            }
            if (from === to) {
                return res.json({ success: true, message: 'No change', fromName: from, toName: to });
            }

            const db = dbManager.getDatabase();

            const hasV2Ledger = (() => {
                try {
                    const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='v2_ledger_events'").get();
                    return !!t;
                } catch {
                    return false;
                }
            })();

            const tx = db.transaction(() => {
                const changes = {};

                // Prevent duplicate store item names
                const storeFrom = db.prepare('SELECT id FROM store_items WHERE name = ?').get(from);
                const storeTo = db.prepare('SELECT id FROM store_items WHERE name = ?').get(to);
                if (storeFrom && storeTo) {
                    // Keep existing `to` row; do not rename store row to avoid UNIQUE constraint.
                    changes.store_items = 0;
                } else {
                    changes.store_items = db.prepare('UPDATE store_items SET name = ? WHERE name = ?').run(to, from).changes;
                }

                changes.regular_items = db.prepare('UPDATE regular_items SET name = ? WHERE name = ?').run(to, from).changes;
                changes.vip_items = db.prepare('UPDATE vip_items SET name = ? WHERE name = ?').run(to, from).changes;
                changes.daily_opening_stock_terminals = db.prepare('UPDATE daily_opening_stock_terminals SET item_name = ? WHERE item_name = ?').run(to, from).changes;

                if (hasV2Ledger) {
                    changes.v2_ledger_events = db.prepare('UPDATE v2_ledger_events SET item_name = ? WHERE item_name = ?').run(to, from).changes;
                } else {
                    changes.v2_ledger_events = 0;
                }

                return changes;
            });

            const changes = tx();
            res.json({ success: true, fromName: from, toName: to, changes });
        } catch (error) {
            console.error('Rename item error:', error);
            res.status(400).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/inventory/global-summary
     * Combined stock summary with 24 columns and kitchen metrics
     */
    router.get('/inventory/global-summary', (req, res) => {
        try {
            const { startDate, endDate } = req.query;
            const db = dbManager.getDatabase();

            const hasV2Ledger = !!db
                .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='v2_ledger_events'")
                .get();

            const salesTable = hasV2Ledger ? 'v2_ledger_events' : 'daily_sheet';
            const actionColumn = hasV2Ledger ? 'action' : 'action_type';

            // Use business day filter (05:59:01 to 05:59:00 next day) for all reports
            // This properly handles device calendar day timestamps
            const businessDay = require('../utils/timezone').getBusinessDayFilter();
            const start = startDate ? require('../utils/timezone').getBusinessDayFilter(startDate).start : businessDay.start;
            const end = endDate ? require('../utils/timezone').getBusinessDayFilter(endDate).end : businessDay.end;
            const now = require('../utils/timezone').getEATTimestamp();

            console.log('🔍 Admin Stock Summary date range (business day adjusted):', {
                start,
                end,
                startDate,
                endDate,
                businessDay,
                note: 'Device timestamps adjusted to business day boundaries'
            });

            // 1. Get all unique item names (excluding Kitchen food)
            const masterItems = db.prepare(`
                SELECT DISTINCT name FROM (
                    SELECT name FROM store_items
                    UNION SELECT name FROM regular_items WHERE category != 'FOOD'
                    UNION SELECT name FROM vip_items WHERE category != 'FOOD'
                )
            `).all();

            const barSummary = masterItems.map(m => {
                const name = m.name;

                // Basic item info
                const storeItem = db.prepare('SELECT * FROM store_items WHERE name = ?').get(name) || { current_stock: 0, purchase_price: 0 };
                const regItem = db.prepare('SELECT * FROM regular_items WHERE name = ?').get(name) || { current_stock: 0, sell_price: 0 };
                const vipItem = db.prepare('SELECT * FROM vip_items WHERE name = ?').get(name) || { current_stock: 0, sell_price: 0 };

                // Movements in period
                const transfersReg = db.prepare(`SELECT SUM(qty) as total FROM store_transfers WHERE target_terminal = 'REGULAR' AND timestamp BETWEEN ? AND ? AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)`).get(start, end, name)?.total || 0;
                const transfersVip = db.prepare(`SELECT SUM(qty) as total FROM store_transfers WHERE target_terminal = 'VIP' AND timestamp BETWEEN ? AND ? AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)`).get(start, end, name)?.total || 0;

                const salesReg = db.prepare(`SELECT SUM(qty) as qty, SUM(total_line) as amount FROM ${salesTable} WHERE item_name = ? AND terminal_role = 'REGULAR' AND ${actionColumn} = 'kitchen_print' AND timestamp BETWEEN ? AND ?`).get(name, start, end) || { qty: 0, amount: 0 };
                const salesVip = db.prepare(`SELECT SUM(qty) as qty, SUM(total_line) as amount FROM ${salesTable} WHERE item_name = ? AND terminal_role = 'VIP' AND ${actionColumn} = 'kitchen_print' AND timestamp BETWEEN ? AND ?`).get(name, start, end) || { qty: 0, amount: 0 };

                // Calculating "Remaining" at End Date
                // Remaining = Current - Sales(EndDate to Now) + Transfers(EndDate to Now)
                const salesSinceEndReg = db.prepare(`SELECT SUM(qty) as total FROM ${salesTable} WHERE item_name = ? AND terminal_role = 'REGULAR' AND ${actionColumn} = 'kitchen_print' AND timestamp > ?`).get(name, end)?.total || 0;
                const transfersSinceEndReg = db.prepare(`SELECT SUM(qty) as total FROM store_transfers WHERE target_terminal = 'REGULAR' AND timestamp > ? AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)`).get(end, name)?.total || 0;
                const remainingReg = regItem.current_stock + salesSinceEndReg - transfersSinceEndReg;

                const salesSinceEndVip = db.prepare(`SELECT SUM(qty) as total FROM ${salesTable} WHERE item_name = ? AND terminal_role = 'VIP' AND ${actionColumn} = 'kitchen_print' AND timestamp > ?`).get(name, end)?.total || 0;
                const transfersSinceEndVip = db.prepare(`SELECT SUM(qty) as total FROM store_transfers WHERE target_terminal = 'VIP' AND timestamp > ? AND store_item_id IN (SELECT id FROM store_items WHERE name = ?)`).get(end, name)?.total || 0;
                const remainingVip = vipItem.current_stock + salesSinceEndVip - transfersSinceEndVip;

                // Opening = Remaining - Transfers + Sales
                const openReg = remainingReg - transfersReg + (salesReg.qty || 0);
                const openVip = remainingVip - transfersVip + (salesVip.qty || 0);

                // Trend (Compare sales with previous business day)
                const prevBusinessDay = new Date(startDate || businessDay.start.slice(0, 10));
                prevBusinessDay.setDate(prevBusinessDay.getDate() - 1);
                const prevDate = prevBusinessDay.toISOString().slice(0, 10);
                const prevBusinessDayRange = require('../utils/timezone').getBusinessDayFilter(prevDate);

                const prevSales = db.prepare(`SELECT SUM(qty) as total FROM ${salesTable} WHERE item_name = ? AND ${actionColumn} IN ('kitchen_print', 'bill_print') AND timestamp BETWEEN ? AND ?`).get(name, prevBusinessDayRange.start, prevBusinessDayRange.end)?.total || 0;
                const currentSales = (salesReg.qty || 0) + (salesVip.qty || 0);
                let trend = 'stable';
                if (currentSales > prevSales) trend = 'up';
                else if (currentSales < prevSales) trend = 'down';

                return {
                    item_name: name,
                    store_qty: storeItem.current_stock,
                    buying_price: storeItem.purchase_price,
                    open_reg: openReg,
                    open_vip: openVip,
                    transfer_reg: transfersReg,
                    transfer_vip: transfersVip,
                    total_reg_qty: openReg + transfersReg,
                    total_vip_qty: openVip + transfersVip,
                    sold_reg: salesReg.qty || 0,
                    sold_vip: salesVip.qty || 0,
                    price_reg: regItem.sell_price,
                    price_vip: vipItem.sell_price,
                    amount_reg: salesReg.amount || 0,
                    amount_vip: salesVip.amount || 0,
                    cost_reg: (salesReg.qty || 0) * (storeItem.purchase_price || 0),
                    cost_vip: (salesVip.qty || 0) * (storeItem.purchase_price || 0),
                    revenue_reg: salesReg.amount || 0,
                    revenue_vip: salesVip.amount || 0,
                    profit_reg: (salesReg.amount || 0) - ((salesReg.qty || 0) * (storeItem.purchase_price || 0)),
                    profit_vip: (salesVip.amount || 0) - ((salesVip.qty || 0) * (storeItem.purchase_price || 0)),
                    trend: trend,
                    remaining_reg: remainingReg,
                    remaining_vip: remainingVip
                };
            });

            // 2. Kitchen items (match Kitchen Terminal source)
            const kitchenItems = db.prepare(`
                SELECT
                    name,
                    buy_price,
                    sell_price_regular,
                    sell_price_vip
                FROM items
                WHERE requires_kitchen = 1
                  AND is_available = 1
                ORDER BY name
            `).all();

            const kitchenSummary = kitchenItems.map(k => {
                const salesReg = db.prepare(`SELECT SUM(qty) as qty, SUM(total_line) as amount FROM ${salesTable} WHERE item_name = ? AND terminal_role IN ('REGULAR','KITCHEN') AND ${actionColumn} = 'kitchen_print' AND timestamp BETWEEN ? AND ?`).get(k.name, start, end) || { qty: 0, amount: 0 };
                const salesVip = db.prepare(`SELECT SUM(qty) as qty, SUM(total_line) as amount FROM ${salesTable} WHERE item_name = ? AND terminal_role = 'VIP' AND ${actionColumn} = 'kitchen_print' AND timestamp BETWEEN ? AND ?`).get(k.name, start, end) || { qty: 0, amount: 0 };

                const sales = {
                    qty: (salesReg.qty || 0) + (salesVip.qty || 0),
                    amount: (salesReg.amount || 0) + (salesVip.amount || 0)
                };

                const soldQty = sales.qty || 0;
                const revenue = sales.amount || 0;
                const buy = k.buy_price || 0;
                const cost = soldQty * buy;
                const profit = revenue - cost;

                const soldReg = salesReg.qty || 0;
                const soldVip = salesVip.qty || 0;
                const revenueReg = salesReg.amount || 0;
                const revenueVip = salesVip.amount || 0;
                const costReg = soldReg * buy;
                const costVip = soldVip * buy;
                const profitReg = revenueReg - costReg;
                const profitVip = revenueVip - costVip;

                // Simplified trend for kitchen
                const prevBusinessDay = new Date(startDate || businessDay.start.slice(0, 10));
                prevBusinessDay.setDate(prevBusinessDay.getDate() - 1);
                const prevDate = prevBusinessDay.toISOString().slice(0, 10);
                const prevBusinessDayRange = require('../utils/timezone').getBusinessDayFilter(prevDate);

                const prevSales = db.prepare(`SELECT SUM(qty) as total FROM ${salesTable} WHERE item_name = ? AND ${actionColumn} IN ('kitchen_print', 'bill_print') AND timestamp BETWEEN ? AND ?`).get(k.name, prevBusinessDayRange.start, prevBusinessDayRange.end)?.total || 0;
                let trend = 'stable';
                if ((sales.qty || 0) > prevSales) trend = 'up';
                else if ((sales.qty || 0) < prevSales) trend = 'down';

                return {
                    item_name: k.name,
                    price_regular: k.sell_price_regular,
                    price_vip: k.sell_price_vip,
                    sold_reg: soldReg,
                    sold_vip: soldVip,
                    amount_reg: revenueReg,
                    amount_vip: revenueVip,
                    cost_reg: costReg,
                    cost_vip: costVip,
                    profit_reg: profitReg,
                    profit_vip: profitVip,
                    sold: soldQty,
                    amount: revenue,
                    purchase_price: buy,
                    cost: cost,
                    profit: profit,
                    trend: trend
                };
            });

            res.json({
                success: true,
                bar: barSummary,
                kitchen: kitchenSummary
            });

        } catch (error) {
            console.error('Global summary error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
