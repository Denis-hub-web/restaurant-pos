const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

async function recoverDatabase(dbPath) {
    console.log(`\n--- Starting recovery for: ${dbPath} ---`);

    if (!fs.existsSync(dbPath)) {
        console.error(`Error: File not found at ${dbPath}`);
        return;
    }

    const backupPath = `${dbPath}.bak.${Date.now()}`;
    const newDbPath = `${dbPath}.recovered`;

    try {
        // 1. Create a physical backup of the file first
        console.log(`Creating physical backup at: ${backupPath}`);
        fs.copyFileSync(dbPath, backupPath);

        const sourceDb = new Database(dbPath, { readonly: true });

        // 2. Get schema
        console.log('Fetching schema...');
        const schemaItems = sourceDb.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();

        if (fs.existsSync(newDbPath)) fs.unlinkSync(newDbPath);
        const targetDb = new Database(newDbPath);

        // 3. Recreate schema
        console.log('Recreating schema in new database...');
        targetDb.exec('PRAGMA foreign_keys = OFF;');
        for (const item of schemaItems) {
            try {
                if (item.sql) targetDb.exec(item.sql);
            } catch (err) {
                console.warn(`Warning: Could not recreate schema item: ${err.message}`);
            }
        }

        // 4. Copy data table by table
        const tables = sourceDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();

        for (const { name: tableName } of tables) {
            console.log(`Copying data from table: ${tableName}...`);
            try {
                const rows = sourceDb.prepare(`SELECT * FROM "${tableName}"`).all();

                if (rows.length === 0) continue;

                const columns = Object.keys(rows[0]);
                const placeholders = columns.map(() => '?').join(',');
                const insert = targetDb.prepare(`INSERT INTO "${tableName}" (${columns.map(c => `"${c}"`).join(',')}) VALUES (${placeholders})`);

                const insertMany = targetDb.transaction((data) => {
                    let count = 0;
                    for (const row of data) {
                        try {
                            insert.run(Object.values(row));
                            count++;
                        } catch (err) {
                            console.warn(`Warning: Skipping corrupted row in ${tableName}: ${err.message}`);
                        }
                    }
                    return count;
                });

                const recoveredCount = insertMany(rows);
                console.log(`   Successfully recovered ${recoveredCount}/${rows.length} rows.`);
            } catch (err) {
                console.error(`Failed to read table ${tableName}: ${err.message}`);
            }
        }

        targetDb.exec('PRAGMA foreign_keys = ON;');
        sourceDb.close();
        targetDb.close();

        // 5. Swap files
        console.log('Swapping corrupted database with recovered version...');
        // Remove WAL files if they exist to prevent them from conflicting with the new DB
        if (fs.existsSync(`${dbPath}-wal`)) {
            try { fs.unlinkSync(`${dbPath}-wal`); } catch (e) { }
        }
        if (fs.existsSync(`${dbPath}-shm`)) {
            try { fs.unlinkSync(`${dbPath}-shm`); } catch (e) { }
        }

        const corruptedPath = `${dbPath}.corrupted.${Date.now()}`;
        fs.renameSync(dbPath, corruptedPath);
        fs.renameSync(newDbPath, dbPath);

        console.log(`✅ Recovery complete! New database size: ${fs.statSync(dbPath).size} bytes`);

    } catch (error) {
        console.error('❌ Recovery failed:', error);
    }
}

// Target both potential locations
const paths = [
    path.join('C:\\7eleven\\restaurant-pos (4)\\backend\\data\\pos.db'),
    path.join('\\\\server\\7eleven\\restaurant-pos (4)\\backend\\data\\pos.db')
];

(async () => {
    for (const p of paths) {
        await recoverDatabase(p);
    }
})();
