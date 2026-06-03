import sqlite3
import os

db_path = "storage/automl.db"
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT id, original_name, target_column FROM datasets LIMIT 5")
    rows = cursor.fetchall()
    for row in rows:
        print(row)
    conn.close()
else:
    print("DB not found")
