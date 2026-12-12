"""Bootstrap the file-backed SQLite schema from the committed Prisma migration."""
from pathlib import Path
import os
import sqlite3

root = Path(__file__).resolve().parents[1]
schema = root / "prisma" / "migrations" / "20261212164000_init" / "migration.sql"
url = os.environ.get("DATABASE_URL", "file:./dev.db")
if not url.startswith("file:"):
    raise SystemExit("This SQLite initializer expects a file: DATABASE_URL.")
relative = url.removeprefix("file:").split("?", 1)[0]
database = Path(relative)
if not database.is_absolute():
    database = root / "prisma" / database
database.parent.mkdir(parents=True, exist_ok=True)
with sqlite3.connect(database) as connection:
    connection.execute("PRAGMA foreign_keys=ON")
    if connection.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='User'").fetchone() is None:
        connection.executescript(schema.read_text(encoding="utf-8"))
print(f"SQLite schema ready: {database}")
