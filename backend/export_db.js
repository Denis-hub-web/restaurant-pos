const db = require('better-sqlite3')('database/pos.db', { readonly: true });
const fs = require('fs');
const tables = db.prepare('SELECT name FROM sqlite_master WHERE type="table"').all();
const dump = tables.map(t => {
  const rows = db.prepare(`SELECT * FROM ${t.name}`).all();
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const insert = rows.map(r => '(' + cols.map(c => db.prepare(`SELECT quote(?)`).get(r[c])).join(',') + ')').join(',\n');
  return `-- Table: ${t.name}\nINSERT INTO ${t.name} (${cols.join(',')}) VALUES\n${insert};`;
}).join('\n\n');
fs.writeFileSync('database/export_all.sql', dump, 'utf8');
console.log('Exported to database/export_all.sql');
