const express = require('express');
 const fs = require('fs');
 const path = require('path');
const { getEATTimestamp } = require('../utils/timezone');

module.exports = (db) => {
    const router = express.Router();

    const bulkTransfer = (payload) => {
        const transaction = db.transaction(() => {
            const { target_terminal, items, sender_name, dry_run } = payload || {};

            if (target_terminal !== 'REGULAR' && target_terminal !== 'VIP') {
                throw new Error('Invalid target_terminal');
            }
            if (!Array.isArray(items) || items.length === 0) {
                throw new Error('items must be a non-empty array');
            }

            const barTable = target_terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
            const selectStore = db.prepare('SELECT id, name, current_stock FROM store_items WHERE name = ? COLLATE NOCASE');
            const selectBar = db.prepare(`SELECT id, name FROM ${barTable} WHERE name = ? COLLATE NOCASE`);
            const deductStore = db.prepare('UPDATE store_items SET current_stock = current_stock - ? WHERE id = ?');
            const addBar = db.prepare(`UPDATE ${barTable} SET current_stock = current_stock + ? WHERE id = ?`);
            const insertTransfer = db.prepare(`
                INSERT INTO store_transfers (store_item_id, target_terminal, target_item_id, qty, sender_name, details, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `);

            const normalizeName = (s) => String(s || '')
                .toLowerCase()
                .normalize('NFKD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]+/g, '')
                .trim();

            const storeItemsAll = db.prepare('SELECT id, name, current_stock FROM store_items').all();
            const barItemsAll = db.prepare(`SELECT id, name FROM ${barTable}`).all();

            const storeByNorm = new Map();
            storeItemsAll.forEach((it) => {
                const k = normalizeName(it.name);
                if (k && !storeByNorm.has(k)) storeByNorm.set(k, it);
            });
            const barByNorm = new Map();
            barItemsAll.forEach((it) => {
                const k = normalizeName(it.name);
                if (k && !barByNorm.has(k)) barByNorm.set(k, it);
            });

            const missing_store = [];
            const missing_bar = [];
            const insufficient_store = [];
            const skipped = [];
            const results = [];

            for (const row of items) {
                const itemName = String(row?.item_name || '').trim();
                const qty = Number(row?.qty);

                if (!itemName) {
                    continue;
                }
                if (!Number.isFinite(qty) || qty <= 0) {
                    skipped.push({ item_name: itemName, qty: row?.qty });
                    continue;
                }

                let storeItem = selectStore.get(itemName);
                if (!storeItem) {
                    storeItem = storeByNorm.get(normalizeName(itemName));
                }
                if (!storeItem) {
                    missing_store.push({ item_name: itemName, qty });
                    continue;
                }

                if (Number(storeItem.current_stock || 0) < qty) {
                    insufficient_store.push({ item_name: itemName, qty, available: storeItem.current_stock });
                    continue;
                }

                let barItem = selectBar.get(itemName);
                if (!barItem) {
                    barItem = barByNorm.get(normalizeName(itemName));
                }
                if (!barItem) {
                    missing_bar.push({ item_name: itemName, qty });
                    continue;
                }

                if (!dry_run) {
                    deductStore.run(qty, storeItem.id);
                    addBar.run(qty, barItem.id);
                    insertTransfer.run(
                        storeItem.id,
                        target_terminal,
                        barItem.id,
                        qty,
                        sender_name || 'SYSTEM',
                        `Transferred ${qty} of ${storeItem.name} to ${target_terminal} (${barItem.name})`,
                        getEATTimestamp()
                    );
                }

                results.push({ item_name: itemName, qty });
            }

            const hasIssues = missing_store.length > 0 || missing_bar.length > 0 || insufficient_store.length > 0;
            if (!dry_run && hasIssues) {
                throw new Error(`Bulk transfer failed validation. missing_store=${missing_store.length}, missing_bar=${missing_bar.length}, insufficient_store=${insufficient_store.length}`);
            }

            return {
                success: !hasIssues || !!dry_run,
                dry_run: !!dry_run,
                target_terminal,
                transferred: results.length,
                skipped: skipped.length,
                missing_store,
                missing_bar,
                insufficient_store,
                results
            };
        });

        return transaction();
    };

    /**
     * GET /api/store/inventory
     * Get all store inventory items
     */
    router.get('/inventory', (req, res) => {
        try {
            const items = db.prepare(`
                SELECT * FROM store_items 
                ORDER BY category, name
            `).all();
            res.json({ success: true, items });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/transfer/bulk', (req, res) => {
        try {
            const result = bulkTransfer(req.body);
            res.json(result);
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    router.post('/transfer/import-vip-close-csv', (req, res) => {
        try {
            const { sender_name, dry_run, file_name } = req.body || {};
            const fileName = String(file_name || 'triple_nine_counter_stock_name_close_v2.csv');
            const filePath = path.resolve(__dirname, '..', '..', fileName);

            if (!fs.existsSync(filePath)) {
                return res.status(400).json({ success: false, error: `CSV file not found: ${fileName}` });
            }

            const raw = fs.readFileSync(filePath, 'utf8');
            const content = raw.replace(/^\uFEFF/, '');
            const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

            if (lines.length <= 1) {
                return res.status(400).json({ success: false, error: 'CSV file is empty' });
            }

            const header = lines[0].toLowerCase();
            if (!header.includes('name') || !header.includes('close')) {
                return res.status(400).json({ success: false, error: 'CSV must have headers including name and close' });
            }

            const items = [];
            for (let i = 1; i < lines.length; i++) {
                const parts = lines[i].split(',');
                if (parts.length < 3) continue;
                const name = String(parts.slice(1, -1).join(',') || '').trim();
                const closeRaw = String(parts[parts.length - 1] || '').trim();
                const qtyNum = closeRaw === '' ? NaN : Number(closeRaw);
                const qty = Number.isFinite(qtyNum) ? Math.round(qtyNum) : qtyNum;
                items.push({ item_name: name, qty });
            }

            const result = bulkTransfer({
                target_terminal: 'VIP',
                sender_name: sender_name || 'SYSTEM',
                dry_run: !!dry_run,
                items
            });

            res.json({
                ...result,
                source: { file_name: fileName }
            });
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/store/items
     * Add new bottle type to store
     */
    router.post('/items', (req, res) => {
        try {
            const { name, category, purchase_price, initial_stock } = req.body;

            if (!name || !category) {
                return res.status(400).json({ success: false, error: 'Name and category are required' });
            }

            const result = db.prepare(`
                INSERT INTO store_items (name, category, purchase_price, current_stock)
                VALUES (?, ?, ?, ?)
            `).run(name, category, purchase_price || 0, initial_stock || 0);

            res.json({
                success: true,
                message: 'Item added to Store',
                id: result.lastInsertRowid
            });
        } catch (error) {
            if (error.message.includes('UNIQUE constraint failed')) {
                return res.status(400).json({ success: false, error: 'Item with this name already exists in Store' });
            }
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PUT /api/store/items/:id
     * Update store item details
     */
    router.put('/items/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { name, category, purchase_price } = req.body;

            db.prepare(`
                UPDATE store_items 
                SET name = ?, category = ?, purchase_price = ?
                WHERE id = ?
            `).run(name, category, purchase_price || 0, id);

            res.json({ success: true, message: 'Store item updated' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.post('/items/:id/adjust-stock', (req, res) => {
        const transaction = db.transaction(() => {
            const { id } = req.params;
            const { adjustment, sender_name, reason } = req.body || {};

            const adj = Number(adjustment);
            if (!Number.isFinite(adj) || adj === 0) {
                throw new Error('Invalid adjustment');
            }

            const item = db.prepare('SELECT id, name, current_stock FROM store_items WHERE id = ?').get(id);
            if (!item) {
                throw new Error('Item not found');
            }

            const current = Number(item.current_stock || 0);
            const next = current + adj;
            if (next < 0) {
                throw new Error(`Cannot deduct more than available. Available: ${current}`);
            }

            db.prepare('UPDATE store_items SET current_stock = ? WHERE id = ?').run(next, id);

            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details, timestamp)
                VALUES (?, 'STORE_STOCK_ADJUST', 'store_items', ?, ?, ?)
            `).run(
                sender_name || 'SYSTEM',
                id,
                `${adj > 0 ? 'Added' : 'Deducted'} ${Math.abs(adj)} bottles. Reason: ${String(reason || '').trim() || 'N/A'}`,
                getEATTimestamp()
            );

            return { item_name: item.name, before: current, after: next, adjustment: adj };
        });

        try {
            const result = transaction();
            res.json({ success: true, ...result });
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/store/stock-up
     * Add stock to store (buying from supplier)
     */
    router.post('/items/:id/stock-up', (req, res) => {
        try {
            const { id } = req.params;
            const { qty, sender_name } = req.body;

            if (!qty || qty <= 0) {
                return res.status(400).json({ success: false, error: 'Invalid quantity' });
            }

            db.prepare(`
                UPDATE store_items 
                SET current_stock = current_stock + ?
                WHERE id = ?
            `).run(qty, id);

            // Log in audit log as well
            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details, timestamp)
                VALUES (?, 'STORE_STOCK_UP', 'store_items', ?, ?, ?)
            `).run(sender_name || 'SYSTEM', id, `Added ${qty} bottles to Store stock.`, getEATTimestamp());

            res.json({ success: true, message: `Added ${qty} bottles to Store` });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * POST /api/store/transfer
     * Transfer stock from store to Bar (Regular/VIP)
     */
    router.post('/transfer', (req, res) => {
        const transaction = db.transaction(() => {
            try {
                const { store_item_id, target_terminal, target_item_id, qty, sender_name } = req.body;

                if (!store_item_id || !target_terminal || !target_item_id || !qty || qty <= 0) {
                    throw new Error('Invalid transfer details');
                }

                // 1. Check Store stock
                const storeItem = db.prepare('SELECT * FROM store_items WHERE id = ?').get(store_item_id);
                if (!storeItem) throw new Error('Store item not found');
                if (storeItem.current_stock < qty) throw new Error(`Not enough stock in Store. Available: ${storeItem.current_stock}`);

                // 2. Check Target Bar item exists
                const barTable = target_terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
                const barItem = db.prepare(`SELECT id, name FROM ${barTable} WHERE id = ?`).get(target_item_id);
                if (!barItem) throw new Error(`Target item not found in ${target_terminal} Bar. Please add it to the Bar menu first.`);

                // 3. Deduct from Store
                db.prepare('UPDATE store_items SET current_stock = current_stock - ? WHERE id = ?').run(qty, store_item_id);

                // 4. Add to Bar
                db.prepare(`UPDATE ${barTable} SET current_stock = current_stock + ? WHERE id = ?`).run(qty, target_item_id);

                // 5. Log transfer history
                db.prepare(`
                    INSERT INTO store_transfers (store_item_id, target_terminal, target_item_id, qty, sender_name, details, timestamp)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `).run(store_item_id, target_terminal, target_item_id, qty, sender_name || 'SYSTEM', `Transferred ${qty} of ${storeItem.name} to ${target_terminal} (${barItem.name})`, getEATTimestamp());

                return { success: true, message: `Successfully transferred ${qty} ${storeItem.name} to ${target_terminal}` };
            } catch (error) {
                throw error;
            }
        });

        try {
            const result = transaction();
            res.json(result);
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    router.post('/transfer/return', (req, res) => {
        const transaction = db.transaction(() => {
            const { store_item_id, target_terminal, target_item_id, qty, sender_name } = req.body || {};

            if (!store_item_id || !target_terminal || !target_item_id || !qty || qty <= 0) {
                throw new Error('Invalid transfer details');
            }

            const storeItem = db.prepare('SELECT * FROM store_items WHERE id = ?').get(store_item_id);
            if (!storeItem) throw new Error('Store item not found');

            const barTable = target_terminal === 'REGULAR' ? 'regular_items' : 'vip_items';
            const barItem = db.prepare(`SELECT id, name, current_stock FROM ${barTable} WHERE id = ?`).get(target_item_id);
            if (!barItem) throw new Error(`Target item not found in ${target_terminal} Bar.`);

            if (Number(barItem.current_stock || 0) < qty) {
                throw new Error(`Not enough stock in ${target_terminal}. Available: ${barItem.current_stock}`);
            }

            db.prepare('UPDATE store_items SET current_stock = current_stock + ? WHERE id = ?').run(qty, store_item_id);
            db.prepare(`UPDATE ${barTable} SET current_stock = current_stock - ? WHERE id = ?`).run(qty, target_item_id);

            db.prepare(`
                INSERT INTO store_transfers (store_item_id, target_terminal, target_item_id, qty, sender_name, details, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(
                store_item_id,
                target_terminal,
                target_item_id,
                -Math.abs(Number(qty)),
                sender_name || 'SYSTEM',
                `Returned ${qty} of ${storeItem.name} from ${target_terminal} (${barItem.name}) back to Store`,
                getEATTimestamp()
            );

            return { success: true, message: `Successfully returned ${qty} ${storeItem.name} from ${target_terminal} to Store` };
        });

        try {
            const result = transaction();
            res.json(result);
        } catch (error) {
            res.status(400).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/store/transfers
     * Get transfer history
     */
    router.get('/transfers', (req, res) => {
        try {
            const { limit = 50, offset = 0 } = req.query;

            const transfers = db.prepare(`
                SELECT t.*, si.name as store_item_name
                FROM store_transfers t
                JOIN store_items si ON t.store_item_id = si.id
                ORDER BY t.timestamp DESC
                LIMIT ? OFFSET ?
            `).all(Number(limit), Number(offset));

            res.json({ success: true, transfers });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/store/activity
     * Combined history of transfers and stock-ups
     */
    router.get('/activity', (req, res) => {
        try {
            const { startDate, endDate } = req.query;
            
            // Build queries separately and combine results in JS to avoid complex UNION issues
            let transfers = [];
            let stockUps = [];
            
            if (startDate && endDate) {
                const start = `${startDate} 00:00:00`;
                const end = `${endDate} 23:59:59`;
                
                transfers = db.prepare(`
                    SELECT 
                        'TRANSFER' as type,
                        t.timestamp,
                        si.name as item_name,
                        t.qty as qty,
                        t.target_terminal || ' Bar' as destination,
                        t.sender_name,
                        t.details
                    FROM store_transfers t
                    JOIN store_items si ON t.store_item_id = si.id
                    WHERE t.timestamp BETWEEN ? AND ?
                    ORDER BY t.timestamp DESC
                `).all(start, end);
                
                stockUps = db.prepare(`
                    SELECT 
                        'STOCK_UP' as type,
                        a.timestamp,
                        si.name as item_name,
                        NULL as qty,
                        'Store' as destination,
                        a.user_name as sender_name,
                        a.details
                    FROM audit_log a
                    LEFT JOIN store_items si ON a.record_id = si.id
                    WHERE a.action = 'STORE_STOCK_UP'
                    AND a.timestamp BETWEEN ? AND ?
                    ORDER BY a.timestamp DESC
                `).all(start, end);
            } else {
                transfers = db.prepare(`
                    SELECT 
                        'TRANSFER' as type,
                        t.timestamp,
                        si.name as item_name,
                        t.qty as qty,
                        t.target_terminal || ' Bar' as destination,
                        t.sender_name,
                        t.details
                    FROM store_transfers t
                    JOIN store_items si ON t.store_item_id = si.id
                    ORDER BY t.timestamp DESC
                    LIMIT 150
                `).all();
                
                stockUps = db.prepare(`
                    SELECT 
                        'STOCK_UP' as type,
                        a.timestamp,
                        si.name as item_name,
                        NULL as qty,
                        'Store' as destination,
                        a.user_name as sender_name,
                        a.details
                    FROM audit_log a
                    LEFT JOIN store_items si ON a.record_id = si.id
                    WHERE a.action = 'STORE_STOCK_UP'
                    ORDER BY a.timestamp DESC
                    LIMIT 150
                `).all();
            }
            
            // Combine and sort by timestamp
            const activities = [...transfers, ...stockUps]
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, 300);

            res.json({ success: true, activities });
        } catch (error) {
            console.error('Activity fetch error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/store/items/:id/history
     * Get transfer history for a specific store item
     */
    router.get('/items/:id/history', (req, res) => {
        try {
            const { id } = req.params;
            const { limit = 50 } = req.query;
            
            const item = db.prepare('SELECT * FROM store_items WHERE id = ?').get(id);
            if (!item) {
                return res.status(404).json({ success: false, error: 'Item not found' });
            }
            
            // Get transfer history
            const transfers = db.prepare(`
                SELECT 
                    t.timestamp,
                    t.qty,
                    t.target_terminal,
                    t.sender_name,
                    t.details
                FROM store_transfers t
                WHERE t.store_item_id = ?
                ORDER BY t.timestamp DESC
                LIMIT ?
            `).all(id, Number(limit));
            
            // Get stock-up history
            const stockUps = db.prepare(`
                SELECT 
                    timestamp,
                    user_name as sender_name,
                    details
                FROM audit_log
                WHERE action = 'STORE_STOCK_UP' AND record_id = ?
                ORDER BY timestamp DESC
                LIMIT ?
            `).all(id, Number(limit));
            
            res.json({ 
                success: true, 
                item,
                transfers,
                stockUps
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/store/stats
     * Get store dashboard statistics
     */
    router.get('/stats', (req, res) => {
        try {
            const today = new Date().toISOString().split('T')[0];
            
            // Total items count
            const totalItems = db.prepare('SELECT COUNT(*) as count FROM store_items').get().count;
            
            // Total stock value
            const stockValue = db.prepare(`
                SELECT COALESCE(SUM(current_stock * purchase_price), 0) as value 
                FROM store_items
            `).get().value;
            
            // Total bottles in store
            const totalBottles = db.prepare(`
                SELECT COALESCE(SUM(current_stock), 0) as total 
                FROM store_items
            `).get().total;
            
            // Low stock items (< 24 bottles = 1 crate)
            const lowStockItems = db.prepare(`
                SELECT * FROM store_items 
                WHERE current_stock < 24 
                ORDER BY current_stock ASC
            `).all();
            
            // Today's transfers
            const todayTransfers = db.prepare(`
                SELECT COUNT(*) as count, COALESCE(SUM(qty), 0) as total_qty
                FROM store_transfers 
                WHERE DATE(timestamp) = ?
            `).get(today);
            
            // Recent activity (last 5)
            const recentActivity = db.prepare(`
                SELECT 
                    'TRANSFER' as type,
                    t.timestamp,
                    si.name as item_name,
                    t.qty,
                    t.target_terminal || ' Bar' as destination,
                    t.sender_name
                FROM store_transfers t
                JOIN store_items si ON t.store_item_id = si.id
                ORDER BY t.timestamp DESC
                LIMIT 5
            `).all();
            
            res.json({
                success: true,
                stats: {
                    totalItems,
                    totalBottles,
                    stockValue,
                    lowStockCount: lowStockItems.length,
                    lowStockItems,
                    todayTransfers: todayTransfers.count,
                    todayTransferQty: todayTransfers.total_qty,
                    recentActivity
                }
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * DELETE /api/store/items/:id
     * Delete a store item (only if stock is 0)
     */
    router.delete('/items/:id', (req, res) => {
        try {
            const { id } = req.params;
            
            // Check if item exists and has zero stock
            const item = db.prepare('SELECT * FROM store_items WHERE id = ?').get(id);
            if (!item) {
                return res.status(404).json({ success: false, error: 'Item not found' });
            }
            
            if (item.current_stock > 0) {
                return res.status(400).json({ 
                    success: false, 
                    error: `Cannot delete item with stock. Current stock: ${item.current_stock}` 
                });
            }
            
            // Delete the item
            db.prepare('DELETE FROM store_items WHERE id = ?').run(id);
            
            // Log deletion
            db.prepare(`
                INSERT INTO audit_log (user_name, action, table_name, record_id, details, timestamp)
                VALUES (?, 'STORE_DELETE', 'store_items', ?, ?, ?)
            `).run('ADMIN', id, `Deleted store item: ${item.name}`, getEATTimestamp());
            
            res.json({ success: true, message: `Item "${item.name}" deleted` });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
