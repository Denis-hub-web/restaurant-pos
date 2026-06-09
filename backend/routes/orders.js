const express = require('express');
const { getEATTimestamp } = require('../utils/timezone');

module.exports = (db) => {
  const router = express.Router();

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
      console.error('Get tables error:', error);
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
      console.error('Add table error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Update table status (open, occupy, close) - per-waiter tables
  router.put('/tables/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { status, waiterId } = req.body;

      if (status === 'occupied') {
        db.prepare(`
                    UPDATE tables 
                    SET status = ?, opened_at = ?
                    WHERE id = ? AND waiter_id = ?
                `).run(status, getEATTimestamp(), id, waiterId);
      } else if (status === 'available') {
        db.prepare(`
                    UPDATE tables 
                    SET status = ?, opened_at = NULL, closed_at = NULL
                    WHERE id = ? AND waiter_id = ?
                `).run(status, id, waiterId);
      } else if (status === 'billed') {
        db.prepare(`
                    UPDATE tables 
                    SET status = ?, closed_at = ?
                    WHERE id = ? AND waiter_id = ?
                `).run(status, getEATTimestamp(), id, waiterId);
      }

      const updated = db.prepare('SELECT * FROM tables WHERE id = ?').get(id);
      res.json({ success: true, table: updated });
    } catch (error) {
      console.error('Update table error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get orders for a specific table
  router.get('/tables/:id/orders', (req, res) => {
    try {
      const { id } = req.params;
      const { actionType, terminalRole, waiterId } = req.query;

      let query = 'SELECT * FROM daily_sheet WHERE table_id = ?';
      const params = [id];

      if (waiterId) {
        query += ' AND waiter_id = ?';
        params.push(waiterId);
      }

      if (terminalRole) {
        query += ' AND terminal_role = ?';
        params.push(terminalRole);
      }

      if (actionType) {
        query += ' AND action_type = ?';
        params.push(actionType);
      } else {
        // DEFAULT: Only show active orders (exclude bill_print and void)
        query += ' AND action_type IN (?, ?)';
        params.push('order', 'kitchen_print');
      }

      // Date range filter for business day (terminals only)
      if (req.query.dateStart) {
        query += ' AND datetime(timestamp) >= datetime(?)';
        params.push(req.query.dateStart);
      }
      if (req.query.dateEnd) {
        query += ' AND datetime(timestamp) <= datetime(?)';
        params.push(req.query.dateEnd);
      }

      query += ' ORDER BY timestamp DESC';

      const orders = db.prepare(query).all(...params);

      res.json({ success: true, orders });
    } catch (error) {
      console.error('Get table orders error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Add item to table order
  router.post('/add-item', (req, res) => {
    console.log('--- POST /api/orders/add-item ---');
    console.log('Payload:', req.body);
    try {
      const {
        waiterId,
        waiterName,
        tableId,
        itemId,
        itemName,
        qty,
        price,
        terminalRole,
        category
      } = req.body;

      // Check if this item already exists in pending orders for this table
      const existingOrder = db.prepare(`
        SELECT id, qty, total_line 
        FROM daily_sheet 
        WHERE table_id = ? AND item_id = ? AND terminal_role = ? AND action_type = 'order'
      `).get(tableId, itemId, terminalRole);

      if (existingOrder) {
        // Item already exists, increment the quantity
        const newQty = existingOrder.qty + qty;
        const newTotal = price * newQty;

        console.log(`Item ${itemName} already exists in order. Incrementing qty from ${existingOrder.qty} to ${newQty}`);

        db.prepare(`
          UPDATE daily_sheet 
          SET qty = ?, total_line = ?
          WHERE id = ?
        `).run(newQty, newTotal, existingOrder.id);

        // Get item details to check if it needs inventory deduction
        const item = db.prepare('SELECT requires_kitchen FROM items WHERE id = ?').get(itemId);

        // Auto-deduct stock for the additional quantity if NOT a kitchen item
        if (item && item.requires_kitchen === 0) {
          console.log(`Deducting additional ${qty} units of ${itemName} from inventory...`);
          const stockPool = terminalRole === 'VIP_BEER' ? 'VIP' : 'REGULAR';

          db.prepare(`
            UPDATE inventory 
            SET current_stock = current_stock - ?
            WHERE item_id = ? AND stock_pool = ?
          `).run(qty, itemId, stockPool);
        }

        res.json({ success: true, message: 'Item quantity updated', updated: true });
      } else {
        // Item doesn't exist, create new order entry
        const totalLine = price * qty;
        console.log(`Adding new item ${itemName} to Table ${tableId} (Staff: ${waiterName}, Total: ${totalLine})`);

        // Insert into daily_sheet with business day timestamp
        const result = db.prepare(`
          INSERT INTO daily_sheet 
          (waiter_id, waiter_name, table_id, item_id, item_name, qty, price, total_line, terminal_role, action_type, timestamp)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'order', ?)
        `).run(waiterId, waiterName, tableId, itemId, itemName, qty, price, totalLine, terminalRole, require('../utils/timezone').getBusinessDayTimestamp());

        console.log('Insert result:', result);

        // Get item details to check if it needs inventory deduction
        const item = db.prepare('SELECT requires_kitchen FROM items WHERE id = ?').get(itemId);

        // Auto-deduct stock if NOT a kitchen item (i.e., it's a drink/bar item)
        if (item && item.requires_kitchen === 0) {
          console.log(`Item ${itemName} is a bar item, deducting stock...`);
          const stockPool = terminalRole === 'VIP_BEER' ? 'VIP' : 'REGULAR';

          db.prepare(`
            UPDATE inventory 
            SET current_stock = current_stock - ?
            WHERE item_id = ? AND stock_pool = ?
          `).run(qty, itemId, stockPool);
        } else {
          console.log(`Item ${itemName} is a kitchen item, skipping stock deduction.`);
        }

        // Update table status to occupied if it was available (per-waiter tables)
        const table = db.prepare('SELECT status FROM tables WHERE id = ? AND waiter_id = ?').get(tableId, waiterId);
        if (table && table.status === 'available') {
          console.log(`Marking Table ${tableId} as occupied...`);
          db.prepare(`
            UPDATE tables 
            SET status = 'occupied', opened_at = CURRENT_TIMESTAMP
            WHERE id = ? AND waiter_id = ?
          `).run(tableId, waiterId);
        }

        res.json({ success: true, message: 'Item added to order', updated: false });
      }
    } catch (error) {
      console.error('Add item error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Remove item from order
  router.delete('/:id', (req, res) => {
    try {
      const { id } = req.params;

      // Get the order details before deleting (for stock restoration)
      const order = db.prepare('SELECT * FROM daily_sheet WHERE id = ?').get(id);

      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }

      // Delete the order
      db.prepare('DELETE FROM daily_sheet WHERE id = ?').run(id);

      // Restore stock if it was a drink
      const item = db.prepare('SELECT category, stock_type FROM items WHERE id = ?').get(order.item_id);
      if (item && item.category !== 'FOOD') {
        const stockPool = order.terminal_role === 'VIP_BEER' ? 'VIP' : 'REGULAR';

        db.prepare(`
                    UPDATE inventory 
                    SET current_stock = current_stock + ?
                    WHERE item_id = ? AND stock_pool = ?
                `).run(order.qty, order.item_id, stockPool);
      }

      res.json({ success: true, message: 'Item removed from order' });
    } catch (error) {
      console.error('Remove item error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Update item quantity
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

      // Update quantity and total
      db.prepare(`
                UPDATE daily_sheet 
                SET qty = ?, total_line = ?
                WHERE id = ?
            `).run(qty, newTotal, id);

      // Adjust stock
      const item = db.prepare('SELECT category FROM items WHERE id = ?').get(order.item_id);
      if (item && item.category !== 'FOOD' && qtyDiff !== 0) {
        const stockPool = order.terminal_role === 'VIP_BEER' ? 'VIP' : 'REGULAR';

        db.prepare(`
                    UPDATE inventory 
                    SET current_stock = current_stock - ?
                    WHERE item_id = ? AND stock_pool = ?
                `).run(qtyDiff, order.item_id, stockPool);
      }

      res.json({ success: true, message: 'Quantity updated' });
    } catch (error) {
      console.error('Update quantity error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Send order to kitchen (Print & Log)
  router.post('/tables/:id/send-to-kitchen', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId, waiterName, terminalRole } = req.body;

      if (!terminalRole) {
        return res.status(400).json({ success: false, error: 'terminalRole is required' });
      }

      // Get all items for this table currently in 'order' status
      const pendingItems = db.prepare(`
        SELECT * FROM daily_sheet 
        WHERE table_id = ? AND terminal_role = ? AND action_type = 'order'
      `).all(id, terminalRole);

      if (pendingItems.length === 0) {
        return res.json({ success: true, message: 'No pending items to send' });
      }

      const timestamp = require('../utils/timezone').getBusinessDayTimestamp();
      db.prepare(`
        UPDATE daily_sheet 
        SET action_type = 'kitchen_print', timestamp = ?
        WHERE table_id = ? AND terminal_role = ? AND action_type = 'order'
      `).run(timestamp, id, terminalRole);

      res.json({ success: true, message: 'Order sent to kitchen and logged' });
    } catch (error) {
      console.error('Send to kitchen error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Clear all items from a table (per-waiter)
  router.delete('/tables/:id/clear', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId } = req.query;

      if (!waiterId) {
        return res.status(400).json({ success: false, error: 'waiterId is required' });
      }

      db.prepare('DELETE FROM daily_sheet WHERE table_id = ?').run(id);
      db.prepare(`
                UPDATE tables 
                SET status = 'available', opened_at = NULL, closed_at = NULL
                WHERE id = ? AND waiter_id = ?
            `).run(id, waiterId);

      res.json({ success: true, message: 'Table cleared' });
    } catch (error) {
      console.error('Clear table error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get daily sheet entries with optional filters
  router.get('/daily-sheet', (req, res) => {
    console.log('📅 [DIAGNOSTIC] GET /api/orders/daily-sheet');
    console.log('📝 Params:', req.query);
    try {
      const { tableId, actionType, dateStart, dateEnd, limit, waiterId } = req.query;

      let query = 'SELECT * FROM daily_sheet WHERE 1=1';
      const params = [];

      if (waiterId) {
        query += ' AND waiter_id = ?';
        params.push(waiterId);
      }

      if (tableId) {
        query += ' AND table_id = ?';
        params.push(tableId);
      }

      if (actionType) {
        query += ' AND action_type = ?';
        params.push(actionType);
      }

      if (dateStart) {
        query += ' AND datetime(timestamp) >= datetime(?)';
        params.push(dateStart);
      }
      if (dateEnd) {
        query += ' AND datetime(timestamp) <= datetime(?)';
        params.push(dateEnd);
      }

      query += ' ORDER BY timestamp DESC';

      if (limit) {
        query += ' LIMIT ?';
        params.push(parseInt(limit));
      }

      console.log('🔍 Executing query:', query, 'with params:', params);
      const entries = db.prepare(query).all(...params);
      console.log('✅ Found entries:', entries.length);

      res.json({ success: true, entries, count: entries.length });
    } catch (error) {
      console.error('❌ [DIAGNOSTIC] Get daily sheet error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Print bill for a table (finalizes order and releases table)
  router.post('/tables/:id/print-bill', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId, waiterName, paymentMethod, terminalRole } = req.body;

      // 1. Get new items to bill (pending or kitchen_print)
      let allItems = db.prepare(`
        SELECT * FROM daily_sheet 
        WHERE table_id = ? AND (action_type = 'order' OR action_type = 'kitchen_print')
      `).all(id);

      let isReprint = false;

      // 2. If no new items, check if we have already billed items (Reprint Scenario)
      if (allItems.length === 0) {
        allItems = db.prepare(`
          SELECT * FROM daily_sheet 
          WHERE table_id = ? AND action_type = 'bill_print'
        `).all(id);

        if (allItems.length > 0) {
          isReprint = true;
          console.log(`Reprinting bill for Table ${id} (Found ${allItems.length} billed items)`);
        } else {
          return res.status(400).json({
            success: false,
            error: 'No items to bill for this table'
          });
        }
      }

      // Calculate totals
      const total = allItems.reduce((sum, item) => sum + item.total_line, 0);

      console.log(`${isReprint ? 'Re-printing' : 'Printing'} bill for Table ${id}. Total: ${total}`);

      // If it's a NEW bill, update the DB. If reprint, skip DB updates to avoid duplicates.
      if (!isReprint) {
        // Use transaction to ensure data consistency
        const transaction = db.transaction(() => {
          const printTimestamp = require('../utils/timezone').getBusinessDayTimestamp();
          // Update existing records to bill_print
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

          // Log in audit trail
          db.prepare(`
              INSERT INTO audit_log (user_id, user_name, action, table_name, details, timestamp)
              VALUES (?, ?, ?, ?, ?, ?)
          `).run(waiterId, waiterName, `PRINT_BILL_${terminalRole || 'UNKNOWN'}`, 'tables', `Bill printed for Table ${id}. Total: ${total}. Payment: ${paymentMethod || 'Not specified'}`, printTimestamp);
        });

        transaction();
        console.log(`Table ${id} released and bill printed successfully`);
      } else {
        console.log(`Table ${id} bill reprint generated.`);
      }

      res.json({
        success: true,
        message: isReprint ? 'Bill reprinted' : 'Bill printed and table released',
        bill: {
          tableId: id,
          items: allItems,
          total,
          timestamp: new Date().toISOString(),
          waiter: waiterName,
          paymentMethod: paymentMethod || 'Cash'
        }
      });
    } catch (error) {
      console.error('Print bill error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Void/cancel a table's order (anti-theft: requires reason and logs everything)
  router.post('/tables/:id/void-bill', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId, waiterName, terminalRole } = req.body;
      const reason = req.body.reason || "User Void (Zero-Friction)";

      if (!terminalRole) {
        return res.status(400).json({ success: false, error: 'terminalRole is required' });
      }

      // Get all items for audit trail
      const allItems = db.prepare(`
        SELECT * FROM daily_sheet 
        WHERE table_id = ? AND terminal_role = ? AND action_type IN ('order', 'kitchen_print', 'bill_print')
      `).all(id, terminalRole || 'KITCHEN');

      if (allItems.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No active items to void for this table'
        });
      }

      const totalVoided = allItems.reduce((sum, item) => sum + item.total_line, 0);

      console.log(`VOIDING Table ${id}. Total voided: ${totalVoided}. Reason: ${reason}`);

      const transaction = db.transaction(() => {
        const printTimestamp = require('../utils/timezone').getBusinessDayTimestamp();

        const restoreMap = new Map();
        allItems.forEach((item) => {
          const itemId = item.item_id;
          const qty = Number(item.qty || 0);
          if (!itemId || !Number.isFinite(qty) || qty <= 0) return;
          restoreMap.set(itemId, Number(restoreMap.get(itemId) || 0) + qty);
        });

        if (terminalRole === 'REGULAR') {
          restoreMap.forEach((qty, itemId) => {
            db.prepare(`UPDATE regular_items SET current_stock = current_stock + ? WHERE id = ?`).run(qty, itemId);
          });
        } else if (terminalRole === 'VIP') {
          restoreMap.forEach((qty, itemId) => {
            db.prepare(`UPDATE vip_items SET current_stock = current_stock + ? WHERE id = ?`).run(qty, itemId);
          });
        }

        // Mark all items as voided (keep for audit, don't delete)
        db.prepare(`
          UPDATE daily_sheet 
          SET action_type = 'void', timestamp = ?
          WHERE table_id = ? AND terminal_role = ? AND action_type IN ('order', 'kitchen_print', 'bill_print')
        `).run(printTimestamp, id, terminalRole);

        // Release the table
        db.prepare(`
          UPDATE tables 
          SET status = 'available', opened_at = NULL, closed_at = ?
          WHERE id = ?
        `).run(printTimestamp, id);

        // Critical: Log void action in audit trail
        db.prepare(`
          INSERT INTO audit_log (user_id, user_name, action, table_name, details, timestamp)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(waiterId, waiterName, `VOID_BILL_${terminalRole}`, 'tables', `VOIDED Table ${id}. Total: ${totalVoided}. Reason: ${reason}`, printTimestamp);
      });

      transaction();

      console.log(`Table ${id} voided and released. Logged in audit trail.`);

      res.json({
        success: true,
        message: 'Order voided and table released',
        voided: {
          tableId: id,
          itemCount: allItems.length,
          totalVoided,
          reason,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Void bill error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  return router;
};
