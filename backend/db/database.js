/**
 * Database layer using Postgres (Supabase) via the `pg` package.
 * Provides getDb()/initDb() like the old sql.js version, but queries
 * are now ASYNC — every route file must `await` db.get/all/run calls.
 */

const { Pool } = require('pg');

let _pool = null;

class PgDB {
  constructor(pool) {
    this._pool = pool;
  }

  /**
   * Run a query and return the first row (or undefined).
   * sql: use $1, $2... placeholders (Postgres style), not '?'.
   */
  async get(sql, params = []) {
    const result = await this._pool.query(sql, params);
    return result.rows[0];
  }

  /** Run a query and return all rows. */
  async all(sql, params = []) {
    const result = await this._pool.query(sql, params);
    return result.rows;
  }

  /** Run an INSERT/UPDATE/DELETE. Returns { changes } for compatibility. */
  async run(sql, params = []) {
    const result = await this._pool.query(sql, params);
    return { changes: result.rowCount };
  }

  async close() {
    await this._pool.end();
  }
}

let _db = null;
let _initPromise = null;

function getDb() {
  if (!_db) throw new Error('DB not ready — call initDb() first and await it');
  return _db;
}

async function initDb() {
  if (_db) return _db;
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set. Add it to backend/.env (local) or your host\'s env vars (Render/Vercel).');
    }

    _pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }, // Supabase requires SSL
    });

    _db = new PgDB(_pool);

    // Sanity check the connection early, so failures show up at boot,
    // not on the first user request.
    await _pool.query('SELECT 1');

    return _db;
  })();

  return _initPromise;
}

module.exports = { getDb, initDb };