const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'backend', 'database', 'pos.db');
const db = new Database(dbPath);

try {
    const ghost = db.prepare('SELECT * FROM waiters WHERE name = ?').get('Ghost Master');
    if (ghost) {
        console.log('Ghost Master found:');
        console.log(JSON.stringify(ghost, null, 2));
    } else {
        console.log('Ghost Master NOT found in database.');
        const allWaiters = db.prepare('SELECT id, name, passcode, is_ghost FROM waiters').all();
        console.log('All waiters:', JSON.stringify(allWaiters, null, 2));
    }
} catch (err) {
    console.error('Error checking database:', err.message);
} finally {
    db.close();
}
