const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'backend', 'data', 'pos.db');
console.log('Connecting to:', dbPath);

try {
  const db = new Database(dbPath);
  const waiters = db.prepare('SELECT id, name, passcode, role, is_active FROM waiters').all();
  console.table(waiters);
} catch (err) {
  console.error('Error:', err.message);
}
