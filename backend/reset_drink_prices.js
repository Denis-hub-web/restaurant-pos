const DB = require('./database/db.js');
const dbManager = require('./database/db.js');
dbManager.initialize();
const db = dbManager.getDb();

// Identify drinks by category (common drink categories)
const drinkCategories = ['BEVERAGES', 'SOFT DRINKS', 'JUICES', 'WATER', 'ENERGY DRINKS', 'BEER', 'SPIRITS', 'WINE', 'COCKTAILS', 'DRINKS'];
const placeholders = drinkCategories.map(() => '?').join(',');

const update = db.prepare(`
  UPDATE store_items
  SET purchase_price = 0
  WHERE category IN (${placeholders})
`).run(...drinkCategories);

console.log('Updated', update.changes, 'drink items to purchase_price = 0');
