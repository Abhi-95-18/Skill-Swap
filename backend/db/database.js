/**
 * Database layer using sql.js (pure JS SQLite) with file persistence.
 * Provides a better-sqlite3-compatible synchronous API so all route files
 * work unchanged.
 */

const fs   = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'skillswap.db');

class SyncDB {
  constructor(SQL) {
    this._SQL = SQL;
    this._db = fs.existsSync(DB_PATH)
      ? new SQL.Database(fs.readFileSync(DB_PATH))
      : new SQL.Database();
    this._dirty = false;
    this._flushTimer = setInterval(() => this._flush(), 500).unref();
  }

  _flush() {
    if (!this._dirty) return;
    try {
      fs.writeFileSync(DB_PATH, Buffer.from(this._db.export()));
      this._dirty = false;
    } catch(e) {}
  }

  exec(sql) { this._db.run(sql); this._dirty = true; return this; }
  pragma() { return this; }

  prepare(sql) {
    const self = this;
    return {
      run(...params) {
        self._db.run(sql, params.flat());
        self._dirty = true;
        return { changes: 1 };
      },
      get(...params) {
        const stmt = self._db.prepare(sql);
        stmt.bind(params.flat());
        const row = stmt.step() ? stmt.getAsObject() : undefined;
        stmt.free();
        return row;
      },
      all(...params) {
        const rows = [];
        const stmt = self._db.prepare(sql);
        stmt.bind(params.flat());
        while (stmt.step()) rows.push(stmt.getAsObject());
        stmt.free();
        return rows;
      }
    };
  }

  close() { this._flush(); clearInterval(this._flushTimer); this._db.close(); }
}

let _db = null;
let _initPromise = null;

function getDb() {
  if (!_db) throw new Error('DB not ready');
  return _db;
}

async function initDb() {
  if (_db) return _db;
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs();
    _db = new SyncDB(SQL);
    _initSchema();
    return _db;
  })();
  return _initPromise;
}

function _initSchema() {
  _db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      bio TEXT DEFAULT '',
      avatar_color TEXT DEFAULT '#6366f1',
      tokens INTEGER DEFAULT 10,
      rating REAL DEFAULT 0,
      rating_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      level TEXT DEFAULT 'intermediate',
      description TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      user1_id TEXT NOT NULL,
      user2_id TEXT NOT NULL,
      user1_skill_offer TEXT NOT NULL,
      user2_skill_offer TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      learner_id TEXT NOT NULL,
      mentor_id TEXT NOT NULL,
      skill_name TEXT NOT NULL,
      scheduled_at DATETIME NOT NULL,
      duration_minutes INTEGER DEFAULT 60,
      status TEXT DEFAULT 'scheduled',
      escrow_token INTEGER DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      reviewer_id TEXT NOT NULL,
      reviewee_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      content TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      link TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

module.exports = { getDb, initDb };
