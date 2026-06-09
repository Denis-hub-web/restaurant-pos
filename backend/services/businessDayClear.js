// Business Day Auto-Clear Service
// Clears tables at business day boundary (05:59:00 AM)
// Daily sheet history is preserved for cashier access

const schedule = require('node-schedule');
const dbManager = require('../database/db');
const { getEATTimestamp } = require('../utils/timezone');

// Schedule job to run at 05:59:00 AM every day
const job = schedule.scheduleJob('0 59 5 * * *', function () {
    console.log('\n=== BUSINESS DAY AUTO-CLEAR ===');
    console.log('Time:', new Date().toLocaleString());

    const db = dbManager.getDatabase();

    try {
        // 1. Get count of tables to be cleared
        const tablesToClear = db.prepare(`
            SELECT COUNT(*) as count FROM tables 
            WHERE status != 'available'
        `).get();

        console.log(`Tables to clear: ${tablesToClear.count}`);

        // 2. Clear all table statuses for new business day
        db.prepare(`
            UPDATE tables 
            SET status = 'available', 
                opened_at = NULL, 
                closed_at = NULL
        `).run();

        console.log('✅ All tables cleared for new business day');

        // 3. Log the action
        const admin = db.prepare('SELECT id FROM waiters WHERE role = ? LIMIT 1').get('ADMIN');
        if (admin) {
            db.prepare(`
                INSERT INTO audit_log (user_id, action, details, timestamp)
                VALUES (?, ?, ?, ?)
            `).run(admin.id, 'BUSINESS_DAY_CLEAR', `Cleared ${tablesToClear.count} tables at business day boundary`, getEATTimestamp());
        }

        console.log('=== BUSINESS DAY AUTO-CLEAR COMPLETE ===\n');

    } catch (error) {
        console.error('Business day clear error:', error);
    }
});

console.log('📅 Business Day Auto-Clear Service Started');
console.log('Schedule: Daily at 05:59:00 AM');
console.log('Next run:', job.nextInvocation().toString());

module.exports = job;
