const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
console.log('Force migrating database at:', dbPath);

const db = new Database(dbPath, { timeout: 10000 });

try {
    // 1. Add column if missing
    const columns = db.prepare("PRAGMA table_info(waiters)").all();
    const hasGhost = columns.some(c => c.name === 'is_ghost');
    if (!hasGhost) {
        db.prepare("ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0").run();
        console.log('✅ Added is_ghost column');
    } else {
        console.log('ℹ️ is_ghost column already exists');
    }

    // 2. Ensure Ghost Master exists
    const ghost = db.prepare("SELECT id FROM waiters WHERE name = 'Ghost Master'").get();
    if (!ghost) {
        db.prepare(`
            INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
            VALUES (?, ?, ?, 1, 1)
        `).run('Ghost Master', '999999', 'ADMIN');
        console.log('✅ Created Ghost Master');
    } else {
        // Double check passcode and is_ghost
        db.prepare("UPDATE waiters SET passcode = '999999', is_ghost = 1, is_active = 1 WHERE name = 'Ghost Master'").run();
        console.log('✅ Updated Ghost Master details');
    }

    console.log('Migration complete.');
} catch (err) {
    console.error('❌ Migration failed:', err.message);
} finally {
    db.close();
}
