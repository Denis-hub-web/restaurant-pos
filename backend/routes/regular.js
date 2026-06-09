// Regular Terminal API Routes
// Triple Nine Vibe Lounge POS System

const express = require('express');
const { getEATTimestamp } = require('../utils/timezone');

module.exports = (db) => {
    const router = express.Router();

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
    };

    const isFootballModeEnabled = () => {
        ensureFootballModeTables();
        const row = db.prepare('SELECT enabled FROM football_mode_state WHERE id = 1').get();
        return Number(row?.enabled || 0) === 1;
    };

    // Get all tables for a specific waiter (per-waiter virtual tables)
    router.get('/tables', (req, res) => {
        try {
            const { waiterId } = req.query;

            if (!waiterId) {
                return res.status(400).json({ success: false, error: 'waiterId is required' });
            }

            const tables = db.prepare(`
                SELECT * FROM tables
                WHERE waiter_id = ?
                ORDER BY table_number
            `).all(waiterId);
            res.json({ success: true, tables });
        } catch (error) {
            console.error('Get regular tables error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Add a new table for a specific waiter (admin function)
    router.post('/tables', (req, res) => {
        try {
            const { waiterId, tableNumber } = req.body;

            if (!waiterId || !tableNumber) {
                return res.status(400).json({ success: false, error: 'waiterId and tableNumber are required' });
            }

            const result = db.prepare(`
                INSERT INTO tables (table_number, waiter_id, status) 
                VALUES (?, ?, 'available')
            `).run(tableNumber, waiterId);
            const newTable = db.prepare('SELECT * FROM tables WHERE id = ?').get(result.lastInsertRowid);
            res.json({ success: true, table: newTable });
        } catch (error) {
            console.error('Add regular table error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Get all Regular items
    router.get('/items', (req, res) => {
        try {
            const { category, requires_kitchen } = req.query;
            const footballEnabled = isFootballModeEnabled();
            let query = footballEnabled
                ? "SELECT regular_items.*, COALESCE(fpo.override_price, regular_items.sell_price) as sell_price FROM regular_items LEFT JOIN football_price_overrides fpo ON fpo.item_name = regular_items.name COLLATE NOCASE AND fpo.terminal_role = 'REGULAR' WHERE regular_items.is_available = 1 AND regular_items.category != 'FOOD'"
                : "SELECT * FROM regular_items WHERE is_available = 1 AND category != 'FOOD'";
            const params = [];

            if (category) {
                query += " AND category = ?";
                params.push(category);
            }
            if (requires_kitchen !== undefined) {
                query += " AND category IN (SELECT category FROM items WHERE requires_kitchen = ?)";
                params.push(parseInt(requires_kitchen));
            }

            query += " ORDER BY name";
            const items = db.prepare(query).all(...params);
            res.json({ success: true, items });
        } catch (error) {
            console.error('Get regular items error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Get orders for a specific table in Regular Terminal
    router.get('/tables/:id/orders', (req, res) => {
        try {
            const { id } = req.params;

            const query = "SELECT * FROM daily_sheet WHERE table_id = ? AND action_type IN ('order', 'kitchen_print')";
            const params = [id];

            query += " ORDER BY timestamp DESC";

            const orders = db.prepare(query).all(...params);

            res.json({ success: true, orders });
        } catch (error) {
            console.error('Get regular table orders error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Get daily sheet entries for Regular Terminal
    router.get('/daily-sheet', (req, res) => {
        console.log('📅 [DIAGNOSTIC] GET /api/regular/daily-sheet');
        console.log('📝 Params:', req.query);
        try {
            const { waiterId, dateStart, dateEnd, limit = 50 } = req.query;
            let query = "SELECT * FROM daily_sheet WHERE terminal_role = 'REGULAR'";
            const params = [];

            if (waiterId) {
                query += " AND waiter_id = ?";
                params.push(waiterId);
            }

            if (dateStart) {
                query += " AND datetime(timestamp) >= datetime(?)";
                params.push(dateStart);
            }
            if (dateEnd) {
                query += " AND datetime(timestamp) <= datetime(?)";
                params.push(dateEnd);
            }

            query += " ORDER BY timestamp DESC LIMIT ?";
            params.push(parseInt(limit));

            console.log('🔍 Executing query:', query, 'with params:', params);
            const entries = db.prepare(query).all(...params);
            console.log('✅ Found entries:', entries.length);
            res.json({ success: true, entries });
        } catch (error) {
            console.error('❌ [DIAGNOSTIC] Daily sheet error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Add item to order (deduct stock)
    router.post('/add-item', (req, res) => {
        try {
            const { waiterId, waiterName, tableId, itemId, itemName, qty, price, terminalRole } = req.body;

            // Check stock
            const item = db.prepare('SELECT * FROM regular_items WHERE id = ?').get(itemId);
            if (!item) {
                return res.status(404).json({ success: false, error: 'Item not found' });
            }

            if (item.current_stock < qty) {
                return res.status(400).json({
                    success: false,
                    error: `Out of stock, please restock. Available: ${item.current_stock}`
                });
            }

            // Deduct stock
            db.prepare(`
        UPDATE regular_items 
        SET current_stock = current_stock - ? 
        WHERE id = ?
      `).run(qty, itemId);

            // Merge items if already exists with 'order' status
            const existing = db.prepare(`
        SELECT id, qty FROM daily_sheet 
        WHERE table_id = ? AND item_id = ? AND terminal_role = ? AND action_type = 'order'
      `).get(tableId, itemId, terminalRole || 'REGULAR');

            let orderId;
            if (existing) {
                const newQty = existing.qty + qty;
                const newTotalLine = price * newQty;
                db.prepare(`
          UPDATE daily_sheet 
          SET qty = ?, total_line = ? 
          WHERE id = ?
        `).run(newQty, newTotalLine, existing.id);
                orderId = existing.id;
            } else {
                const totalLine = price * qty;
                const result = db.prepare(`
          INSERT INTO daily_sheet 
          (waiter_id, waiter_name, table_id, item_id, item_name, qty, price, total_line, terminal_role, action_type, timestamp)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'order', ?)
        `).run(waiterId, waiterName, tableId, itemId, itemName, qty, price, totalLine, terminalRole || 'REGULAR', require('../utils/timezone').getBusinessDayTimestamp());
                orderId = result.lastInsertRowid;
            }

            // Update table status to occupied if it was available (per-waiter tables)
            const table = db.prepare('SELECT status FROM tables WHERE id = ? AND waiter_id = ?').get(tableId, waiterId);
            if (table && table.status === 'available') {
                db.prepare(`
                    UPDATE tables 
                    SET status = 'occupied', opened_at = ?
                    WHERE id = ? AND waiter_id = ?
                `).run(getEATTimestamp(), tableId, waiterId);
            }

            res.json({ success: true, orderId: orderId });
        } catch (error) {
            console.error('Add regular item error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Print bill for regular terminal
    router.post('/tables/:id/print-bill', (req, res) => {
        try {
            const { id } = req.params;
            const { waiterId, waiterName, paymentMethod } = req.body;
            const printTimestamp = require('../utils/timezone').getBusinessDayTimestamp();

            // Get all items for this table
            let allItems = db.prepare(`
        SELECT * FROM daily_sheet 
        WHERE table_id = ? AND (action_type = 'order' OR action_type = 'kitchen_print')
      `).all(id);

            let isReprint = false;

            // If no new items, check for already billed items (Reprint)
            if (allItems.length === 0) {
                allItems = db.prepare(`
          SELECT * FROM daily_sheet 
          WHERE table_id = ? AND action_type = 'bill_print'
        `).all(id);

                if (allItems.length > 0) {
                    isReprint = true;
                } else {
                    return res.status(400).json({
                        success: false,
                        error: 'No items to bill for this table'
                    });
                }
            }

            // Calculate totals
            const total = allItems.reduce((sum, item) => sum + item.total_line, 0);

            // If new bill, update DB
            if (!isReprint) {
                const printTimestamp = require('../utils/timezone').getBusinessDayTimestamp();
                const transaction = db.transaction(() => {
                // Mark existing orders as completed (no duplicates!)
                db.prepare(`
            UPDATE daily_sheet 
            SET action_type = 'bill_print', timestamp = ?
            WHERE table_id = ? AND action_type IN ('order', 'kitchen_print')
          `).run(printTimestamp, id);

                    // Mark table as available (not billed) - daily_sheet already has the record
                    db.prepare(`
            UPDATE tables 
            SET status = 'available', closed_at = ?, opened_at = NULL
            WHERE id = ?
          `).run(printTimestamp, id);

                    // Audit log
                    db.prepare(`
            INSERT INTO audit_log (user_id, user_name, action, table_name, details)
            VALUES (?, ?, ?, ?, ?)
          `).run(
                        waiterId,
                        waiterName,
                        'PRINT_BILL_REGULAR',
                        'tables',
                        `Regular bill printed for Table ${id}. Total: ${total}`
                    );
                });

                transaction();
            }

            res.json({
                success: true,
                message: isReprint ? 'Bill reprinted' : 'Bill printed and table released',
                bill: {
                    tableId: id,
                    items: allItems,
                    total
                }
            });
        } catch (error) {
            console.error('Print regular bill error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Send order to kitchen (Mark as kitchen_print and log)
    router.post('/tables/:id/send-to-kitchen', (req, res) => {
        try {
            const { id } = req.params;
            const { waiterId, waiterName } = req.body;
            const printTimestamp = require('../utils/timezone').getBusinessDayTimestamp();

            const transaction = db.transaction(() => {
                // Get pending items to log in audit
                const items = db.prepare(`
          SELECT * FROM daily_sheet 
          WHERE table_id = ? AND terminal_role = 'REGULAR' AND action_type = 'order'
        `).all(id);

                if (items.length === 0) {
                    throw new Error('No new items to send');
                }

                // Mark items as sent to kitchen
                db.prepare(`
          UPDATE daily_sheet 
          SET action_type = 'kitchen_print', timestamp = ?
          WHERE table_id = ? AND terminal_role = 'REGULAR' AND action_type = 'order'
        `).run(printTimestamp, id);

                // Log in audit log
                db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details)
          VALUES (?, ?, ?, ?, ?)
        `).run(
                    waiterId,
                    waiterName,
                    'SEND_TO_KITCHEN_REGULAR',
                    'tables',
                    `Order sent to kitchen for Table ${id} (Regular)`
                );
            });

            transaction();
            res.json({ success: true, message: 'Order sent to kitchen' });
        } catch (error) {
            console.error('Send regular to kitchen error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });



    // Remove item from order (Restore stock)
    router.delete('/:id', (req, res) => {
        try {
            const { id } = req.params;
            const order = db.prepare('SELECT * FROM daily_sheet WHERE id = ?').get(id);

            if (!order) {
                return res.status(404).json({ success: false, error: 'Order not found' });
            }

            db.prepare('DELETE FROM daily_sheet WHERE id = ?').run(id);

            // Restore stock in specialized table
            db.prepare(`
        UPDATE regular_items 
        SET current_stock = current_stock + ? 
        WHERE id = ?
      `).run(order.qty, order.item_id);

            res.json({ success: true, message: 'Item removed and stock restored' });
        } catch (error) {
            console.error('Remove regular item error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Update item quantity (Adjust stock)
    router.put('/:id/quantity', (req, res) => {
        try {
            const { id } = req.params;
            const { qty } = req.body;

            const order = db.prepare('SELECT * FROM daily_sheet WHERE id = ?').get(id);
            if (!order) {
                return res.status(404).json({ success: false, error: 'Order not found' });
            }

            const qtyDiff = qty - order.qty;
            const newTotal = order.price * qty;

            // Check stock if increasing
            if (qtyDiff > 0) {
                const item = db.prepare('SELECT current_stock FROM regular_items WHERE id = ?').get(order.item_id);
                if (item.current_stock < qtyDiff) {
                    return res.status(400).json({ success: false, error: 'Insufficient stock' });
                }
            }

            // Update order
            db.prepare(`
        UPDATE daily_sheet 
        SET qty = ?, total_line = ? 
        WHERE id = ?
      `).run(qty, newTotal, id);

            // Adjust stock in specialized table
            db.prepare(`
        UPDATE regular_items 
        SET current_stock = current_stock - ? 
        WHERE id = ?
      `).run(qtyDiff, order.item_id);

            res.json({ success: true, message: 'Quantity updated and stock adjusted' });
        } catch (error) {
            console.error('Update regular quantity error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // Void/cancel a table's order for Regular Terminal (Zero-Friction)
    router.post('/tables/:id/void-bill', (req, res) => {
        try {
            const { id } = req.params;
            const { waiterId, waiterName } = req.body;
            const reason = "User Void (Zero-Friction)";

            // Get all items for audit trail
            const allItems = db.prepare(`
                SELECT * FROM daily_sheet 
                WHERE table_id = ? AND terminal_role = 'REGULAR' AND action_type IN ('order', 'kitchen_print', 'bill_print')
            `).all(id);

            if (allItems.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'No active items to void for this table'
                });
            }

            const totalVoided = allItems.reduce((sum, item) => sum + item.total_line, 0);

            const transaction = db.transaction(() => {
                const restoreMap = new Map();
                allItems.forEach((item) => {
                    const itemId = item.item_id;
                    const qty = Number(item.qty || 0);
                    if (!itemId || !Number.isFinite(qty) || qty <= 0) return;
                    restoreMap.set(itemId, Number(restoreMap.get(itemId) || 0) + qty);
                });

                restoreMap.forEach((qty, itemId) => {
                    db.prepare(`
                        UPDATE regular_items
                        SET current_stock = current_stock + ?
                        WHERE id = ?
                    `).run(qty, itemId);
                });

                db.prepare(`
                    UPDATE daily_sheet 
                    SET action_type = 'void', timestamp = ?
                    WHERE table_id = ? AND terminal_role = 'REGULAR' AND action_type IN ('order', 'kitchen_print', 'bill_print')
                `).run(getEATTimestamp(), id);

                // Release table (per-waiter tables)
                db.prepare(`
                    UPDATE tables 
                    SET status = 'available', closed_at = ?, opened_at = NULL
                    WHERE id = ? AND waiter_id = ?
                `).run(getEATTimestamp(), id, waiterId);

                // Log in audit log
                db.prepare(`
                    INSERT INTO audit_log (user_id, user_name, action, table_name, details)
                    VALUES (?, ?, ?, ?, ?)
                `).run(
                    waiterId,
                    waiterName,
                    'VOID_BILL_REGULAR',
                    'tables',
                    `VOIDED Regular Table ${id}. Total: ${totalVoided}. Reason: ${reason}`
                );
            });

            transaction();

            res.json({
                success: true,
                message: 'Regular order voided and table released',
                voided: {
                    tableId: id,
                    itemCount: allItems.length,
                    totalVoided,
                    reason
                }
            });
        } catch (error) {
            console.error('Void regular bill error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
