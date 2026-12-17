import { resetDB } from './config/db.js';

const db = await resetDB();
await db.close();
console.log('Base de développement recréée avec le schéma multi-projets vide.');
