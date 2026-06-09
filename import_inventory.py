import openpyxl
import sqlite3

print('Starting inventory import...')

# Load Excel file
wb = openpyxl.load_workbook('JANUARY SHEET copy.xlsx')
ws = wb.active
rows = list(ws.rows)

# Parse items (starting from row 7 - index 6)
items = []
for row in rows[6:]:
    if not row[1].value or not str(row[1].value).strip():
        break
    
    name = str(row[1].value).strip()
    
    # Parse purchase price safely
    try:
        purchase_str = str(row[3].value or '0').replace('@', '').replace(' ', '').replace('-', '0')
        purchase = int(purchase_str) if purchase_str.isdigit() else 0
    except:
        purchase = 0
    
    sell = int(row[9].value) if row[9].value and row[9].value != '' and str(row[9].value) != '-' else 0
    stock = int(row[4].value) if row[4].value and str(row[4].value) != '-' else 0
    
    if sell > 0:
        items.append({
            'name': name,
            'purchase': purchase,
            'sell': sell,
            'stock': stock
        })

print(f'Parsed {len(items)} items from Excel')

# Connect to database
db = sqlite3.connect('backend/data/pos.db')
c = db.cursor()

# Insert Regular items
for item in items:
    c.execute('''
        INSERT OR REPLACE INTO regular_items 
        (name, category, purchase_price, sell_price, current_stock, is_available)
        VALUES (?, ?, ?, ?, ?, 1)
    ''', (item['name'], 'BEER', item['purchase'], item['sell'], item['stock']))

print(f'Inserted {len(items)} Regular items')

# Insert VIP items (same items, +500 Tsh)
for item in items:
    c.execute('''
        INSERT OR REPLACE INTO vip_items 
        (name, category, purchase_price, sell_price, current_stock, is_available)
        VALUES (?, ?, ?, ?, ?, 1)
    ''', (item['name'], 'BEER', item['purchase'], item['sell'] + 500, item['stock']))

print(f'Inserted {len(items)} VIP items (Regular + 500 Tsh)')

db.commit()

# Verify
reg_count = c.execute('SELECT COUNT(*) FROM regular_items').fetchone()[0]
vip_count = c.execute('SELECT COUNT(*) FROM vip_items').fetchone()[0]

print(f'\nImport Summary:')
print(f'   Regular Items: {reg_count}')
print(f'   VIP Items: {vip_count}')
print('\nImport completed successfully!')

db.close()
