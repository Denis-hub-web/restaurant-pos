const Database = require('better-sqlite3');
const dbPath = '\\\\server\\7eleven\\restaurant-pos (4)\\backend\\database\\restaurant.db';
const db = new Database(dbPath);

try {
  const admins = db.prepare("SELECT name, passcode, role FROM waiters WHERE role = 'ADMIN'").all();
  console.log('Admin Users:');
  admins.forEach(admin => {
    console.log(`- Name: ${admin.name}, Passcode: ${admin.passcode}`);
  });
} catch (err) {
  console.error('Error querying database:', err.message);
} finally {
  db.close();
}
