import sqlite3
import os
import time

db_path = os.path.join(os.getcwd(), 'backend', 'data', 'pos.db')
print(f"Force migrating database at: {db_path}")

def run_migration():
    for attempt in range(10):
        try:
            # isolation_level=None for autocommit mode, which can sometimes bypass locks
            conn = sqlite3.connect(f"file:{db_path}?mode=rw", uri=True, timeout=10)
            conn.isolation_level = None
            cursor = conn.cursor()
            
            # Check table info
            cursor.execute("PRAGMA table_info(waiters)")
            columns = [c[1] for c in cursor.fetchall()]
            
            if 'is_ghost' not in columns:
                cursor.execute("ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0")
                print("✅ Added is_ghost column")
            else:
                print("ℹ️ is_ghost column already exists")
            
            # Ensure Ghost Master exists
            cursor.execute("SELECT id FROM waiters WHERE name = 'Ghost Master'")
            ghost = cursor.fetchone()
            
            if not ghost:
                cursor.execute("""
                    INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
                    VALUES ('Ghost Master', '999999', 'ADMIN', 1, 1)
                """)
                print("✅ Created Ghost Master")
            else:
                cursor.execute("UPDATE waiters SET passcode = '999999', is_ghost = 1, is_active = 1 WHERE name = 'Ghost Master'")
                print("✅ Updated Ghost Master details")
            
            print("Migration complete.")
            conn.close()
            return True
        except sqlite3.OperationalError as e:
            if "locked" in str(e):
                print(f"Attempt {attempt+1}: Database is locked, retrying...")
                time.sleep(2)
            else:
                print(f"❌ Operational Error: {str(e)}")
                return False
        except Exception as e:
            print(f"❌ Unexpected Error: {str(e)}")
            return False
    return False

if __name__ == "__main__":
    if run_migration():
        print("SUCCESS")
    else:
        print("FAILED after 10 attempts or error")
