const express = require('express');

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

    // Get all items with optional category filter
    router.get('/', (req, res) => {
        try {
            const { category, requires_kitchen, price_tier, terminal_role } = req.query;

            const tier = String(price_tier || 'regular').toLowerCase();
            const sellExpr = tier === 'vip'
                ? "COALESCE(NULLIF(sell_price_vip, 0), sell_price_regular)"
                : 'sell_price_regular';

            const footballEnabled = isFootballModeEnabled();
            const requestedRole = String(terminal_role || '').toUpperCase();
            const footballRole = requestedRole === 'REGULAR' || requestedRole === 'VIP' || requestedRole === 'KITCHEN'
                ? requestedRole
                : (tier === 'vip' ? 'VIP' : 'REGULAR');
            const selectExpr = footballEnabled
                ? `COALESCE(fpo.override_price, ${sellExpr})`
                : sellExpr;
            const joinExpr = footballEnabled
                ? ` LEFT JOIN football_price_overrides fpo ON fpo.item_name = items.name COLLATE NOCASE AND fpo.terminal_role = ?`
                : '';

            let query = `SELECT items.*, ${selectExpr} as sell_price FROM items${joinExpr} WHERE 1=1`;
            const params = [];

            if (footballEnabled) {
                params.push(footballRole);
            }

            if (category) {
                query += ' AND category = ?';
                params.push(category);
            }

            if (requires_kitchen !== undefined) {
                query += ' AND requires_kitchen = ?';
                params.push(parseInt(requires_kitchen));
            }

            query += ' ORDER BY name';

            const items = db.prepare(query).all(...params);

            res.json({ success: true, items });
        } catch (error) {
            console.error('Get items error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
