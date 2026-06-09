const dbManager = require('./backend/database/db');
const db = dbManager.getDatabase();
const waiters = db.prepare('SELECT * FROM waiters').all();
console.log(JSON.stringify(waiters, null, 2));
dbManager.close();
