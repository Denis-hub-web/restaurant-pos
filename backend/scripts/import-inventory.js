// Import data from JANUARY SHEET to database
// Triple Nine Vibe Lounge - Regular & VIP Inventory Setup

const Database = require('better-sqlite3');
const XLSX = require('xlsx');
const path = require('path');

const dbPath = path.join(__dirname, '../data/pos.db');
const excelPath = path.join(__dirname, '../../JANUARY SHEET copy.xlsx');

console.log('📊 Starting inventory import...');
console.log('Database:', dbPath);
console.log('Excel file:', excelPath);

// Open database
const db = new Database(dbPath);

// Read Excel file
const workbook = XLSX.readFile(excelPath);
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

console.log('\n📋 Excel data loaded. Total rows:', rawData.length);

// Parse Regular items (starting from row 7 based on the structure we saw)
const regularItems = [];
for (let i = 6; i < rawData.length; i++) {
    const row = rawData[i];

    // Stop if we hit empty rows
    if (!row[1] || row[1].trim() === '') break;

    const itemName = row[1].trim(); // Column B
    const purchasePrice = parseInt(String(row[3] || '0').replace(/[^0-9]/g, '')) || 0; // Column D
    const openingStock = parseInt(row[4]) || 0; // Column E
    const sellingPrice = parseInt(row[9]) || 0; // Column J

    if (itemName && sellingPrice > 0) {
        regularItems.push({
            name: itemName,
            category: 'BEER', // Categorize based on name later
            purchase_price: purchasePrice,
            sell_price: sellingPrice,
            current_stock: openingStock
        });
    }
}

console.log(`\n✅ Parsed ${regularItems.length} Regular items`);

// Insert into regular_items table
const insertRegular = db.prepare(`
  INSERT OR REPLACE INTO regular_items 
  (name, category, purchase_price, sell_price, current_stock, is_available)
  VALUES (?, ?, ?, ?, ?, 1)
`);

const insertRegularTransaction = db.transaction((items) => {
    for (const item of items) {
        insertRegular.run(
            item.name,
            item.category,
            item.purchase_price,
            item.sell_price,
            item.current_stock
        );
    }
});

insertRegularTransaction(regularItems);
console.log('✅ Regular items inserted into database');

// Create VIP items with premium pricing (+500 Tsh markup)
const vipItems = regularItems.map(item => ({
    ...item,
    sell_price: item.sell_price + 500 // VIP premium
}));

console.log(`\n✅ Generated ${vipItems.length} VIP items (Regular + 500 Tsh)`);

// Insert into vip_items table
const insertVIP = db.prepare(`
  INSERT OR REPLACE INTO vip_items 
  (name, category, purchase_price, sell_price, current_stock, is_available)
  VALUES (?, ?, ?, ?, ?, 1)
`);

const insertVIPTransaction = db.transaction((items) => {
    for (const item of items) {
        insertVIP.run(
            item.name,
            item.category,
            item.purchase_price,
            item.sell_price,
            item.current_stock
        );
    }
});

insertVIPTransaction(vipItems);
console.log('✅ VIP items inserted into database');

// Summary
const regularCount = db.prepare('SELECT COUNT(*) as count FROM regular_items').get();
const vipCount = db.prepare('SELECT COUNT(*) as count FROM vip_items').get();

console.log('\n📊 Import Summary:');
console.log(`   Regular Items: ${regularCount.count}`);
console.log(`   VIP Items: ${vipCount.count}`);
console.log('\n✅ Import completed successfully!');

db.close();
