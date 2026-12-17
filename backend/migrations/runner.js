import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const migrationsDirectory = fileURLToPath(new URL('.', import.meta.url));
const migrationFilePattern = /^(\d{3})_([a-z0-9_]+)\.sql$/;
const advisoryLockId = 2026121702;
const applicationTables = [
  'users',
  'auth_sessions',
  'projects',
  'project_members',
  'project_invitations',
  'invitation_responses',
  'tasks',
];

async function loadMigrations() {
  const files = (await readdir(migrationsDirectory))
    .filter((file) => migrationFilePattern.test(file))
    .sort();

  return Promise.all(files.map(async (file) => {
    const [, version, name] = file.match(migrationFilePattern);
    const sql = await readFile(join(migrationsDirectory, file), 'utf8');
    return {
      version,
      name,
      sql,
      checksum: createHash('sha256').update(sql).digest('hex'),
    };
  }));
}

export async function runMigrations(pool) {
  const migrations = await loadMigrations();
  const client = await pool.connect();
  let lockAcquired = false;

  try {
    await client.query('SELECT pg_advisory_lock($1)', [advisoryLockId]);
    lockAcquired = true;

    const ledger = await client.query("SELECT to_regclass('public.schema_migrations') AS table_name");
    if (!ledger.rows[0].table_name) {
      const existingTables = await client.query(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = 'public'
           AND table_type = 'BASE TABLE'
           AND table_name = ANY($1::text[])
         ORDER BY table_name`,
        [applicationTables]
      );
      if (existingTables.rowCount > 0) {
        const names = existingTables.rows.map(({ table_name }) => table_name).join(', ');
        throw new Error(`Des tables Kanban existent sans historique de migrations (${names}); aucune modification appliquée.`);
      }

      await client.query(`
        CREATE TABLE public.schema_migrations (
          version TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          checksum TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    }

    const appliedRows = await client.query('SELECT version, checksum FROM public.schema_migrations');
    const appliedByVersion = new Map(appliedRows.rows.map((row) => [row.version, row.checksum]));
    const newlyApplied = [];

    for (const migration of migrations) {
      const existingChecksum = appliedByVersion.get(migration.version);
      if (existingChecksum) {
        if (existingChecksum !== migration.checksum) {
          throw new Error(`La migration ${migration.version} a été modifiée après application; crée une nouvelle migration.`);
        }
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO public.schema_migrations (version, name, checksum) VALUES ($1, $2, $3)',
          [migration.version, migration.name, migration.checksum]
        );
        await client.query('COMMIT');
        newlyApplied.push(migration.version);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    return newlyApplied;
  } finally {
    if (lockAcquired) await client.query('SELECT pg_advisory_unlock($1)', [advisoryLockId]);
    client.release();
  }
}
