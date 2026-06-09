const path = require('path');
const fs = require('fs');

const dbManager = require('../database/db');

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeTimestamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`;
}

async function main() {
  const backupDir = path.join(__dirname, '../data/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  dbManager.initialize();

  const ts = makeTimestamp();
  const backupPath = path.join(backupDir, `pos_backup_${ts}.db`);

  await dbManager.backup(backupPath);

  console.log(`✅ Backup completed: ${backupPath}`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('❌ Backup failed:', err && err.message ? err.message : err);
    process.exit(1);
  }
);
