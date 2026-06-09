const dbManager = require('./backend/database/db');
const db = dbManager.getDatabase();

try {
    // Add is_ghost column
    db.prepare('ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0').run();
    console.log('✅ Added is_ghost column to waiters table');

    // Set System Admin as a ghost user for testing (optional, but requested hidden from all panels)
    // Actually, user wants a ghost user created. Let's create a new one.
    db.prepare(`
        INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
        VALUES (?, ?, ?, 1, 1)
    `).run('Ghost Master', '999999', 'ADMIN');
    console.log('✅ Created Ghost User: Ghost Master (PIN: 999999)');

} catch (error) {
    if (error.message.includes('duplicate column name')) {
        console.log('ℹ️ is_ghost column already exists');
    } else {
        console.error('❌ Migration failed:', error.message);
    }
} finally {
    dbManager.close();
}
