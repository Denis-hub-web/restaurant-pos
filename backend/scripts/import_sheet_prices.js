const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function normName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

function asNumberOrNull(value) {
  if (value === undefined || value === null) return null;
  const s = String(value).replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isBarItem(name) {
  const n = normName(name);
  return (
    n.includes('SHORT') ||
    n.includes('SHISHA') ||
    n.includes('JUICE') ||
    n.includes('TEA') ||
    n.includes('FRUIT')
  );
}

function barCategory(name) {
  const n = normName(name);
  if (n.includes('SHORT') || n.includes('TEQUILA') || n.includes('KONYAGI')) return 'SPIRITS';
  if (n.includes('SHISHA')) return 'SHISHA';
  if (n.includes('TEA')) return 'SOFT_DRINK';
  if (n.includes('JUICE') || n.includes('FRUIT')) return 'SOFT_DRINK';
  return 'MISC';
}

function parseArgs(argv) {
  const args = { apply: false, input: null, only: null, skipBar: false, skipKitchen: false, updateOnly: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--apply') args.apply = true;
    if (a === '--input') args.input = argv[i + 1];
    if (a === '--only') args.only = String(argv[i + 1] || '').trim().toLowerCase();
    if (a === '--skip-bar') args.skipBar = true;
    if (a === '--skip-kitchen') args.skipKitchen = true;
    if (a === '--update-only') args.updateOnly = true;
  }
  return args;
}

function loadRows(inputPath) {
  const raw = fs.readFileSync(inputPath, 'utf8');
  const parsed = JSON.parse(raw);
  const rows = Array.isArray(parsed) ? parsed : parsed?.rows;
  if (!Array.isArray(rows)) throw new Error('Input JSON must be an array or { rows: [...] }');

  const byName = new Map();
  for (const r of rows) {
    const name = normName(r?.name);
    if (!name) continue;
    const prep = asNumberOrNull(r?.prep ?? r?.purchase_price ?? r?.purchase ?? r?.buy_price ?? r?.buy);
    const regular = asNumberOrNull(r?.regular ?? r?.reg ?? r?.sell_regular ?? r?.sell_price_regular);
    const vip = asNumberOrNull(r?.vip ?? r?.sell_vip ?? r?.sell_price_vip);
    const type = String(r?.type || '').trim().toLowerCase();
    byName.set(name, { name, prep, regular, vip, type });
  }

  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = args.input
    ? path.resolve(process.cwd(), args.input)
    : path.resolve(process.cwd(), 'scripts', 'sheet_prices.json');

  const rows = loadRows(inputPath);
  const db = new Database('./data/pos.db');

  const itemsSelect = db.prepare("select id, sell_price_regular, sell_price_vip, buy_price from items where upper(trim(name))=? limit 1");
  const itemsInsert = db.prepare("insert into items (name, category, buy_price, sell_price_regular, sell_price_vip, stock_type, requires_kitchen, is_available) values (?, 'FOOD', ?, ?, ?, 'NONE', 1, 1)");
  const itemsUpdate = db.prepare("update items set buy_price=?, sell_price_vip=?, requires_kitchen=1 where id=?");

  const regSelect = db.prepare("select id, sell_price, purchase_price from regular_items where upper(trim(name))=? limit 1");
  const regInsert = db.prepare("insert into regular_items (name, category, purchase_price, sell_price, current_stock, is_available) values (?, ?, ?, ?, 0, 1)");
  const regUpdate = db.prepare("update regular_items set purchase_price=?, sell_price=? where id=?");

  const vipSelect = db.prepare("select id, sell_price, purchase_price from vip_items where upper(trim(name))=? limit 1");
  const vipInsert = db.prepare("insert into vip_items (name, category, purchase_price, sell_price, current_stock, is_available) values (?, ?, ?, ?, 0, 1)");
  const vipUpdate = db.prepare("update vip_items set purchase_price=?, sell_price=? where id=?");

  const report = {
    inputPath,
    apply: args.apply,
    updateOnly: args.updateOnly,
    totals: { rows: rows.length, kitchen: 0, bar: 0 },
    kitchen: { added: [], updated: [], needsRegularPrice: [] },
    bar: {
      vipAdded: [],
      vipUpdated: [],
      regularAdded: [],
      regularUpdated: [],
      missing: [],
      needsRegularPrice: []
    }
  };

  const tx = db.transaction(() => {
    for (const r of rows) {
      const name = r.name;
      const prep = r.prep;
      const regular = r.regular;
      const vip = r.vip;
      const type = r.type;

      const treatAsBar = type === 'bar' ? true : type === 'kitchen' ? false : isBarItem(name);

      if (treatAsBar) {
        if (args.skipBar || args.only === 'kitchen') continue;
        report.totals.bar += 1;
        const cat = barCategory(name);

        const existingVip = vipSelect.get(name);
        if (!existingVip) {
          if (args.updateOnly) {
            report.bar.missing.push({ name, table: 'vip_items' });
          } else {
          const insertPurchase = prep ?? 0;
          const insertSell = vip ?? 0;
          report.bar.vipAdded.push({ name, purchase_price: insertPurchase, sell_price_vip: insertSell, category: cat });
          if (args.apply) vipInsert.run(name, cat, insertPurchase, insertSell);
          }
        } else {
          const nextPurchase = prep ?? existingVip.purchase_price;
          const nextSell = vip ?? existingVip.sell_price;
          report.bar.vipUpdated.push({ name, from: { purchase_price: existingVip.purchase_price, sell_price_vip: existingVip.sell_price }, to: { purchase_price: nextPurchase, sell_price_vip: nextSell } });
          if (args.apply) vipUpdate.run(nextPurchase, nextSell, existingVip.id);
        }

        const existingReg = regSelect.get(name);
        if (!existingReg) {
          if (args.updateOnly) {
            report.bar.missing.push({ name, table: 'regular_items' });
          } else {
          const insertPurchase = prep ?? 0;
          const insertSell = regular ?? 0;
          report.bar.regularAdded.push({ name, purchase_price: insertPurchase, sell_price_regular: insertSell, category: cat });
          if (insertSell === 0) report.bar.needsRegularPrice.push(name);
          if (args.apply) regInsert.run(name, cat, insertPurchase, insertSell);
          }
        } else {
          const nextPurchase = prep ?? existingReg.purchase_price;
          const nextSell = regular ?? existingReg.sell_price;
          report.bar.regularUpdated.push({ name, from: { purchase_price: existingReg.purchase_price, sell_price_regular: existingReg.sell_price }, to: { purchase_price: nextPurchase, sell_price_regular: nextSell } });
          if (nextSell === 0) report.bar.needsRegularPrice.push(name);
          if (args.apply) regUpdate.run(nextPurchase, nextSell, existingReg.id);
        }

        continue;
      }

      if (args.skipKitchen || args.only === 'bar') continue;
      report.totals.kitchen += 1;
      const existingItem = itemsSelect.get(name);
      if (!existingItem) {
        if (args.updateOnly) {
          continue;
        }
        const insertBuy = prep ?? 0;
        const insertVip = vip ?? 0;
        report.kitchen.added.push({ name, buy_price: insertBuy, sell_price_regular: 0, sell_price_vip: insertVip });
        report.kitchen.needsRegularPrice.push(name);
        if (args.apply) itemsInsert.run(name, insertBuy, 0, insertVip);
      } else {
        const nextBuy = prep ?? existingItem.buy_price;
        const nextVip = vip ?? existingItem.sell_price_vip;
        report.kitchen.updated.push({ name, from: { buy_price: existingItem.buy_price, sell_price_vip: existingItem.sell_price_vip }, to: { buy_price: nextBuy, sell_price_vip: nextVip } });
        if (existingItem.sell_price_regular === 0) report.kitchen.needsRegularPrice.push(name);
        if (args.apply) itemsUpdate.run(nextBuy, nextVip, existingItem.id);
      }
    }
  });

  tx();

  process.stdout.write(JSON.stringify(report, null, 2));
  process.stdout.write('\n');
}

main();
