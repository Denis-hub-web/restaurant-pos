import sqlite3
import os

db_path = os.path.join(os.getcwd(), 'backend', 'data', 'pos.db')
print(f"Force migrating database at: {db_path}")

try:
    conn = sqlite3.connect(db_path, timeout=10)
    cursor = conn.cursor()
    
    # 1. Add column if missing
    cursor.execute("PRAGMA table_info(waiters)")
    columns = [c[1] for c in cursor.fetchall()]
    
    if 'is_ghost' not in columns:
        cursor.execute("ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0")
        print("✅ Added is_ghost column")
    else:
        print("ℹ️ is_ghost column already exists")
    
    # 2. Ensure Ghost Master exists
    cursor.execute("SELECT id FROM waiters WHERE name = 'Ghost Master'")
    ghost = cursor.fetchone()
    
    if not ghost:
        cursor.execute("""
            INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
            VALUES (?, ?, ?, 1, 1)
        """, ('Ghost Master', '999999', 'ADMIN'))
        print("✅ Created Ghost Master")
    else:
        # Double check passcode and is_ghost
        cursor.execute("UPDATE waiters SET passcode = '999999', is_ghost = 1, is_active = 1 WHERE name = 'Ghost Master'")
        print("✅ Updated Ghost Master details")
    
    conn.commit()
    print("Migration complete.")
    conn.close()
except Exception as e:
    print(f"❌ Migration failed: {str(e)}")
