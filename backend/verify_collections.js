const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.join(__dirname, 'data/pos.db');
const db = new Database(dbPath);

console.log('='.repeat(60));
console.log('VERIFYING COLLECTION DATA PERSISTENCE');
console.log('='.repeat(60));

// Check collected bills
const collectedBills = db.prepare(`
    SELECT 
        id,
        waiter_name,
        table_id,
        total_line,
        collected,
        collected_by,
        collected_at,
        timestamp
    FROM daily_sheet
    WHERE action_type = 'bill_print' AND collected = 1
    ORDER BY collected_at DESC
    LIMIT 10
`).all();

console.log('\n📊 Recently Collected Bills (Last 10):');
console.log('-'.repeat(60));
if (collectedBills.length === 0) {
    console.log('No bills marked as collected yet.');
} else {
    collectedBills.forEach((bill, idx) => {
        console.log(`\n${idx + 1}. Bill ID: ${bill.id}`);
        console.log(`   Waiter: ${bill.waiter_name}`);
        console.log(`   Table: ${bill.table_id}`);
        console.log(`   Amount: Tsh ${bill.total_line.toLocaleString()}`);
        console.log(`   Collected by: ${bill.collected_by}`);
        console.log(`   Collected at: ${bill.collected_at}`);
        console.log(`   Original timestamp: ${bill.timestamp}`);
    });
}

// Check total collected vs pending
const summary = db.prepare(`
    SELECT 
        COUNT(*) as total_bills,
        SUM(CASE WHEN collected = 1 THEN 1 ELSE 0 END) as collected_bills,
        SUM(CASE WHEN collected = 0 THEN 1 ELSE 0 END) as pending_bills,
        SUM(total_line) as total_revenue,
        SUM(CASE WHEN collected = 1 THEN total_line ELSE 0 END) as collected_revenue,
        SUM(CASE WHEN collected = 0 THEN total_line ELSE 0 END) as pending_revenue
    FROM daily_sheet
    WHERE action_type = 'bill_print'
`).get();

console.log('\n\n📈 Overall Summary:');
console.log('-'.repeat(60));
console.log(`Total Bills: ${summary.total_bills}`);
console.log(`Collected: ${summary.collected_bills} bills (Tsh ${summary.collected_revenue.toLocaleString()})`);
console.log(`Pending: ${summary.pending_bills} bills (Tsh ${summary.pending_revenue.toLocaleString()})`);
console.log(`Total Revenue: Tsh ${summary.total_revenue.toLocaleString()}`);

// Check by waiter
const byWaiter = db.prepare(`
    SELECT 
        waiter_name,
        COUNT(*) as total_bills,
        SUM(CASE WHEN collected = 1 THEN 1 ELSE 0 END) as collected_bills,
        SUM(total_line) as total_revenue,
        SUM(CASE WHEN collected = 1 THEN total_line ELSE 0 END) as collected_revenue
    FROM daily_sheet
    WHERE action_type = 'bill_print'
    GROUP BY waiter_name
    ORDER BY total_revenue DESC
`).all();

console.log('\n\n👥 By Waiter:');
console.log('-'.repeat(60));
byWaiter.forEach(waiter => {
    console.log(`\n${waiter.waiter_name}:`);
    console.log(`  Bills: ${waiter.collected_bills}/${waiter.total_bills} collected`);
    console.log(`  Revenue: Tsh ${waiter.collected_revenue.toLocaleString()} / Tsh ${waiter.total_revenue.toLocaleString()}`);
});

console.log('\n' + '='.repeat(60));
console.log('✅ All data shown above is PERMANENTLY saved in the database!');
console.log('='.repeat(60));

db.close();
