// Admin Analytics Routes
// Comprehensive analytics backend for admin dashboard

const express = require('express');

module.exports = (db) => {
    const router = express.Router();

    const pad2 = (n) => String(n).padStart(2, '0');
    const toISODate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

    // ========================================
    // 1. AUTHENTICATION
    // ========================================

    /**
     * POST /api/admin/auth/login
     * Admin 6-digit passcode authentication
     */
    router.post('/auth/login', (req, res) => {
        try {
            const { passcode } = req.body;

            // Validate passcode format (must be exactly 6 digits)
            if (!/^\d{6}$/.test(passcode)) {
                return res.status(400).json({ success: false, error: 'Passcode must be exactly 6 digits' });
            }

            const settings = db.prepare('SELECT admin_passcode FROM admin_settings WHERE id = 1').get();

            if (passcode === settings.admin_passcode) {
                res.json({ success: true, token: 'admin-authenticated' });
            } else {
                res.status(401).json({ success: false, error: 'Invalid passcode' });
            }
        } catch (error) {
            console.error('Admin login error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/ceo-snapshot', (req, res) => {
        try {
            const { startDate, endDate, terminal } = req.query;
            const todayLocal = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split('T')[0];

            const periodStart = startDate || todayLocal;
            const periodEnd = endDate || todayLocal;

            const start = new Date(`${periodStart}T00:00:00`);
            const end = new Date(`${periodEnd}T00:00:00`);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

            const prevStart = toISODate(new Date(start.getTime() - diffDays * 24 * 60 * 60 * 1000));
            const prevEnd = toISODate(new Date(end.getTime() - diffDays * 24 * 60 * 60 * 1000));
            const lastWeekStart = toISODate(new Date(start.getTime() - 7 * 24 * 60 * 60 * 1000));
            const lastWeekEnd = toISODate(new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000));

            const buildWhere = (s, e, actionType) => {
                let whereClause = `DATE(timestamp) BETWEEN ? AND ? AND action_type = ? AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)`;
                const params = [s, e, actionType];
                if (terminal && terminal !== 'ALL') {
                    if (String(terminal).toUpperCase() === 'KITCHEN') {
                        whereClause += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                    } else {
                        whereClause += ' AND terminal_role = ?';
                        params.push(terminal);
                    }
                }
                return { whereClause, params };
            };

            const salesNow = buildWhere(periodStart, periodEnd, 'bill_print');
            const salesPrev = buildWhere(prevStart, prevEnd, 'bill_print');
            const salesLastWeek = buildWhere(lastWeekStart, lastWeekEnd, 'bill_print');

            const getStats = (w) => db.prepare(`
                SELECT
                  COUNT(DISTINCT table_id) as total_orders,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COALESCE(AVG(total_line), 0) as avg_order_value,
                  COUNT(*) as total_items
                FROM daily_sheet
                WHERE ${w.whereClause}
            `).get(...w.params);

            const periodStats = getStats(salesNow);
            const prevStats = getStats(salesPrev);
            const lastWeekStats = getStats(salesLastWeek);

            const terminalBreakdown = db.prepare(`
                SELECT
                  CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END as terminal_role,
                  COUNT(DISTINCT table_id) as orders,
                  COALESCE(SUM(total_line), 0) as revenue
                FROM daily_sheet
                WHERE ${salesNow.whereClause}
                GROUP BY CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END
            `).all(...salesNow.params);

            const topProducts = (() => {
                let q = `
                SELECT
                  item_name as name,
                  SUM(qty) as units_sold,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COUNT(DISTINCT table_id) as orders
                FROM daily_sheet
                WHERE DATE(timestamp) BETWEEN ? AND ?
                  AND action_type IN ('kitchen_print', 'bill_print')
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
                `;

                const p = [periodStart, periodEnd];

                if (terminal && terminal !== 'ALL') {
                    if (String(terminal).toUpperCase() === 'KITCHEN') {
                        q += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                    } else {
                        q += ' AND terminal_role = ?';
                        p.push(terminal);
                    }
                }

                q += `
                GROUP BY item_name
                ORDER BY total_revenue DESC
                LIMIT 5
            `;

                return db.prepare(q).all(...p);
            })();

            const lowStockRegular = db.prepare(`
                SELECT name, current_stock FROM regular_items WHERE current_stock < 10 AND is_available = 1
            `).all();

            const lowStockVIP = db.prepare(`
                SELECT name, current_stock FROM vip_items WHERE current_stock < 10 AND is_available = 1
            `).all();

            const lowStockItems = [...lowStockRegular, ...lowStockVIP];

            const hasV2Ledger = !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='v2_ledger_events'").get();
            let collections = {
                total_bills: 0,
                total_amount: 0,
                collected_bills: 0,
                collected_amount: 0,
                pending_bills: 0,
                pending_amount: 0
            };

            if (hasV2Ledger) {
                const row = db.prepare(`
                    SELECT
                      COUNT(CASE WHEN action = 'kitchen_print' THEN 1 END) as total_bills,
                      COALESCE(SUM(CASE WHEN action = 'kitchen_print' THEN total_line ELSE 0 END), 0) as total_amount,
                      COUNT(CASE WHEN action = 'kitchen_print' AND COALESCE(collected, 0) = 1 THEN 1 END) as collected_bills,
                      COALESCE(SUM(CASE WHEN action = 'kitchen_print' AND COALESCE(collected, 0) = 1 THEN total_line ELSE 0 END), 0) as collected_amount,
                      COUNT(CASE WHEN action = 'kitchen_print' AND COALESCE(collected, 0) = 0 THEN 1 END) as pending_bills,
                      COALESCE(SUM(CASE WHEN action = 'kitchen_print' AND COALESCE(collected, 0) = 0 THEN total_line ELSE 0 END), 0) as pending_amount
                    FROM v2_ledger_events
                    WHERE date(timestamp) BETWEEN date(?) AND date(?)
                      AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
                    ${terminal && terminal !== 'ALL'
                        ? (String(terminal).toUpperCase() === 'KITCHEN' ? "AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'" : 'AND terminal_role = ?')
                        : ''}
                `).get(...(terminal && terminal !== 'ALL'
                            ? (String(terminal).toUpperCase() === 'KITCHEN' ? [periodStart, periodEnd] : [periodStart, periodEnd, terminal])
                            : [periodStart, periodEnd]));

                collections = {
                    total_bills: row.total_bills || 0,
                    total_amount: row.total_amount || 0,
                    collected_bills: row.collected_bills || 0,
                    collected_amount: row.collected_amount || 0,
                    pending_bills: row.pending_bills || 0,
                    pending_amount: row.pending_amount || 0
                };
            }

            const safePct = (cur, prev) => {
                const p = Number(prev || 0);
                const c = Number(cur || 0);
                if (p <= 0) return 0;
                return ((c - p) / p) * 100;
            };

            res.json({
                success: true,
                data: {
                    period: { startDate: periodStart, endDate: periodEnd },
                    sales: {
                        totalOrders: periodStats.total_orders,
                        totalRevenue: periodStats.total_revenue,
                        avgOrderValue: Math.round(periodStats.avg_order_value),
                        totalItems: periodStats.total_items
                    },
                    compare: {
                        previousPeriod: {
                            startDate: prevStart,
                            endDate: prevEnd,
                            totalOrders: prevStats.total_orders,
                            totalRevenue: prevStats.total_revenue,
                            avgOrderValue: Math.round(prevStats.avg_order_value),
                            revenueChangePct: Math.round(safePct(periodStats.total_revenue, prevStats.total_revenue) * 10) / 10
                        },
                        lastWeek: {
                            startDate: lastWeekStart,
                            endDate: lastWeekEnd,
                            totalOrders: lastWeekStats.total_orders,
                            totalRevenue: lastWeekStats.total_revenue,
                            avgOrderValue: Math.round(lastWeekStats.avg_order_value),
                            revenueChangePct: Math.round(safePct(periodStats.total_revenue, lastWeekStats.total_revenue) * 10) / 10
                        }
                    },
                    terminalBreakdown,
                    topProducts,
                    lowStock: {
                        alerts: lowStockItems.length,
                        items: lowStockItems.slice(0, 15)
                    },
                    collections
                }
            });
        } catch (error) {
            console.error('CEO snapshot error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * PUT /api/admin/auth/change-passcode
     * Change admin passcode
     */
    router.put('/auth/change-passcode', (req, res) => {
        try {
            const { oldPasscode, newPasscode } = req.body;

            // Validate new passcode format
            if (!/^\d{6}$/.test(newPasscode)) {
                return res.status(400).json({ success: false, error: 'New passcode must be exactly 6 digits' });
            }

            const settings = db.prepare('SELECT admin_passcode FROM admin_settings WHERE id = 1').get();

            if (oldPasscode !== settings.admin_passcode) {
                return res.status(401).json({ success: false, error: 'Incorrect current passcode' });
            }

            db.prepare('UPDATE admin_settings SET admin_passcode = ?, updated_at = datetime(\'now\', \'+3 hours\') WHERE id = 1')
                .run(newPasscode);

            res.json({ success: true, message: 'Passcode updated successfully' });
        } catch (error) {
            console.error('Change passcode error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 2. DASHBOARD SUMMARY (Live KPIs)
    // ========================================

    /**
     * GET /api/admin/analytics/dashboard-summary
     * Real-time dashboard metrics
     */
    router.get('/analytics/dashboard-summary', (req, res) => {
        try {
            const { startDate, endDate, terminal } = req.query;
            const todayLocal = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split('T')[0];

            // Default to today if no dates provided
            const periodStart = startDate || todayLocal;
            const periodEnd = endDate || todayLocal;

            // Base filter
            let whereClause = "DATE(timestamp) BETWEEN ? AND ? AND action_type = 'bill_print' AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)";
            const filterParams = [periodStart, periodEnd];

            if (terminal && terminal !== 'ALL') {
                if (String(terminal).toUpperCase() === 'KITCHEN') {
                    whereClause += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                } else {
                    whereClause += " AND terminal_role = ?";
                    filterParams.push(terminal);
                }
            }

            // Summary metrics for the period
            const periodStats = db.prepare(`
                SELECT 
                  COUNT(DISTINCT table_id) as total_orders,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COALESCE(AVG(total_line), 0) as avg_order_value,
                  COUNT(*) as total_items
                FROM daily_sheet
                WHERE ${whereClause}
            `).get(...filterParams);

            // Terminal breakdown for the period
            const terminalStats = db.prepare(`
                SELECT 
                  CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END as terminal_role,
                  COUNT(DISTINCT table_id) as orders,
                  COALESCE(SUM(total_line), 0) as revenue
                FROM daily_sheet
                WHERE ${whereClause}
                GROUP BY CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END
            `).all(...filterParams);

            // Best selling product in the period
            const bestSelling = (() => {
                let q = `
                SELECT item_name, SUM(qty) as units_sold
                FROM daily_sheet
                WHERE DATE(timestamp) BETWEEN ? AND ? 
                  AND action_type IN ('kitchen_print', 'bill_print')
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
                `;
                const p = [periodStart, periodEnd];
                if (terminal && terminal !== 'ALL') {
                    if (String(terminal).toUpperCase() === 'KITCHEN') {
                        q += " AND terminal_role LIKE 'KITCHEN%'";
                    } else {
                        q += ' AND terminal_role = ?';
                        p.push(terminal);
                    }
                }
                q += `
                GROUP BY item_name
                ORDER BY units_sold DESC
                LIMIT 1
                `;
                return db.prepare(q).get(...p);
            })();

            // Top waiter in the period
            const topWaiter = db.prepare(`
                SELECT waiter_name, COALESCE(SUM(total_line), 0) as revenue
                FROM daily_sheet
                WHERE ${whereClause} 
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
                GROUP BY waiter_id, waiter_name
                ORDER BY revenue DESC
                LIMIT 1
            `).get(...filterParams);

            // Low stock items (always current, not historical)
            const lowStockRegular = db.prepare(`
                SELECT name, current_stock FROM regular_items WHERE current_stock < 10 AND is_available = 1
            `).all();

            const lowStockVIP = db.prepare(`
                SELECT name, current_stock FROM vip_items WHERE current_stock < 10 AND is_available = 1
            `).all();

            const lowStockItems = [...lowStockRegular, ...lowStockVIP];

            // Growth calculation (comparing this period with previous period of same length)
            const start = new Date(periodStart);
            const end = new Date(periodEnd);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

            const prevStart = new Date(start.getTime() - diffDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            const prevEnd = new Date(start.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const prevStats = db.prepare(`
                SELECT COALESCE(SUM(total_line), 0) as total_revenue
                FROM daily_sheet
                WHERE DATE(timestamp) BETWEEN ? AND ? 
                  AND action_type = 'bill_print'
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
            `).get(prevStart, prevEnd);

            const revenueGrowth = prevStats.total_revenue > 0
                ? ((periodStats.total_revenue - prevStats.total_revenue) / prevStats.total_revenue) * 100
                : 0;

            res.json({
                success: true,
                data: {
                    today: {
                        totalOrders: periodStats.total_orders,
                        totalRevenue: periodStats.total_revenue,
                        avgOrderValue: Math.round(periodStats.avg_order_value),
                        totalItems: periodStats.total_items
                    },
                    growth: {
                        revenue: Math.round(revenueGrowth * 10) / 10
                    },
                    terminalBreakdown: terminalStats,
                    bestSellingProduct: bestSelling || { item_name: 'N/A', units_sold: 0 },
                    topWaiter: topWaiter || { waiter_name: 'N/A', revenue: 0 },
                    lowStockAlerts: lowStockItems.length,
                    lowStockItems: lowStockItems
                }
            });
        } catch (error) {
            console.error('Dashboard summary error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/live-activity', (req, res) => {
        try {
            const { date, startDate, endDate, terminal, limit = '30' } = req.query;
            const todayLocal = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split('T')[0];

            const max = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 30));

            let query = `
                SELECT
                  id,
                  timestamp,
                  table_id,
                  waiter_id,
                  waiter_name,
                  CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END as terminal_role,
                  action_type,
                  item_name,
                  qty,
                  total_line
                FROM daily_sheet
                WHERE action_type IN ('kitchen_print', 'bill_print')
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
            `;

            const params = [];

            if (startDate && endDate) {
                query += ' AND DATE(timestamp) BETWEEN ? AND ?';
                params.push(startDate, endDate);
            } else {
                const d = date || todayLocal;
                query += ' AND DATE(timestamp) = ?';
                params.push(d);
            }

            if (terminal && terminal !== 'ALL') {
                if (String(terminal).toUpperCase() === 'KITCHEN') {
                    query += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                } else {
                    query += ' AND terminal_role = ?';
                    params.push(terminal);
                }
            }

            query += ' ORDER BY datetime(timestamp) DESC LIMIT ?';
            params.push(max);

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Live activity error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/terminal-sales-trend', (req, res) => {
        try {
            const { startDate, endDate, terminal, groupBy = 'day' } = req.query;

            let dateFormat;
            switch (groupBy) {
                case 'hour':
                    dateFormat = "strftime('%Y-%m-%d %H:00', timestamp)";
                    break;
                case 'day':
                    dateFormat = 'DATE(timestamp)';
                    break;
                case 'week':
                    dateFormat = "strftime('%Y-W%W', timestamp)";
                    break;
                case 'month':
                    dateFormat = "strftime('%Y-%m', timestamp)";
                    break;
                default:
                    dateFormat = 'DATE(timestamp)';
            }

            let query = `
                SELECT
                  ${dateFormat} as period,
                  CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END as terminal_role,
                  COUNT(DISTINCT table_id) as orders,
                  COALESCE(SUM(total_line), 0) as revenue
                FROM daily_sheet
                WHERE action_type = 'bill_print'
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
            `;

            const params = [];

            if (startDate) {
                query += ' AND DATE(timestamp) >= ?';
                params.push(startDate);
            }
            if (endDate) {
                query += ' AND DATE(timestamp) <= ?';
                params.push(endDate);
            }

            if (terminal && terminal !== 'ALL') {
                if (String(terminal).toUpperCase() === 'KITCHEN') {
                    query += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                } else {
                    query += ' AND terminal_role = ?';
                    params.push(terminal);
                }
            }

            query += `
                GROUP BY period, CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END
                ORDER BY period ASC
            `;

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Terminal sales trend error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/product-sales-by-terminal', (req, res) => {
        try {
            const { startDate, endDate, terminal, limit = '60' } = req.query;

            const max = Math.min(200, Math.max(1, parseInt(String(limit), 10) || 60));

            let query = `
                SELECT
                  CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END as terminal_role,
                  item_name as name,
                  SUM(qty) as units_sold,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COUNT(DISTINCT table_id) as orders
                FROM daily_sheet
                WHERE action_type IN ('kitchen_print', 'bill_print')
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
            `;

            const params = [];

            if (startDate) {
                query += ' AND DATE(timestamp) >= ?';
                params.push(startDate);
            }

            if (endDate) {
                query += ' AND DATE(timestamp) <= ?';
                params.push(endDate);
            }

            if (terminal && terminal !== 'ALL') {
                if (String(terminal).toUpperCase() === 'KITCHEN') {
                    query += " AND UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%'";
                } else {
                    query += ' AND terminal_role = ?';
                    params.push(terminal);
                }
            }

            query += `
                GROUP BY CASE
                    WHEN UPPER(TRIM(terminal_role)) LIKE 'KITCHEN%' THEN 'KITCHEN'
                    ELSE terminal_role
                  END, item_name
                ORDER BY total_revenue DESC
                LIMIT ?
            `;
            params.push(max);

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Product sales by terminal error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 3. SALES REPORTS
    // ========================================

    /**
     * GET /api/admin/analytics/sales-by-product
     * Product sales report with filters
     */
    router.get('/analytics/sales-by-product', (req, res) => {
        try {
            const { startDate, endDate, category, terminal } = req.query;

            let query = `
        SELECT 
          item_name as name,
          COUNT(DISTINCT table_id) as orders,
          SUM(qty) as units_sold,
          COALESCE(SUM(total_line), 0) as total_revenue,
          ROUND(AVG(price), 0) as avg_price
        FROM daily_sheet
        WHERE action_type IN ('kitchen_print', 'bill_print')
          AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
      `;

            const params = [];

            if (startDate) {
                query += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            }

            if (endDate) {
                query += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            if (terminal) {
                query += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            query += ` GROUP BY item_name ORDER BY total_revenue DESC`;

            const products = db.prepare(query).all(...params);

            res.json({ success: true, products });
        } catch (error) {
            console.error('Sales by product error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/revenue-report
     * Revenue analysis with grouping
     */
    router.get('/analytics/revenue-report', (req, res) => {
        try {
            const { startDate, endDate, terminal, groupBy = 'day' } = req.query;

            let dateFormat;
            switch (groupBy) {
                case 'hour':
                    dateFormat = "strftime('%Y-%m-%d %H:00', timestamp)";
                    break;
                case 'day':
                    dateFormat = "DATE(timestamp)";
                    break;
                case 'week':
                    dateFormat = "strftime('%Y-W%W', timestamp)";
                    break;
                case 'month':
                    dateFormat = "strftime('%Y-%m', timestamp)";
                    break;
                default:
                    dateFormat = "DATE(timestamp)";
            }

            let query = `
        SELECT 
          ${dateFormat} as period,
          COUNT(DISTINCT table_id) as orders,
          COALESCE(SUM(total_line), 0) as revenue
        FROM daily_sheet
        WHERE action_type = 'bill_print'
          AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
      `;

            const params = [];

            if (terminal && terminal !== 'ALL') {
                query += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            if (startDate) {
                query += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            }

            if (endDate) {
                query += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            query += ` GROUP BY period ORDER BY period ASC`;

            const data = db.prepare(query).all(...params);

            const pad2 = (n) => String(n).padStart(2, '0');
            const toISODate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
            const addDays = (d, days) => new Date(d.getTime() + days * 24 * 60 * 60 * 1000);

            const filled = (() => {
                const s = startDate ? new Date(`${startDate}T00:00:00`) : null;
                const e = endDate ? new Date(`${endDate}T00:00:00`) : null;
                if (!s || !e || Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s > e) return data;

                const map = new Map();
                for (const r of data) map.set(String(r.period), r);

                const out = [];
                if (groupBy === 'hour') {
                    const maxPoints = 24 * 45;
                    let cursor = new Date(s.getTime());
                    const end = new Date(e.getTime() + 23 * 60 * 60 * 1000);
                    let i = 0;
                    while (cursor <= end && i < maxPoints) {
                        const key = `${toISODate(cursor)} ${pad2(cursor.getHours())}:00`;
                        const existing = map.get(key);
                        out.push(existing || { period: key, orders: 0, revenue: 0 });
                        cursor = new Date(cursor.getTime() + 60 * 60 * 1000);
                        i += 1;
                    }
                    return out;
                }

                if (groupBy === 'day') {
                    const maxPoints = 370;
                    let cursor = new Date(s.getTime());
                    let i = 0;
                    while (cursor <= e && i < maxPoints) {
                        const key = toISODate(cursor);
                        const existing = map.get(key);
                        out.push(existing || { period: key, orders: 0, revenue: 0 });
                        cursor = addDays(cursor, 1);
                        i += 1;
                    }
                    return out;
                }

                if (groupBy === 'week') {
                    const maxPoints = 260;
                    let cursor = new Date(s.getTime());
                    let i = 0;
                    while (cursor <= e && i < maxPoints) {
                        const year = cursor.getFullYear();
                        const startOfYear = new Date(year, 0, 1);
                        const dayOfYear = Math.floor((cursor - startOfYear) / (24 * 60 * 60 * 1000));
                        const jan1Wday = startOfYear.getDay();
                        const offset = (jan1Wday + 6) % 7;
                        const week = Math.floor((dayOfYear + offset) / 7);
                        const key = `${year}-W${pad2(week)}`;
                        const existing = map.get(key);
                        out.push(existing || { period: key, orders: 0, revenue: 0 });
                        cursor = addDays(cursor, 7);
                        i += 1;
                    }
                    return out;
                }

                if (groupBy === 'month') {
                    const maxPoints = 240;
                    let cursor = new Date(s.getFullYear(), s.getMonth(), 1);
                    const end = new Date(e.getFullYear(), e.getMonth(), 1);
                    let i = 0;
                    while (cursor <= end && i < maxPoints) {
                        const key = `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}`;
                        const existing = map.get(key);
                        out.push(existing || { period: key, orders: 0, revenue: 0 });
                        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
                        i += 1;
                    }
                    return out;
                }

                return data;
            })();

            res.json({ success: true, data: filled });
        } catch (error) {
            console.error('Revenue report error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/product-search', (req, res) => {
        try {
            const { q = '', limit = '20' } = req.query;
            const query = String(q).trim();
            const max = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 20));

            if (!query) {
                return res.json({ success: true, items: [] });
            }

            const rows = db.prepare(`
                FROM daily_sheet
                WHERE item_name LIKE ?
                  AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
                ORDER BY item_name ASC
                LIMIT ?
            `).all(`%${query}%`, max);

            res.json({ success: true, items: rows.map(r => r.item_name) });
        } catch (error) {
            console.error('Product search error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    router.get('/analytics/product-trend', (req, res) => {
        try {
            const { itemName, startDate, endDate, groupBy = 'day' } = req.query;

            if (!itemName || !String(itemName).trim()) {
                return res.status(400).json({ success: false, error: 'itemName is required' });
            }

            let dateFormat;
            switch (groupBy) {
                case 'hour':
                    dateFormat = "strftime('%Y-%m-%d %H:00', timestamp)";
                    break;
                case 'day':
                    dateFormat = 'DATE(timestamp)';
                    break;
                case 'week':
                    dateFormat = "strftime('%Y-W%W', timestamp)";
                    break;
                case 'month':
                    dateFormat = "strftime('%Y-%m', timestamp)";
                    break;
                default:
                    dateFormat = 'DATE(timestamp)';
                    break;
            }

            let where = "WHERE action_type IN ('kitchen_print', 'bill_print') AND item_name = ? AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)";
            const params = [String(itemName)];

            if (startDate) {
                where += ' AND DATE(timestamp) >= ?';
                params.push(startDate);
            }
            if (endDate) {
                where += ' AND DATE(timestamp) <= ?';
                params.push(endDate);
            }

            const rows = db.prepare(`
                SELECT
                  ${dateFormat} as period,
                  terminal_role,
                  COUNT(DISTINCT table_id) as orders,
                  COALESCE(SUM(qty), 0) as units_sold,
                  COALESCE(SUM(total_line), 0) as revenue
                FROM daily_sheet
                ${where}
                GROUP BY period, terminal_role
                ORDER BY period ASC
            `).all(...params);

            const byPeriod = new Map();
            for (const r of rows) {
                const period = r.period;
                if (!byPeriod.has(period)) {
                    byPeriod.set(period, {
                        period,
                        REGULAR_revenue: 0,
                        VIP_revenue: 0,
                        KITCHEN_revenue: 0,
                        REGULAR_units: 0,
                        VIP_units: 0,
                        KITCHEN_units: 0,
                        REGULAR_orders: 0,
                        VIP_orders: 0,
                        KITCHEN_orders: 0
                    });
                }

                const obj = byPeriod.get(period);
                const role = String(r.terminal_role || '').toUpperCase();
                if (role === 'REGULAR' || role === 'VIP' || role === 'KITCHEN') {
                    obj[`${role}_revenue`] = Number(r.revenue || 0);
                    obj[`${role}_units`] = Number(r.units_sold || 0);
                    obj[`${role}_orders`] = Number(r.orders || 0);
                }
            }

            const data = Array.from(byPeriod.values()).map((p) => ({
                ...p,
                total_revenue: (p.REGULAR_revenue || 0) + (p.VIP_revenue || 0) + (p.KITCHEN_revenue || 0),
                total_units: (p.REGULAR_units || 0) + (p.VIP_units || 0) + (p.KITCHEN_units || 0),
                total_orders: (p.REGULAR_orders || 0) + (p.VIP_orders || 0) + (p.KITCHEN_orders || 0)
            }));

            res.json({ success: true, data });
        } catch (error) {
            console.error('Product trend error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/profit-per-drink
     * Profit analysis for drinks
     */
    router.get('/analytics/profit-per-drink', (req, res) => {
        try {
            const { startDate, endDate, terminal } = req.query;

            // Get sales data from daily_sheet
            let salesQuery = `
        SELECT 
          item_name,
          terminal_role,
          SUM(qty) as units_sold,
          AVG(price) as avg_sell_price,
          COALESCE(SUM(total_line), 0) as total_revenue
        FROM daily_sheet
        WHERE action_type IN ('kitchen_print', 'bill_print')
          AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
      `;

            const params = [];

            if (startDate) {
                salesQuery += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            }

            if (endDate) {
                salesQuery += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            if (terminal) {
                salesQuery += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            salesQuery += ` GROUP BY item_name, terminal_role`;

            const salesData = db.prepare(salesQuery).all(...params);

            // Enrich with purchase price and calculate profit
            const profitData = salesData.map(item => {
                let purchasePrice = 0;

                // Try to get purchase price from corresponding table
                try {
                    if (item.terminal_role === 'REGULAR') {
                        const itemData = db.prepare('SELECT purchase_price FROM regular_items WHERE name = ?').get(item.item_name);
                        if (itemData) purchasePrice = itemData.purchase_price;
                    } else if (item.terminal_role === 'VIP') {
                        const itemData = db.prepare('SELECT purchase_price FROM vip_items WHERE name = ?').get(item.item_name);
                        if (itemData) purchasePrice = itemData.purchase_price;
                    } else {
                        const itemData = db.prepare('SELECT purchase_price_regular FROM items WHERE name = ?').get(item.item_name);
                        if (itemData) purchasePrice = itemData.purchase_price_regular || 0;
                    }
                } catch (err) {
                    console.warn(`Could not find purchase price for ${item.item_name}`);
                }

                const totalCost = purchasePrice * item.units_sold;
                const profit = item.total_revenue - totalCost;
                const profitMargin = item.total_revenue > 0 ? (profit / item.total_revenue) * 100 : 0;

                return {
                    name: item.item_name,
                    terminal: item.terminal_role,
                    units_sold: item.units_sold,
                    purchase_price: purchasePrice,
                    avg_sell_price: Math.round(item.avg_sell_price),
                    total_cost: totalCost,
                    total_revenue: item.total_revenue,
                    profit: profit,
                    profit_margin: Math.round(profitMargin * 10) / 10
                };
            });

            res.json({ success: true, data: profitData });
        } catch (error) {
            console.error('Profit per drink error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 4. WAITER PERFORMANCE
    // ========================================

    /**
     * GET /api/admin/analytics/waiter-performance
     * Individual waiter performance metrics
     */
    router.get('/analytics/waiter-performance', (req, res) => {
        try {
            const { waiterId, startDate, endDate, terminal } = req.query;

            let query = `
        SELECT 
          waiter_id,
          waiter_name,
          COUNT(DISTINCT table_id) as total_orders,
          COALESCE(SUM(total_line), 0) as total_revenue,
          SUM(qty) as total_items,
          ROUND(AVG(total_line), 0) as avg_order_value
        FROM daily_sheet
        WHERE action_type = 'bill_print'
          AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
      `;

            const params = [];

            if (terminal && terminal !== 'ALL') {
                query += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            if (waiterId && waiterId !== 'ALL') {
                query += ` AND waiter_id = ?`;
                params.push(waiterId);
            }

            if (startDate && endDate) {
                query += ` AND DATE(timestamp) BETWEEN ? AND ?`;
                params.push(startDate, endDate);
            } else if (startDate) {
                query += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            } else if (endDate) {
                query += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            query += ` GROUP BY waiter_id, waiter_name ORDER BY total_revenue DESC`;

            const stats = db.prepare(query).all(...params);

            res.json({ success: true, data: stats });
        } catch (error) {
            console.error('Waiter performance error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/terminal-performance
     * Terminal (counter) performance comparison
     */
    router.get('/analytics/terminal-performance', (req, res) => {
        try {
            const { startDate, endDate } = req.query;

            let query = `
        SELECT 
          terminal_role,
          COUNT(DISTINCT table_id) as total_orders,
          COALESCE(SUM(total_line), 0) as total_revenue,
          SUM(qty) as total_items
        FROM daily_sheet
        WHERE action_type = 'bill_print'
          AND waiter_id NOT IN (SELECT id FROM waiters WHERE is_ghost = 1)
      `;

            const params = [];

            if (startDate && endDate) {
                query += ` AND DATE(timestamp) BETWEEN ? AND ?`;
                params.push(startDate, endDate);
            } else if (startDate) {
                query += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            } else if (endDate) {
                query += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            query += ` GROUP BY terminal_role`;

            const data = db.prepare(query).all(...params);

            // Calculate percentages
            const totalRevenue = data.reduce((sum, t) => sum + t.total_revenue, 0);
            const totalOrders = data.reduce((sum, t) => sum + t.total_orders, 0);

            const dataWithPercentages = data.map(terminal => ({
                ...terminal,
                revenue_percentage: totalRevenue > 0 ? Math.round((terminal.total_revenue / totalRevenue) * 100 * 10) / 10 : 0,
                order_percentage: totalOrders > 0 ? Math.round((terminal.total_orders / totalOrders) * 100 * 10) / 10 : 0
            }));

            res.json({ success: true, data: dataWithPercentages, totals: { totalRevenue, totalOrders } });
        } catch (error) {
            console.error('Terminal performance error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========================================
    // 5. INVENTORY WITH PROFIT
    // ========================================

    /**
     * GET /api/admin/inventory/drinks-profit
     * Drinks inventory with profit tracking
     */
    router.get('/inventory/drinks-profit', (req, res) => {
        try {
            const { startDate, endDate, terminal = 'ALL' } = req.query;

            const today = new Date().toISOString().split('T')[0];
            const periodStart = startDate || today;
            const periodEnd = endDate || today;

            // Fetch items based on terminal, or all if ALL selected
            let items = [];
            if (terminal === 'REGULAR') {
                items = db.prepare(`SELECT *, 'REGULAR' as pool FROM regular_items WHERE is_available = 1`).all();
            } else if (terminal === 'VIP') {
                items = db.prepare(`SELECT *, 'VIP' as pool FROM vip_items WHERE is_available = 1`).all();
            } else {
                // ALL selected - Get from both and merge with general items (to capture food)
                const regular = db.prepare(`SELECT *, 'REGULAR' as pool FROM regular_items WHERE is_available = 1`).all();
                const vip = db.prepare(`SELECT *, 'VIP' as pool FROM vip_items WHERE is_available = 1`).all();
                const general = db.prepare(`SELECT *, 'NONE' as pool FROM items WHERE is_available = 1`).all();

                // Create a Map to avoid duplicates (keyed by name)
                const itemMap = new Map();

                [...regular, ...vip, ...general].forEach(item => {
                    const existing = itemMap.get(item.name);
                    // Prioritize specific pool items over general ones
                    if (!existing || (existing.pool === 'NONE' && item.pool !== 'NONE')) {
                        itemMap.set(item.name, item);
                    }
                });

                items = Array.from(itemMap.values());
            }

            const inventoryWithProfit = items.map(item => {
                // Get sales in period for this specific item name
                // If terminal filter is ALL, we sum across all terminal roles
                let salesQuery = `
                    SELECT COALESCE(SUM(qty), 0) as sold_units,
                           COALESCE(SUM(total_line), 0) as revenue
                    FROM daily_sheet
                    WHERE item_name = ? AND DATE(timestamp) BETWEEN ? AND ? 
                    AND action_type IN ('kitchen_print', 'bill_print')
                `;

                const queryParams = [item.name, periodStart, periodEnd];

                if (terminal !== 'ALL') {
                    salesQuery += ` AND terminal_role = ?`;
                    queryParams.push(terminal);
                }

                const sales = db.prepare(salesQuery).get(...queryParams);

                const soldUnits = sales.sold_units || 0;
                const currentStock = item.current_stock || 0;
                const initialStock = currentStock + soldUnits;

                const purchasePrice = item.purchase_price || item.buy_price || 0;
                const sellPrice = item.sell_price || item.sell_price_regular || 0;

                const totalCost = purchasePrice * soldUnits;
                const totalRevenue = sales.revenue || (sellPrice * soldUnits);
                const profit = totalRevenue - totalCost;
                const profitPercentage = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

                return {
                    name: item.name,
                    category: item.category,
                    pool: item.pool,
                    initial_stock: initialStock,
                    remaining_stock: currentStock,
                    sold_stock: soldUnits,
                    purchase_price: purchasePrice,
                    sell_price: sellPrice,
                    total_cost: totalCost,
                    total_revenue: totalRevenue,
                    profit: profit,
                    profit_percentage: Math.round((profitPercentage || 0) * 10) / 10,
                    trend: soldUnits > 5 ? 'up' : soldUnits > 0 ? 'stable' : 'down'
                };
            });

            res.json({ success: true, data: inventoryWithProfit });
        } catch (error) {
            console.error('Inventory profit error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/daily-sheet-raw
     * Raw daily sheet data for auditing
     */
    router.get('/analytics/daily-sheet-raw', (req, res) => {
        try {
            const { startDate, endDate, terminal, waiterId } = req.query;

            let query = `
                SELECT 
                  d.id, 
                  d.timestamp, 
                  d.item_name, 
                  d.qty, 
                  d.price, 
                  d.total_line, 
                  d.waiter_name, 
                  d.terminal_role, 
                  d.action_type, 
                  d.table_id,
                  i.category
                FROM daily_sheet d
                LEFT JOIN items i ON d.item_id = i.id
                WHERE 1=1
            `;

            const params = [];

            if (startDate) {
                query += ` AND DATE(d.timestamp) >= ?`;
                params.push(startDate);
            }

            if (endDate) {
                query += ` AND DATE(d.timestamp) <= ?`;
                params.push(endDate);
            }

            if (terminal && terminal !== 'ALL') {
                query += ` AND d.terminal_role = ?`;
                params.push(terminal);
            }

            if (waiterId && waiterId !== 'ALL') {
                query += ` AND d.waiter_id = ?`;
                params.push(waiterId);
            }

            query += ` ORDER BY d.timestamp DESC LIMIT 500`;

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Daily sheet raw error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/daily-sheet-calendar
     * Get daily revenue summaries for a given month/range
     */
    router.get('/analytics/daily-sheet-calendar', (req, res) => {
        try {
            const { startDate, endDate, terminal } = req.query;

            let query = `
                SELECT 
                  DATE(timestamp) as date,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COUNT(DISTINCT table_id) as orders
                FROM daily_sheet
                WHERE action_type = 'bill_print'
            `;

            const params = [];

            if (startDate) {
                query += ` AND DATE(timestamp) >= ?`;
                params.push(startDate);
            }

            if (endDate) {
                query += ` AND DATE(timestamp) <= ?`;
                params.push(endDate);
            }

            if (terminal && terminal !== 'ALL') {
                query += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            query += ` GROUP BY DATE(timestamp) ORDER BY date DESC`;

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Daily sheet calendar error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    /**
     * GET /api/admin/analytics/daily-sheet-waiters
     * Get list of waiters who had transactions on a specific day
     */
    router.get('/analytics/daily-sheet-waiters', (req, res) => {
        try {
            const { date, terminal } = req.query;

            if (!date) {
                return res.status(400).json({ success: false, error: 'Date is required' });
            }

            let query = `
                SELECT 
                  waiter_id,
                  waiter_name,
                  COALESCE(SUM(total_line), 0) as total_revenue,
                  COUNT(DISTINCT table_id) as orders_count
                FROM daily_sheet
                WHERE DATE(timestamp) = ? AND action_type = 'bill_print'
            `;

            const params = [date];

            if (terminal && terminal !== 'ALL') {
                query += ` AND terminal_role = ?`;
                params.push(terminal);
            }

            query += ` GROUP BY waiter_id, waiter_name ORDER BY total_revenue DESC`;

            const data = db.prepare(query).all(...params);
            res.json({ success: true, data });
        } catch (error) {
            console.error('Daily sheet waiters error:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
};
