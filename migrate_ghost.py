import sqlite3
import os

db_path = os.path.join('backend', 'data', 'pos.db')

try:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # Check if is_ghost column exists
    cursor.execute("PRAGMA table_info(waiters)")
    columns = [col[1] for col in cursor.fetchall()]
    
    if 'is_ghost' not in columns:
        cursor.execute("ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0")
        print("Success: Added is_ghost column to waiters table")
    else:
        print("Info: is_ghost column already exists")
    
    # Check if Ghost Master exists
    cursor.execute("SELECT id FROM waiters WHERE name = 'Ghost Master'")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
            VALUES (?, ?, ?, 1, 1)
        """, ('Ghost Master', '999999', 'ADMIN'))
        print("Success: Created Ghost User: Ghost Master (PIN: 999999)")
    else:
        print("Info: Ghost Master already exists")
        
    conn.commit()
    conn.close()
except Exception as e:
    print(f"Error: Migration failed: {e}")
