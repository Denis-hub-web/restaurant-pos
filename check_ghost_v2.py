import sqlite3
import os
import json

# Check both common paths
paths = [
    os.path.join(os.getcwd(), 'backend', 'data', 'pos.db'),
    os.path.join(os.getcwd(), 'backend', 'database', 'pos.db')
]

for db_path in paths:
    print(f"\n--- Checking database at: {db_path} ---")
    if not os.path.exists(db_path):
        print("File does not exist.")
        continue
        
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check table info
        cursor.execute("PRAGMA table_info(waiters)")
        columns = [c[1] for c in cursor.fetchall()]
        print(f"Columns in waiters table: {columns}")
        
        if 'is_ghost' in columns:
            cursor.execute("SELECT id, name, passcode, is_ghost FROM waiters WHERE name = 'Ghost Master'")
            ghost = cursor.fetchone()
            
            if ghost:
                print("Ghost Master found:")
                print(json.dumps({
                    "id": ghost[0],
                    "name": ghost[1],
                    "passcode": ghost[2],
                    "is_ghost": ghost[3]
                }, indent=2))
            else:
                print("Ghost Master NOT found in database.")
                cursor.execute("SELECT id, name, passcode, is_ghost FROM waiters")
                all_waiters = cursor.fetchall()
                waiters_list = []
                for w in all_waiters:
                    waiters_list.append({
                        "id": w[0],
                        "name": w[1],
                        "passcode": w[2],
                        "is_ghost": w[3]
                    })
                print("All waiters:")
                print(json.dumps(waiters_list, indent=2))
        else:
            print("is_ghost column is MISSING.")
            
        conn.close()
    except Exception as e:
        print(f"Error checking database: {str(e)}")
