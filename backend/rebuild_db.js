const fs = require('fs');
const path = require('path');

// Step 1: Export from corrupted DB
console.log('Exporting from corrupted DB...');
const dbCorrupt = require('better-sqlite3')('database/pos.db', { readonly: true });
const tables = dbCorrupt.prepare('SELECT name FROM sqlite_master WHERE type="table"').all();
const dump = tables.map(t => {
  const rows = dbCorrupt.prepare(`SELECT * FROM ${t.name}`).all();
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const insert = rows.map(r => '(' + cols.map(c => dbCorrupt.prepare(`SELECT quote(?)`).get(r[c])).join(',') + ')').join(',\n');
  return `-- Table: ${t.name}\nINSERT INTO ${t.name} (${cols.join(',')}) VALUES\n${insert};`;
}).join('\n\n');
fs.writeFileSync('database/export_all.sql', dump, 'utf8');
console.log('Exported to database/export_all.sql');

// Step 2: Create fresh DB with schema
console.log('Creating fresh DB with schema...');
const dbNew = require('better-sqlite3')('database/pos_new.db');
const schema = fs.readFileSync('database/schema.sql', 'utf8');
dbNew.exec(schema);
console.log('Fresh DB created with schema');

// Step 3: Import data
console.log('Importing data...');
dbNew.exec(fs.readFileSync('database/export_all.sql', 'utf8'));
console.log('Data imported into pos_new.db');

// Step 4: Replace
fs.renameSync('database/pos.db', `database/pos_corrupted_${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
fs.renameSync('database/pos_new.db', 'database/pos.db');
console.log('Replaced pos.db with recovered DB');
