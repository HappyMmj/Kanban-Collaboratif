import pg from 'pg';
import { runMigrations } from '../migrations/runner.js';

const { Pool } = pg;
let dbInstance = null;

function convertPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function createAdapter(pool) {
  const adapter = {
    pool,

    async get(sql, params = []) {
      const { rows } = await pool.query(convertPlaceholders(sql), params);
      return rows[0];
    },

    async all(sql, params = []) {
      const { rows } = await pool.query(convertPlaceholders(sql), params);
      return rows;
    },

    async run(sql, params = []) {
      let text = convertPlaceholders(sql).trim();
      const isInsert = /^INSERT\s+INTO/i.test(text);
      if (isInsert && !/\bRETURNING\b/i.test(text)) {
        text = text.replace(/;?\s*$/, ' RETURNING *');
      }
      const result = await pool.query(text, params);
      return {
        lastID: result.rows[0]?.id ?? null,
        changes: result.rowCount ?? 0,
      };
    },

    async exec(sql) {
      await pool.query(sql);
    },

    async transaction(callback) {
      const client = await pool.connect();
      const transactionDb = {
        async get(sql, params = []) {
          const { rows } = await client.query(convertPlaceholders(sql), params);
          return rows[0];
        },
        async all(sql, params = []) {
          const { rows } = await client.query(convertPlaceholders(sql), params);
          return rows;
        },
        async run(sql, params = []) {
          let text = convertPlaceholders(sql).trim();
          if (/^INSERT\s+INTO/i.test(text) && !/\bRETURNING\b/i.test(text)) text = text.replace(/;?\s*$/, ' RETURNING *');
          const result = await client.query(text, params);
          return { lastID: result.rows[0]?.id ?? null, changes: result.rowCount ?? 0 };
        },
      };
      let transactionStarted = false;
      try {
        await client.query('BEGIN');
        transactionStarted = true;
        const result = await callback(transactionDb);
        await client.query('COMMIT');
        transactionStarted = false;
        return result;
      } catch (error) {
        if (transactionStarted) await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async close() {
      await pool.end();
      dbInstance = null;
    },
  };
  return adapter;
}

export async function initDB() {
  if (dbInstance) return dbInstance;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL doit être défini dans l’environnement backend.');
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 5),
  });
  dbInstance = createAdapter(pool);
  return dbInstance;
}

export async function migrateDB() {
  const db = await initDB();
  return runMigrations(db.pool);
}

export async function resetDB() {
  if (process.env.NODE_ENV !== 'development' || process.env.ALLOW_DEMO_DB_RESET !== 'true') {
    throw new Error('Opération destructive refusée. Elle exige NODE_ENV=development et ALLOW_DEMO_DB_RESET=true.');
  }

  let databaseHost;
  try {
    databaseHost = new URL(process.env.DATABASE_URL).hostname;
  } catch {
    throw new Error('Opération destructive refusée : DATABASE_URL doit désigner un PostgreSQL local.');
  }
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(databaseHost)) {
    throw new Error('Opération destructive refusée : le reset et le seed sont réservés à un PostgreSQL local.');
  }

  const db = await initDB();
  await migrateDB();
  await db.exec(`
    TRUNCATE TABLE
      tasks,
      invitation_responses,
      project_invitations,
      project_members,
      projects,
      auth_sessions,
      users
    RESTART IDENTITY CASCADE;
  `);
  return db;
}
