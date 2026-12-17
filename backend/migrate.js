import dotenv from 'dotenv';
import { initDB, migrateDB } from './config/db.js';

dotenv.config();

try {
  const db = await initDB();
  const applied = await migrateDB();
  if (applied.length === 0) console.log('Schéma PostgreSQL déjà à jour.');
  else console.log(`Migrations PostgreSQL appliquées : ${applied.join(', ')}.`);
  await db.close();
} catch (error) {
  console.error('Échec des migrations PostgreSQL :', error.message);
  process.exitCode = 1;
}
