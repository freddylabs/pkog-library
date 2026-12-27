// The accounts database (Cloudflare D1). Each line is safe to run again, so the first request sets it up.
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '', age_group TEXT NOT NULL DEFAULT '', news INTEGER NOT NULL DEFAULT 0,
    track INTEGER NOT NULL DEFAULT 1, role TEXT NOT NULL DEFAULT 'reader', blocked INTEGER NOT NULL DEFAULT 0,
    google_id TEXT UNIQUE, created_at INTEGER NOT NULL, seen_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS saved (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, book_id))`,
  `CREATE TABLE IF NOT EXISTS progress (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id TEXT NOT NULL, percent INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, book_id))`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'new', total_cents INTEGER NOT NULL, email TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '',
    postcode TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS orders_status ON orders(status, created_at)`,
  `CREATE TABLE IF NOT EXISTS order_items (order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, book_id TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, qty INTEGER NOT NULL, price_cents INTEGER NOT NULL, PRIMARY KEY (order_id, book_id, format))`,
  `CREATE TABLE IF NOT EXISTS owned (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id TEXT NOT NULL, order_id TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, book_id))`,
  // People waiting for a book. They need no account, so nothing here points at one
  `CREATE TABLE IF NOT EXISTS preorders (
    id TEXT PRIMARY KEY, book_id TEXT NOT NULL, title TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '', format TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, UNIQUE (book_id, email))`,
  `CREATE INDEX IF NOT EXISTS preorders_time ON preorders(created_at)`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, book_id TEXT, detail TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS events_user ON events(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS events_time ON events(created_at)`,
  `CREATE TABLE IF NOT EXISTS admin_log (id INTEGER PRIMARY KEY AUTOINCREMENT, admin TEXT NOT NULL, action TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
];
