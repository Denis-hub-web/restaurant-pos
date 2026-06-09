const express = require('express');
const { getEATTimestamp, getBusinessDayTimestamp } = require('../utils/timezone');

module.exports = (db) => {
  const router = express.Router();

  const ensureCustomStockSummaryTables = () => {
    db.prepare(`
      CREATE TABLE IF NOT EXISTS custom_stock_summary_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();

    db.prepare(`
      CREATE TABLE IF NOT EXISTS custom_stock_summary_group_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_id INTEGER NOT NULL,
        item_id INTEGER,
        item_name TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(group_id, item_name),
        FOREIGN KEY(group_id) REFERENCES custom_stock_summary_groups(id) ON DELETE CASCADE
      )
    `).run();

    db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_custom_stock_group_items_group
      ON custom_stock_summary_group_items(group_id)
    `).run();
  };

  const clampGroupName = (v) => String(v || '').trim().slice(0, 60);

  const normalizeItemName = (value) => {
    if (value === null || value === undefined) return value;
    const raw = String(value);
    return raw.trim().replace(/\s+/g, ' ');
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
  };

  const isFootballModeEnabled = () => {
    ensureFootballModeTables();
    const row = db.prepare('SELECT enabled FROM football_mode_state WHERE id = 1').get();
    return Number(row?.enabled || 0) === 1;
  };

  const getFootballOverridePrice = (itemName, terminalRole) => {
    if (!itemName || !terminalRole) return null;
    ensureFootballModeTables();
    const row = db
      .prepare(
        `
        SELECT override_price
        FROM football_price_overrides
        WHERE item_name = ? COLLATE NOCASE AND terminal_role = ?
      `
      )
      .get(normalizeItemName(itemName), terminalRole);
    if (!row) return null;
    const v = Number(row.override_price);
    return Number.isFinite(v) && v > 0 ? v : null;
  };

  const getBaseSellPrice = (terminalRole, itemId, fallbackPrice) => {
    const id = itemId === null || itemId === undefined ? null : Number(itemId);
    if (id === null || !Number.isFinite(id)) {
      const p = Number(fallbackPrice);
      return Number.isFinite(p) && p > 0 ? p : null;
    }

    if (terminalRole === 'REGULAR') {
      const reg = db.prepare('SELECT sell_price FROM regular_items WHERE id = ?').get(id);
      if (reg && reg.sell_price !== undefined && reg.sell_price !== null) {
        const p = Number(reg.sell_price);
        if (Number.isFinite(p) && p > 0) return p;
      }
      const it = db.prepare('SELECT sell_price_regular as sell_price FROM items WHERE id = ?').get(id);
      if (it && it.sell_price !== undefined && it.sell_price !== null) {
        const p = Number(it.sell_price);
        if (Number.isFinite(p) && p > 0) return p;
      }
    }

    if (terminalRole === 'VIP') {
      const vip = db.prepare('SELECT sell_price FROM vip_items WHERE id = ?').get(id);
      if (vip && vip.sell_price !== undefined && vip.sell_price !== null) {
        const p = Number(vip.sell_price);
        if (Number.isFinite(p) && p > 0) return p;
      }
      const it = db
        .prepare('SELECT COALESCE(NULLIF(sell_price_vip, 0), sell_price_regular) as sell_price FROM items WHERE id = ?')
        .get(id);
      if (it && it.sell_price !== undefined && it.sell_price !== null) {
        const p = Number(it.sell_price);
        if (Number.isFinite(p) && p > 0) return p;
      }
    }

    if (terminalRole === 'KITCHEN') {
      const it = db.prepare('SELECT sell_price_regular as sell_price FROM items WHERE id = ?').get(id);
      if (it && it.sell_price !== undefined && it.sell_price !== null) {
        const p = Number(it.sell_price);
        if (Number.isFinite(p) && p > 0) return p;
      }
    }

    const p = Number(fallbackPrice);
    return Number.isFinite(p) && p > 0 ? p : null;
  };

  const toEATDateTimeString = (value) => {
    if (!value) return null;

    const raw = String(value);
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      return raw;
    }

    // DB timestamps are stored in EAT (UTC+3)
    d.setHours(d.getHours() + 3);

    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const logLedgerEvent = ({
    sessionId,
    tableId,
    waiterId,
    waiterName,
    terminalRole,
    action,
    itemId,
    itemName,
    qty,
    price,
    totalLine,
    timestamp,
    isGhost
  }) => {
    if (isGhost === 1 || isGhost === true) {
      console.log('👻 Ghost activity detected - skipping ledger entry');
      return;
    }
    console.log('📝 Logging ledger event:', { action, itemName, qty, terminalRole, timestamp });
    db.prepare(
      `
      INSERT INTO v2_ledger_events
        (session_id, table_id, waiter_id, waiter_name, terminal_role, action, item_id, item_name, qty, price, total_line, timestamp)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      sessionId || null,
      tableId || null,
      waiterId || null,
      waiterName || null,
      terminalRole || null,
      action,
      itemId || null,
      itemName || null,
      qty === undefined ? null : qty,
      price === undefined ? null : price,
      totalLine === undefined ? null : totalLine,
      timestamp || getBusinessDayTimestamp()
    );
  };

  const getStockTableForRole = (terminalRole) => {
    if (terminalRole === 'REGULAR') return 'regular_items';
    if (terminalRole === 'VIP') return 'vip_items';
    return null;
  };

  const adjustStock = (terminalRole, itemId, deltaQty) => {
    const stockTable = getStockTableForRole(terminalRole);
    if (!stockTable) return;
    if (!itemId) return;

    const delta = Number(deltaQty);
    if (!Number.isFinite(delta) || delta === 0) return;

    const exists = db.prepare(`SELECT 1 FROM ${stockTable} WHERE id = ?`).get(itemId);
    if (!exists) {
      return;
    }

    if (delta > 0) {
      const row = db.prepare(`SELECT current_stock FROM ${stockTable} WHERE id = ?`).get(itemId);
      const current = row ? Number(row.current_stock || 0) : 0;
      if (current < delta) {
        throw new Error(`Out of stock. Available: ${current}`);
      }
      db.prepare(`UPDATE ${stockTable} SET current_stock = current_stock - ? WHERE id = ?`).run(delta, itemId);
    } else {
      db.prepare(`UPDATE ${stockTable} SET current_stock = current_stock + ? WHERE id = ?`).run(Math.abs(delta), itemId);
    }
  };

  const getOpenSession = (tableId) => {
    return db
      .prepare(`
        SELECT * FROM v2_table_sessions
        WHERE table_id = ? AND closed_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      `)
      .get(tableId);
  };

  const getLastClosedSession = (tableId) => {
    return db
      .prepare(`
        SELECT * FROM v2_table_sessions
        WHERE table_id = ? AND closed_at IS NOT NULL
        ORDER BY id DESC
        LIMIT 1
      `)
      .get(tableId);
  };

  const ensureSession = (tableId, waiterId, waiterName) => {
    const existing = getOpenSession(tableId);
    if (existing) return existing;

    const ts = getEATTimestamp();
    const result = db
      .prepare(
        `
        INSERT INTO v2_table_sessions (table_id, opened_by_waiter_id, opened_by_waiter_name, opened_at)
        VALUES (?, ?, ?, ?)
      `
      )
      .run(tableId, waiterId || null, waiterName || null, ts);

    return db
      .prepare('SELECT * FROM v2_table_sessions WHERE id = ?')
      .get(result.lastInsertRowid);
  };

  router.get('/tables', (req, res) => {
    try {
      const { waiterId } = req.query;

      if (!waiterId) {
        return res.status(400).json({ success: false, error: 'waiterId is required' });
      }

      const rows = db
        .prepare(
          `
          SELECT
            t.id,
            t.table_number,
            t.waiter_id,
            s.id AS session_id,
            s.opened_at AS opened_at,
            s.closed_at AS closed_at,
            COALESCE(COUNT(i.id), 0) AS active_count
          FROM tables t
          LEFT JOIN v2_table_sessions s
            ON s.table_id = t.id
           AND s.closed_at IS NULL
          LEFT JOIN v2_session_items i
            ON i.session_id = s.id
           AND i.status IN ('pending', 'sent')
          WHERE t.waiter_id = ?
          GROUP BY t.id
          ORDER BY t.table_number
        `
        )
        .all(waiterId);

      const tables = rows.map((r) => ({
        id: r.id,
        table_number: r.table_number,
        waiter_id: r.waiter_id,
        status: r.active_count > 0 ? 'occupied' : 'available',
        opened_at: r.opened_at,
        closed_at: r.closed_at,
        active_count: r.active_count
      }));

      res.json({ success: true, tables });
    } catch (error) {
      console.error('v2 get tables error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/custom-stock-summary-general', (req, res) => {
    try {
      const terminalRoleRaw = req.query.terminalRole ? String(req.query.terminalRole).trim().toUpperCase() : '';
      const terminalRole = terminalRoleRaw && ['REGULAR', 'VIP', 'KITCHEN'].includes(terminalRoleRaw) ? terminalRoleRaw : null;
      if (!terminalRole) {
        return res.status(400).json({ success: false, error: 'terminalRole must be REGULAR, VIP, or KITCHEN' });
      }

      const tz = require('../utils/timezone');
      const businessDay = tz.getBusinessDayFilter();
      const startRaw = req.query.startDate ? String(req.query.startDate) : '';
      const endRaw = req.query.endDate ? String(req.query.endDate) : '';

      const isDateOnly = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim());

      let start = businessDay.start;
      let end = businessDay.end;

      if (startRaw && endRaw && isDateOnly(startRaw) && isDateOnly(endRaw)) {
        start = tz.getBusinessDayFilter(startRaw).start;
        end = tz.getBusinessDayFilter(endRaw).end;
      } else if (startRaw && isDateOnly(startRaw) && !endRaw) {
        start = tz.getBusinessDayFilter(startRaw).start;
        end = tz.getBusinessDayFilter(startRaw).end;
      } else if (!startRaw && endRaw && isDateOnly(endRaw)) {
        start = tz.getBusinessDayFilter(endRaw).start;
        end = tz.getBusinessDayFilter(endRaw).end;
      } else {
        start = startRaw ? startRaw : businessDay.start;
        end = endRaw ? endRaw : businessDay.end;
      }

      const menuItems = (() => {
        if (terminalRole === 'KITCHEN') {
          return db.prepare(`SELECT id, name FROM items WHERE requires_kitchen = 1 ORDER BY name COLLATE NOCASE`).all();
        }
        if (terminalRole === 'VIP') {
          return db.prepare(`SELECT id, name FROM vip_items ORDER BY name COLLATE NOCASE`).all();
        }
        return db.prepare(`SELECT id, name FROM regular_items ORDER BY name COLLATE NOCASE`).all();
      })();

      const currentNameById = new Map();
      for (const it of menuItems || []) {
        const id = Number(it.id);
        if (!Number.isFinite(id)) continue;
        currentNameById.set(id, String(it.name || ''));
      }

      const rows = db.prepare(`
        SELECT
          item_id,
          MAX(item_name) as any_item_name,
          COALESCE(SUM(qty), 0) as qty,
          COALESCE(SUM(total_line), 0) as amount
        FROM v2_ledger_events
        WHERE action = 'kitchen_print'
          AND terminal_role = ?
          AND datetime(timestamp) >= datetime(?)
          AND datetime(timestamp) <= datetime(?)
        GROUP BY item_id
      `).all(terminalRole, start, end);

      const itemAgg = new Map();
      for (const r of rows || []) {
        const rawItemId = r.item_id === null || r.item_id === undefined ? null : Number(r.item_id);
        const itemId = Number.isFinite(rawItemId) ? rawItemId : null;
        if (itemId === null) continue;
        const itemName = currentNameById.get(itemId) || String(r.any_item_name || '');
        itemAgg.set(String(itemId), {
          item_id: itemId,
          item_name: itemName,
          qty: Number(r.qty || 0),
          amount: Number(r.amount || 0)
        });
      }

      // Ensure all menu items exist even if zero sale
      for (const mi of menuItems || []) {
        const id = Number(mi.id);
        if (!Number.isFinite(id)) continue;
        const key = String(id);
        if (!itemAgg.has(key)) {
          itemAgg.set(key, { item_id: id, item_name: String(mi.name || ''), qty: 0, amount: 0 });
        }
      }

      const items = Array.from(itemAgg.values()).sort((a, b) => b.amount - a.amount || b.qty - a.qty || String(a.item_name || '').localeCompare(String(b.item_name || '')));
      const totals = items.reduce(
        (acc, it) => {
          acc.qty += Number(it.qty || 0);
          acc.amount += Number(it.amount || 0);
          return acc;
        },
        { qty: 0, amount: 0 }
      );

      res.json({
        success: true,
        group: { id: 0, name: `ALL ${terminalRole} ITEMS` },
        start,
        end,
        terminalRole,
        items,
        totals,
        byStaff: [],
        perItemStaff: {},
        topPerformer: null
      });
    } catch (error) {
      console.error('v2 custom stock summary general error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/tables', (req, res) => {
    try {
      const { waiterId, tableNumber } = req.body;

      if (!waiterId || !tableNumber) {
        return res.status(400).json({ success: false, error: 'waiterId and tableNumber are required' });
      }

      const result = db
        .prepare(
          `
          INSERT INTO tables (table_number, waiter_id, status)
          VALUES (?, ?, 'available')
        `
        )
        .run(tableNumber, waiterId);

      const newTable = db.prepare('SELECT * FROM tables WHERE id = ?').get(result.lastInsertRowid);
      res.json({ success: true, table: newTable });
    } catch (error) {
      console.error('v2 add table error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/tables/:id/orders', (req, res) => {
    try {
      const { id } = req.params;

      const allowReprint =
        String(req.query.reprint || '').toLowerCase() === '1' ||
        String(req.query.reprint || '').toLowerCase() === 'true';

      const openSession = getOpenSession(id);
      let session = openSession;
      let isReprint = false;

      if (!session) {
        if (!allowReprint) {
          return res.json({ success: true, orders: [], sessionId: null, isReprint: false });
        }

        session = getLastClosedSession(id);
        if (!session) {
          return res.json({ success: true, orders: [], sessionId: null, isReprint: false });
        }

        isReprint = true;
      }

      const statusFilter = isReprint ? "('billed')" : "('pending','sent')";

      const items = db
        .prepare(
          `
          SELECT
            i.id,
            i.added_by_waiter_id AS waiter_id,
            i.added_by_waiter_name AS waiter_name,
            ? AS table_id,
            i.item_id,
            i.item_name,
            i.qty,
            i.price,
            i.total_line,
            i.terminal_role,
            i.status,
            i.created_at AS timestamp
          FROM v2_session_items i
          WHERE i.session_id = ? AND i.status IN ${statusFilter}
          ORDER BY datetime(i.created_at) DESC
        `
        )
        .all(id, session.id);

      const orders = items.map((row) => ({
        id: row.id,
        waiter_id: row.waiter_id,
        waiter_name: row.waiter_name,
        table_id: row.table_id,
        item_id: row.item_id,
        item_name: row.item_name,
        qty: row.qty,
        price: row.price,
        total_line: row.total_line,
        terminal_role: row.terminal_role,
        action_type:
          row.status === 'pending'
            ? 'order'
            : row.status === 'sent'
              ? 'kitchen_print'
              : row.status === 'billed'
                ? 'bill_print'
                : 'void',
        timestamp: row.timestamp
      }));

      res.json({ success: true, orders, sessionId: session.id, isReprint });
    } catch (error) {
      console.error('v2 get table orders error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/add-item', (req, res) => {
    try {
      const { waiterId, waiterName, tableId, itemId, itemName, qty, price, terminalRole } = req.body;

      if (!tableId || !itemName || !qty || !terminalRole) {
        return res.status(400).json({ success: false, error: 'tableId, itemName, qty, terminalRole are required' });
      }

      const normalizedName = normalizeItemName(itemName);
      const basePrice = getBaseSellPrice(terminalRole, itemId, price);
      if (!basePrice) {
        return res.status(400).json({ success: false, error: 'Could not determine item price' });
      }

      const effectivePrice = isFootballModeEnabled()
        ? (getFootballOverridePrice(normalizedName, terminalRole) ?? basePrice)
        : basePrice;

      const ts = getEATTimestamp();

      const transaction = db.transaction(() => {
        const session = ensureSession(tableId, waiterId, waiterName);

        const existing = db
          .prepare(
            `
            SELECT id, qty, price
            FROM v2_session_items
            WHERE session_id = ? AND item_id IS ? AND terminal_role = ? AND status = 'pending' AND price = ?
          `
          )
          .get(session.id, itemId || null, terminalRole, effectivePrice);

        if (existing) {
          adjustStock(terminalRole, itemId, Number(qty));
          const newQty = existing.qty + Number(qty);
          const newTotal = Number(effectivePrice) * newQty;
          db.prepare(
            `
            UPDATE v2_session_items
            SET qty = ?, total_line = ?, updated_at = ?
            WHERE id = ?
          `
          ).run(newQty, newTotal, ts, existing.id);

          logLedgerEvent({
            sessionId: session.id,
            tableId,
            waiterId,
            waiterName,
            terminalRole,
            action: 'increment',
            itemId,
            itemName: normalizedName,
            qty: Number(qty),
            price: Number(effectivePrice),
            totalLine: Number(effectivePrice) * Number(qty),
            timestamp: ts,
            isGhost: req.body.is_ghost
          });
        } else {
          adjustStock(terminalRole, itemId, Number(qty));
          const totalLine = Number(effectivePrice) * Number(qty);
          db.prepare(
            `
            INSERT INTO v2_session_items
              (session_id, added_by_waiter_id, added_by_waiter_name, item_id, item_name, qty, price, total_line, terminal_role, status, created_at, updated_at)
            VALUES
              (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
          `
          ).run(session.id, waiterId || null, waiterName || null, itemId || null, normalizedName, qty, effectivePrice, totalLine, terminalRole, ts, ts);

          logLedgerEvent({
            sessionId: session.id,
            tableId,
            waiterId,
            waiterName,
            terminalRole,
            action: 'order',
            itemId,
            itemName: normalizedName,
            qty: Number(qty),
            price: Number(effectivePrice),
            totalLine,
            timestamp: ts,
            isGhost: req.body.is_ghost
          });
        }
      });

      transaction();

      res.json({ success: true, message: 'Item added' });
    } catch (error) {
      console.error('v2 add item error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.put('/items/:id/quantity', (req, res) => {
    try {
      const { id } = req.params;
      const { qty } = req.body;

      if (!qty || Number(qty) < 1) {
        return res.status(400).json({ success: false, error: 'qty must be >= 1' });
      }

      const current = db
        .prepare('SELECT id, session_id, item_id, item_name, price, qty, status, terminal_role, added_by_waiter_id, added_by_waiter_name FROM v2_session_items WHERE id = ?')
        .get(id);

      if (!current) {
        return res.status(404).json({ success: false, error: 'Item not found' });
      }

      if (current.status === 'sent') {
        return res.status(400).json({ success: false, error: 'Cannot edit printed items' });
      }

      if (current.status === 'billed' || current.status === 'void') {
        return res.status(400).json({ success: false, error: 'Cannot edit billed/void items' });
      }

      const ts = getEATTimestamp();
      const newQty = Number(qty);
      const oldQty = Number(current.qty);
      const delta = newQty - oldQty;

      const tx = db.transaction(() => {
        adjustStock(current.terminal_role, current.item_id, delta);
        const newTotal = Number(current.price) * newQty;

        db.prepare(
          `
          UPDATE v2_session_items
          SET qty = ?, total_line = ?, updated_at = ?
          WHERE id = ?
        `
        ).run(newQty, newTotal, ts, id);

        const table = db.prepare('SELECT table_id FROM v2_table_sessions WHERE id = ?').get(current.session_id);
        logLedgerEvent({
          sessionId: current.session_id,
          tableId: table ? table.table_id : null,
          waiterId: current.added_by_waiter_id,
          waiterName: current.added_by_waiter_name,
          terminalRole: current.terminal_role,
          action: 'increment',
          itemId: current.item_id,
          itemName: current.item_name,
          qty: delta,
          price: Number(current.price),
          totalLine: Number(current.price) * delta,
          timestamp: ts,
          isGhost: req.body.is_ghost
        });
      });

      tx();

      res.json({ success: true, message: 'Quantity updated' });
    } catch (error) {
      console.error('v2 update quantity error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.delete('/items/:id', (req, res) => {
    try {
      const { id } = req.params;

      const current = db
        .prepare('SELECT id, session_id, item_id, item_name, qty, price, status, terminal_role, added_by_waiter_id, added_by_waiter_name FROM v2_session_items WHERE id = ?')
        .get(id);

      if (!current) {
        return res.status(404).json({ success: false, error: 'Item not found' });
      }

      if (current.status === 'sent') {
        return res.status(400).json({ success: false, error: 'Cannot remove printed items' });
      }

      if (current.status === 'billed') {
        return res.status(400).json({ success: false, error: 'Cannot remove billed items' });
      }

      const ts = getEATTimestamp();

      const tx = db.transaction(() => {
        if (current.status !== 'void') {
          adjustStock(current.terminal_role, current.item_id, -Number(current.qty || 0));
        }

        db.prepare(
          `
          UPDATE v2_session_items
          SET status = 'void', updated_at = ?
          WHERE id = ?
        `
        ).run(ts, id);

        const table = db.prepare('SELECT table_id FROM v2_table_sessions WHERE id = ?').get(current.session_id);
        logLedgerEvent({
          sessionId: current.session_id,
          tableId: table ? table.table_id : null,
          waiterId: current.added_by_waiter_id,
          waiterName: current.added_by_waiter_name,
          terminalRole: current.terminal_role,
          action: 'void',
          itemId: current.item_id,
          itemName: current.item_name,
          qty: Number(current.qty),
          price: Number(current.price),
          totalLine: Number(current.price) * Number(current.qty),
          timestamp: ts,
          isGhost: req.body.is_ghost
        });
      });

      tx();

      res.json({ success: true, message: 'Item removed' });
    } catch (error) {
      console.error('v2 remove item error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/tables/:id/send-to-kitchen', (req, res) => {
    try {
      const { id } = req.params;
      const { terminalRole } = req.body;

      if (!terminalRole) {
        return res.status(400).json({ success: false, error: 'terminalRole is required' });
      }

      const session = getOpenSession(id);
      if (!session) {
        return res.json({ success: true, message: 'No open session' });
      }

      const ts = getEATTimestamp();

      const pending = db.prepare(
        `
        SELECT * FROM v2_session_items
        WHERE session_id = ? AND terminal_role = ? AND status = 'pending'
      `
      ).all(session.id, terminalRole);

      if (pending.length === 0) {
        return res.json({ success: true, message: 'No pending items to send' });
      }

      db.prepare(
        `
        UPDATE v2_session_items
        SET status = 'sent', updated_at = ?
        WHERE session_id = ? AND terminal_role = ? AND status = 'pending'
      `
      ).run(ts, session.id, terminalRole);

      for (const it of pending) {
        logLedgerEvent({
          sessionId: session.id,
          tableId: id,
          waiterId: it.added_by_waiter_id,
          waiterName: it.added_by_waiter_name,
          terminalRole: it.terminal_role,
          action: 'kitchen_print',
          itemId: it.item_id,
          itemName: it.item_name,
          qty: it.qty,
          price: it.price,
          totalLine: it.total_line,
          timestamp: ts,
          isGhost: req.body.is_ghost
        });
      }

      res.json({ success: true, message: 'Order sent to kitchen' });
    } catch (error) {
      console.error('v2 send to kitchen error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/tables/:id/print-bill', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId, waiterName, paymentMethod } = req.body;

      const openSession = getOpenSession(id);

      if (!openSession) {
        const last = getLastClosedSession(id);
        if (!last) {
          return res.status(400).json({ success: false, error: 'No items to bill for this table' });
        }

        const billedItems = db
          .prepare(
            `
            SELECT
              i.id,
              i.added_by_waiter_id AS waiter_id,
              i.added_by_waiter_name AS waiter_name,
              ? AS table_id,
              i.item_id,
              i.item_name,
              i.qty,
              i.price,
              i.total_line,
              i.terminal_role,
              'bill_print' AS action_type,
              i.updated_at AS timestamp
            FROM v2_session_items i
            WHERE i.session_id = ? AND i.status = 'billed'
            ORDER BY datetime(i.updated_at) DESC
          `
          )
          .all(id, last.id);

        const total = billedItems.reduce((sum, item) => sum + Number(item.total_line || 0), 0);

        return res.json({
          success: true,
          message: 'Bill reprinted',
          bill: {
            tableId: id,
            items: billedItems,
            total,
            timestamp: new Date().toISOString(),
            waiter: waiterName,
            paymentMethod: paymentMethod || 'Cash'
          },
          isReprint: true
        });
      }

      const transaction = db.transaction(() => {
        const ts = getEATTimestamp();

        const items = db
          .prepare(
            `
            SELECT * FROM v2_session_items
            WHERE session_id = ? AND status IN ('pending','sent')
          `
          )
          .all(openSession.id);

        const hasPending = items.some((it) => it.status === 'pending');
        if (hasPending) {
          throw new Error('Please print order first');
        }

        if (items.length === 0) {
          throw new Error('No items to bill for this table');
        }

        const total = items.reduce((sum, item) => sum + Number(item.total_line || 0), 0);

        db.prepare(
          `
          UPDATE v2_session_items
          SET status = 'billed', updated_at = ?
          WHERE session_id = ? AND status IN ('pending','sent')
        `
        ).run(ts, openSession.id);

        db.prepare(
          `
          UPDATE v2_table_sessions
          SET closed_at = ?, payment_method = ?, total = ?
          WHERE id = ?
        `
        ).run(ts, paymentMethod || 'Cash', total, openSession.id);

        for (const it of items) {
          logLedgerEvent({
            sessionId: openSession.id,
            tableId: id,
            waiterId,
            waiterName,
            terminalRole: it.terminal_role,
            action: 'bill_print',
            itemId: it.item_id,
            itemName: it.item_name,
            qty: it.qty,
            price: it.price,
            totalLine: it.total_line,
            timestamp: ts,
            isGhost: req.body.is_ghost
          });
        }

        return { ts, total };
      });

      const { total } = transaction();

      const billedItems = db
        .prepare(
          `
          SELECT
            i.id,
            i.added_by_waiter_id AS waiter_id,
            i.added_by_waiter_name AS waiter_name,
            ? AS table_id,
            i.item_id,
            i.item_name,
            i.qty,
            i.price,
            i.total_line,
            i.terminal_role,
            'bill_print' AS action_type,
            i.updated_at AS timestamp
          FROM v2_session_items i
          WHERE i.session_id = ? AND i.status = 'billed'
          ORDER BY datetime(i.updated_at) DESC
        `
        )
        .all(id, openSession.id);

      res.json({
        success: true,
        message: 'Bill printed and table released',
        bill: {
          tableId: id,
          items: billedItems,
          total,
          timestamp: new Date().toISOString(),
          waiter: waiterName,
          paymentMethod: paymentMethod || 'Cash'
        },
        isReprint: false
      });
    } catch (error) {
      console.error('v2 print bill error:', error);
      const msg = String(error?.message || 'Error');
      if (msg.toLowerCase().includes('please print order first')) {
        return res.status(400).json({ success: false, error: msg });
      }
      res.status(500).json({ success: false, error: msg });
    }
  });

  router.post('/tables/:id/void-bill', (req, res) => {
    try {
      const { id } = req.params;
      const { terminalRole } = req.body;

      const openSession = getOpenSession(id);
      const session = openSession || getLastClosedSession(id);
      if (!session) {
        return res.status(400).json({ success: false, error: 'No items to void for this table' });
      }

      if (!openSession) {
        return res.status(400).json({ success: false, error: 'Cannot void printed bill' });
      }

      const statuses = openSession ? "('pending')" : "('billed')";
      const whereTerminal = terminalRole ? ' AND terminal_role = ?' : '';
      const params = terminalRole ? [session.id, terminalRole] : [session.id];

      const activeItems = db
        .prepare(
          `
          SELECT * FROM v2_session_items
          WHERE session_id = ? AND status IN ${statuses}${whereTerminal}
        `
        )
        .all(...params);

      const sentItems = db
        .prepare(
          `
          SELECT *
          FROM v2_session_items
          WHERE session_id = ? AND status = 'sent'${whereTerminal}
        `
        )
        .all(...params);

      if (activeItems.length === 0) {
        if (sentItems.length === 0) {
          return res.status(400).json({ success: false, error: 'No items to void for this table' });
        }
      }

      const ts = getEATTimestamp();
      const printedTotal = sentItems.reduce((sum, it) => sum + Number(it.total_line || 0), 0);
      const isClearOnly = activeItems.length === 0 && sentItems.length > 0;

      const voidTx = db.transaction(() => {
        for (const it of activeItems) {
          adjustStock(it.terminal_role, it.item_id, -Number(it.qty || 0));
          logLedgerEvent({
            sessionId: session.id,
            tableId: id,
            waiterId: it.added_by_waiter_id,
            waiterName: it.added_by_waiter_name,
            terminalRole: it.terminal_role,
            action: 'void',
            itemId: it.item_id,
            itemName: it.item_name,
            qty: it.qty,
            price: it.price,
            totalLine: it.total_line,
            timestamp: ts
          });
        }

        if (sentItems.length > 0) {
          const updateSentParams = terminalRole ? [ts, session.id, terminalRole] : [ts, session.id];
          db.prepare(
            `
            UPDATE v2_session_items
            SET status = 'void', updated_at = ?
            WHERE session_id = ? AND status = 'sent'${whereTerminal}
          `
          ).run(...updateSentParams);
        }

        const updateParams = terminalRole ? [ts, session.id, terminalRole] : [ts, session.id];
        db.prepare(
          `
          UPDATE v2_session_items
          SET status = 'void', updated_at = ?
          WHERE session_id = ? AND status IN ${statuses}${whereTerminal}
        `
        ).run(...updateParams);

        const remaining = db
          .prepare(
            `
            SELECT COUNT(*) as cnt
            FROM v2_session_items
            WHERE session_id = ? AND status IN ('pending','sent','billed')
          `
          )
          .get(session.id);

        if (!remaining || remaining.cnt === 0) {
          db.prepare(
            `
            UPDATE v2_table_sessions
            SET closed_at = ?, payment_method = ?, total = ?
            WHERE id = ?
          `
          ).run(ts, sentItems.length > 0 ? 'CLEARED' : 'VOID', sentItems.length > 0 ? printedTotal : 0, session.id);
        } else if (!openSession) {
          db.prepare(
            `
            UPDATE v2_table_sessions
            SET payment_method = 'VOID', total = 0
            WHERE id = ?
          `
          ).run(session.id);
        }
      });

      voidTx();

      res.json({ success: true, message: isClearOnly ? 'Table cleared' : 'Order voided' });
    } catch (error) {
      console.error('v2 void bill error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/daily-sheet', (req, res) => {
    try {
      const { tableId, actionType, limit, waiterId, terminalRole, startDate, endDate } = req.query;

      let query = `
        SELECT
          id,
          waiter_id,
          waiter_name,
          table_id,
          item_id,
          COALESCE(
            CASE
              WHEN terminal_role = 'REGULAR' THEN ri.name
              WHEN terminal_role = 'VIP' THEN vi.name
              WHEN terminal_role = 'KITCHEN' THEN ki.name
            END,
            item_name
          ) AS item_name,
          qty,
          price,
          total_line,
          terminal_role,
          action AS action_type,
          timestamp
        FROM v2_ledger_events
        LEFT JOIN regular_items ri ON ri.id = v2_ledger_events.item_id
        LEFT JOIN vip_items vi ON vi.id = v2_ledger_events.item_id
        LEFT JOIN items ki ON ki.id = v2_ledger_events.item_id
        WHERE 1=1
      `;

      const params = [];

      if (waiterId) {
        query += ' AND waiter_id = ?';
        params.push(waiterId);
      }

      if (terminalRole) {
        query += ' AND terminal_role = ?';
        params.push(terminalRole);
      }

      if (tableId) {
        query += ' AND table_id = ?';
        params.push(tableId);
      }

      if (actionType) {
        query += ' AND action = ?';
        params.push(actionType);
      }

      // Use business day filter if no dates provided
      // This properly handles device calendar day timestamps
      const businessDay = require('../utils/timezone').getBusinessDayFilter();
      const start = startDate || businessDay.start;
      const end = endDate || businessDay.end;

      query += ' AND datetime(timestamp) >= datetime(?) AND datetime(timestamp) <= datetime(?)';
      params.push(start, end);

      console.log('📊 v2 Daily Sheet (business day adjusted):', {
        start,
        end,
        startDate,
        endDate,
        businessDay,
        note: 'Device timestamps adjusted to business day boundaries'
      });

      query += ' ORDER BY datetime(timestamp) DESC';

      const take = Number(limit || 50);
      if (Number.isFinite(take) && take > 0) {
        query += ' LIMIT ?';
        params.push(take);
      }

      const entries = db.prepare(query).all(...params);
      res.json({ success: true, entries });
    } catch (error) {
      console.error('v2 daily sheet error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Custom Stock Summary Groups
  router.get('/custom-stock-groups', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const groups = db.prepare(`
        SELECT id, name, created_at, updated_at
        FROM custom_stock_summary_groups
        ORDER BY datetime(updated_at) DESC
      `).all();
      const items = db.prepare(`
        SELECT group_id, item_id, item_name
        FROM custom_stock_summary_group_items
        ORDER BY item_name COLLATE NOCASE
      `).all();

      const byGroup = new Map();
      for (const g of groups) byGroup.set(g.id, { ...g, items: [] });
      for (const it of items) {
        const target = byGroup.get(it.group_id);
        if (target) target.items.push({ item_id: it.item_id, item_name: it.item_name });
      }

      res.json({ success: true, groups: Array.from(byGroup.values()) });
    } catch (error) {
      console.error('v2 custom-stock-groups list error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/custom-stock-groups', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const name = clampGroupName(req.body?.name);
      if (!name) {
        return res.status(400).json({ success: false, error: 'Group name is required' });
      }

      const count = db.prepare('SELECT COUNT(*) as c FROM custom_stock_summary_groups').get();
      if (Number(count?.c || 0) >= 10) {
        return res.status(400).json({ success: false, error: 'Maximum 10 groups allowed' });
      }

      const now = getEATTimestamp();
      const r = db.prepare(`
        INSERT INTO custom_stock_summary_groups (name, created_at, updated_at)
        VALUES (?, ?, ?)
      `).run(name, now, now);
      const row = db.prepare('SELECT id, name, created_at, updated_at FROM custom_stock_summary_groups WHERE id = ?').get(r.lastInsertRowid);
      res.json({ success: true, group: { ...row, items: [] } });
    } catch (error) {
      console.error('v2 custom-stock-groups create error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.put('/custom-stock-groups/:id', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ success: false, error: 'Invalid id' });
      }

      const name = clampGroupName(req.body?.name);
      if (!name) {
        return res.status(400).json({ success: false, error: 'Group name is required' });
      }

      const exists = db.prepare('SELECT id FROM custom_stock_summary_groups WHERE id = ?').get(id);
      if (!exists) {
        return res.status(404).json({ success: false, error: 'Group not found' });
      }

      db.prepare('UPDATE custom_stock_summary_groups SET name = ?, updated_at = ? WHERE id = ?').run(name, getEATTimestamp(), id);
      const row = db.prepare('SELECT id, name, created_at, updated_at FROM custom_stock_summary_groups WHERE id = ?').get(id);
      res.json({ success: true, group: row });
    } catch (error) {
      console.error('v2 custom-stock-groups update error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.delete('/custom-stock-groups/:id', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ success: false, error: 'Invalid id' });
      }

      const tx = db.transaction(() => {
        db.prepare('DELETE FROM custom_stock_summary_group_items WHERE group_id = ?').run(id);
        const result = db.prepare('DELETE FROM custom_stock_summary_groups WHERE id = ?').run(id);
        return result.changes;
      });

      const changes = tx();
      if (!changes) {
        return res.status(404).json({ success: false, error: 'Group not found' });
      }

      res.json({ success: true });
    } catch (error) {
      console.error('v2 custom-stock-groups delete error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.put('/custom-stock-groups/:id/items', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ success: false, error: 'Invalid id' });
      }

      const exists = db.prepare('SELECT id FROM custom_stock_summary_groups WHERE id = ?').get(id);
      if (!exists) {
        return res.status(404).json({ success: false, error: 'Group not found' });
      }

      const items = Array.isArray(req.body?.items) ? req.body.items : null;
      if (!items) {
        return res.status(400).json({ success: false, error: 'items[] is required' });
      }

      const cleaned = [];
      for (const it of items) {
        const itemName = normalizeItemName(it?.item_name);
        const itemIdRaw = it?.item_id;
        const itemId = itemIdRaw === null || itemIdRaw === undefined ? null : Number(itemIdRaw);
        if (!itemName) continue;
        cleaned.push({
          item_id: Number.isFinite(itemId) ? itemId : null,
          item_name: String(itemName).slice(0, 120)
        });
      }

      const tx = db.transaction(() => {
        db.prepare('DELETE FROM custom_stock_summary_group_items WHERE group_id = ?').run(id);
        const stmt = db.prepare(`
          INSERT OR IGNORE INTO custom_stock_summary_group_items (group_id, item_id, item_name, created_at)
          VALUES (?, ?, ?, ?)
        `);
        const now = getEATTimestamp();
        for (const it of cleaned) {
          stmt.run(id, it.item_id, it.item_name, now);
        }
        db.prepare('UPDATE custom_stock_summary_groups SET updated_at = ? WHERE id = ?').run(now, id);
      });
      tx();

      const saved = db.prepare(`
        SELECT item_id, item_name
        FROM custom_stock_summary_group_items
        WHERE group_id = ?
        ORDER BY item_name COLLATE NOCASE
      `).all(id);
      res.json({ success: true, items: saved });
    } catch (error) {
      console.error('v2 custom-stock-groups items update error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Custom Stock Summary (uses kitchen_print as source-of-truth)
  router.get('/custom-stock-summary', (req, res) => {
    try {
      ensureCustomStockSummaryTables();
      const groupId = Number(req.query.groupId);
      if (!Number.isFinite(groupId)) {
        return res.status(400).json({ success: false, error: 'groupId is required' });
      }

      const group = db.prepare('SELECT id, name FROM custom_stock_summary_groups WHERE id = ?').get(groupId);
      if (!group) {
        return res.status(404).json({ success: false, error: 'Group not found' });
      }

      const groupItems = db.prepare(`
        SELECT item_id, item_name
        FROM custom_stock_summary_group_items
        WHERE group_id = ?
        ORDER BY item_name COLLATE NOCASE
      `).all(groupId);

      if (!groupItems || groupItems.length === 0) {
        return res.json({
          success: true,
          group,
          start: null,
          end: null,
          terminalRole: req.query.terminalRole ? String(req.query.terminalRole).toUpperCase() : 'ALL',
          items: [],
          totals: { qty: 0, amount: 0 },
          byStaff: [],
          perItemStaff: {},
          topPerformer: null
        });
      }

      const terminalRole = req.query.terminalRole ? String(req.query.terminalRole).trim().toUpperCase() : '';
      const roleFilter = terminalRole && ['REGULAR', 'VIP', 'KITCHEN'].includes(terminalRole) ? terminalRole : null;

      const tz = require('../utils/timezone');
      const businessDay = tz.getBusinessDayFilter();
      const startRaw = req.query.startDate ? String(req.query.startDate) : '';
      const endRaw = req.query.endDate ? String(req.query.endDate) : '';

      const isDateOnly = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim());

      let start = businessDay.start;
      let end = businessDay.end;

      if (startRaw && endRaw && isDateOnly(startRaw) && isDateOnly(endRaw)) {
        start = tz.getBusinessDayFilter(startRaw).start;
        end = tz.getBusinessDayFilter(endRaw).end;
      } else if (startRaw && isDateOnly(startRaw) && !endRaw) {
        start = tz.getBusinessDayFilter(startRaw).start;
        end = tz.getBusinessDayFilter(startRaw).end;
      } else if (!startRaw && endRaw && isDateOnly(endRaw)) {
        start = tz.getBusinessDayFilter(endRaw).start;
        end = tz.getBusinessDayFilter(endRaw).end;
      } else {
        start = startRaw ? startRaw : businessDay.start;
        end = endRaw ? endRaw : businessDay.end;
      }

      // Query only kitchen_print events for tracked items
      const groupItemsWithId = groupItems.filter((it) => it.item_id !== null && it.item_id !== undefined && Number.isFinite(Number(it.item_id)));
      const groupItemsNoId = groupItems.filter((it) => it.item_id === null || it.item_id === undefined || !Number.isFinite(Number(it.item_id)));

      const itemIds = groupItemsWithId.map((it) => Number(it.item_id));
      const itemNamesFallback = groupItemsNoId.map((it) => String(it.item_name));

      const placeholdersIds = itemIds.map(() => '?').join(',');
      const placeholdersNames = itemNamesFallback.map(() => '?').join(',');

      const groupNameById = new Map();
      for (const gi of groupItemsWithId) {
        groupNameById.set(Number(gi.item_id), String(gi.item_name || ''));
      }

      let whereRole = '';
      const paramsBase = [];
      if (roleFilter) {
        whereRole = ' AND terminal_role = ?';
        paramsBase.push(roleFilter);
      }

      const rows = [];

      if (itemIds.length) {
        const byId = db.prepare(`
          SELECT
            waiter_name,
            item_id,
            MAX(item_name) as any_item_name,
            COALESCE(SUM(qty), 0) as qty,
            COALESCE(SUM(total_line), 0) as amount
          FROM v2_ledger_events
          WHERE action = 'kitchen_print'
            AND datetime(timestamp) >= datetime(?)
            AND datetime(timestamp) <= datetime(?)
            AND item_id IN (${placeholdersIds})
            ${whereRole}
          GROUP BY waiter_name, item_id
        `).all(start, end, ...itemIds, ...paramsBase);
        rows.push(...byId);
      }

      if (itemNamesFallback.length) {
        const byName = db.prepare(`
          SELECT
            waiter_name,
            item_id,
            item_name as any_item_name,
            COALESCE(SUM(qty), 0) as qty,
            COALESCE(SUM(total_line), 0) as amount
          FROM v2_ledger_events
          WHERE action = 'kitchen_print'
            AND datetime(timestamp) >= datetime(?)
            AND datetime(timestamp) <= datetime(?)
            AND item_name IN (${placeholdersNames})
            ${whereRole}
          GROUP BY waiter_name, item_name
        `).all(start, end, ...itemNamesFallback, ...paramsBase);
        rows.push(...byName);
      }

      const itemAgg = new Map();
      const staffAgg = new Map();
      const perItemStaff = {};

      for (const r of rows) {
        const waiter = String(r.waiter_name || 'UNKNOWN');
        const rawItemId = r.item_id === null || r.item_id === undefined ? null : Number(r.item_id);
        const itemId = Number.isFinite(rawItemId) ? rawItemId : null;
        const itemKey = itemId !== null ? String(itemId) : String(r.any_item_name || 'UNKNOWN');
        const itemName = itemId !== null ? (groupNameById.get(itemId) || String(r.any_item_name || 'UNKNOWN')) : String(r.any_item_name || 'UNKNOWN');
        const qty = Number(r.qty || 0);
        const amount = Number(r.amount || 0);

        if (!itemAgg.has(itemKey)) itemAgg.set(itemKey, { item_id: itemId, item_name: itemName, qty: 0, amount: 0 });
        const itRow = itemAgg.get(itemKey);
        itRow.qty += qty;
        itRow.amount += amount;

        if (!staffAgg.has(waiter)) staffAgg.set(waiter, { waiter_name: waiter, qty: 0, amount: 0 });
        const stRow = staffAgg.get(waiter);
        stRow.qty += qty;
        stRow.amount += amount;

        if (!perItemStaff[itemKey]) perItemStaff[itemKey] = [];
        perItemStaff[itemKey].push({ waiter_name: waiter, qty, amount });
      }

      // Ensure items in the group appear even if zero sales
      for (const gi of groupItems) {
        const rawId = gi.item_id === null || gi.item_id === undefined ? null : Number(gi.item_id);
        const giId = Number.isFinite(rawId) ? rawId : null;
        const key = giId !== null ? String(giId) : String(gi.item_name || '');
        if (!key) continue;
        if (!itemAgg.has(key)) {
          itemAgg.set(key, { item_id: giId, item_name: String(gi.item_name || ''), qty: 0, amount: 0 });
        }
      }

      const items = Array.from(itemAgg.values()).sort((a, b) => b.amount - a.amount || b.qty - a.qty || String(a.item_name || '').localeCompare(String(b.item_name || '')));
      const byStaff = Array.from(staffAgg.values()).sort((a, b) => b.amount - a.amount || b.qty - a.qty || a.waiter_name.localeCompare(b.waiter_name));

      // Sort each per-item staff list by amount desc, qty desc
      for (const key of Object.keys(perItemStaff)) {
        perItemStaff[key].sort((a, b) => b.amount - a.amount || b.qty - a.qty || a.waiter_name.localeCompare(b.waiter_name));
      }

      const totals = items.reduce(
        (acc, it) => {
          acc.qty += Number(it.qty || 0);
          acc.amount += Number(it.amount || 0);
          return acc;
        },
        { qty: 0, amount: 0 }
      );

      const topPerformer = byStaff.length
        ? {
          waiter_name: byStaff[0].waiter_name,
          amount: byStaff[0].amount,
          qty: byStaff[0].qty
        }
        : null;

      res.json({
        success: true,
        group,
        start,
        end,
        terminalRole: roleFilter || 'ALL',
        items,
        totals,
        byStaff,
        perItemStaff,
        topPerformer
      });
    } catch (error) {
      console.error('v2 custom stock summary error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.delete('/items/:id/hard-delete', (req, res) => {
    try {
      const { id } = req.params;
      const { waiterId, is_ghost } = req.body;

      if (!is_ghost) {
        return res.status(403).json({ success: false, error: 'Unauthorized: Ghost permissions required' });
      }

      const item = db.prepare('SELECT * FROM v2_session_items WHERE id = ?').get(id);
      if (!item) {
        return res.status(404).json({ success: false, error: 'Item not found' });
      }

      db.transaction(() => {
        // Return stock if it wasn't already voided
        if (item.status !== 'void') {
          adjustStock(item.terminal_role, item.item_id, -Number(item.qty || 0));
        }

        // Permenently delete from DB
        db.prepare('DELETE FROM v2_session_items WHERE id = ?').run(id);
      })();

      res.json({ success: true, message: 'Item permanently deleted' });
    } catch (error) {
      console.error('v2 hard delete error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.delete('/ledger/:id/hard-delete', (req, res) => {
    try {
      const { id } = req.params;
      const { is_ghost } = req.body;

      if (!is_ghost) {
        return res.status(403).json({ success: false, error: 'Unauthorized: Ghost permissions required' });
      }

      const event = db.prepare('SELECT * FROM v2_ledger_events WHERE id = ?').get(id);
      if (!event) {
        return res.status(404).json({ success: false, error: 'Ledger entry not found' });
      }

      db.transaction(() => {
        // 1. Restore stock if it was an order or a print action that deducted stock
        // Note: In this system, 'order' and 'kitchen_print' usually reflect stock deduction.
        if (['order', 'kitchen_print', 'increment'].includes(event.action)) {
          console.log(`👻 Ghost restoring stock for ${event.item_name}: ${event.qty}`);
          adjustStock(event.terminal_role, event.item_id, -Number(event.qty || 0));
        }

        // 2. Permanently delete from v2_ledger_events
        db.prepare('DELETE FROM v2_ledger_events WHERE id = ?').run(id);

        // 3. Try to find and delete matching entry in daily_sheet
        // We match by table, item, waiter, and proximity in time or just basic fields
        db.prepare(`
          DELETE FROM daily_sheet 
          WHERE table_id = ? 
          AND item_id = ? 
          AND waiter_id = ? 
          AND ABS(STRFTIME('%s', timestamp) - STRFTIME('%s', ?)) < 60
        `).run(event.table_id, event.item_id, event.waiter_id, event.timestamp);

        console.log(`👻 Ghost wiped ledger entry ${id} and matching daily_sheet records`);
      })();

      res.json({ success: true, message: 'Ledger entry permanently deleted' });
    } catch (error) {
      console.error('v2 ledger hard delete error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // --- SYSTEM MASTER LOCK ---
  router.get('/system/master-lock', (req, res) => {
    try {
      const lock = db.prepare("SELECT value FROM settings WHERE key = 'system_lockdown_active'").get();
      res.json({ success: true, is_locked: lock ? lock.value === '1' : false });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/system/master-lock', (req, res) => {
    try {
      const { isLocked } = req.body;
      console.log(`[MASTER LOCK] Setting isLocked = ${isLocked}`);
      const val = isLocked ? '1' : '0';

      // Save flag to settings table
      db.prepare(`
        INSERT OR REPLACE INTO settings (key, value) 
        VALUES ('system_lockdown_active', ?)
      `).run(val);

      // Also update role_locks for login enforcement (ignore if column missing)
      try {
        db.prepare(`UPDATE role_locks SET is_locked = ? WHERE role != 'ADMIN'`).run(isLocked ? 1 : 0);
      } catch (e2) {
        console.warn('[MASTER LOCK] role_locks update skipped:', e2.message);
      }

      res.json({ success: true, is_locked: isLocked });
    } catch (error) {
      console.error('[MASTER LOCK] Error:', error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/system/locks', (req, res) => {
    try {
      const locks = db.prepare('SELECT * FROM role_locks').all();
      res.json({ success: true, locks });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/system/check-lock', (req, res) => {
    try {
      const { role } = req.query;
      console.log(`[DEBUG] GET /system/check-lock - Role: "${role}"`);
      if (!role) return res.status(400).json({ success: false, error: 'Role is required' });

      const lock = db.prepare('SELECT is_locked FROM role_locks WHERE role = ?').get(role);
      res.json({ success: true, is_locked: lock ? lock.is_locked === 1 : false });
    } catch (error) {
      console.error('Check lock error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/system/locks', (req, res) => {
    try {
      const { role, isLocked, roles } = req.body;
      console.log(`[DEBUG] POST /system/locks - Role: "${role}", Roles: ${JSON.stringify(roles)}, isLocked: ${isLocked}`);
      
      if (roles && Array.isArray(roles)) {
        // ... bulk update
        const stmt = db.prepare(`
          UPDATE role_locks 
          SET is_locked = ?, updated_at = (datetime('now', '+3 hours')) 
          WHERE role = ? AND role != 'ADMIN'
        `);
        
        const transaction = db.transaction(() => {
          for (const r of roles) {
            stmt.run(isLocked ? 1 : 0, r);
          }
        });
        transaction();
        
        return res.json({ success: true, message: `Bulk lock status updated for roles: ${roles.join(', ')}` });
      }

      if (!role) return res.status(400).json({ success: false, error: 'Role is required' });
      
      db.prepare(`
        UPDATE role_locks 
        SET is_locked = ?, updated_at = (datetime('now', '+3 hours')) 
        WHERE role = ?
      `).run(isLocked ? 1 : 0, role);
      
      res.json({ success: true, message: `Role ${role} lock status updated to ${isLocked}` });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  return router;
};
