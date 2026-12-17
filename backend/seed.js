import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { resetDB } from './config/db.js';

dotenv.config();

async function seed() {
  if (process.env.NODE_ENV !== 'development' || process.env.ALLOW_DEMO_DB_RESET !== 'true') {
    throw new Error('Le seed de démonstration exige NODE_ENV=development et ALLOW_DEMO_DB_RESET=true.');
  }

  const db = await resetDB();
  const passwordHash = await bcrypt.hash('123456', 10);
  const users = [
    ['Alice Martin', 'alice@kanban.com'], ['Bob Dupont', 'bob@kanban.com'],
    ['Charlie Bernard', 'charlie@kanban.com'], ['Diana Prince', 'diana@kanban.com'],
    ['Ethan Hunt', 'ethan@kanban.com'], ['Fiona Gallagher', 'fiona@kanban.com'],
    ['George Lucas', 'george@kanban.com'], ['Hannah Abbott', 'hannah@kanban.com'],
    ['Ivan Drago', 'ivan@kanban.com'], ['Julia Roberts', 'julia@kanban.com'],
  ];
  const userIds = [];
  for (const [username, email] of users) {
    const result = await db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, passwordHash]
    );
    userIds.push(result.lastID);
  }

  const projects = [
    ['KanbanSync', 'Évolution de l’application collaborative.', 0, [1, 2, 3]],
    ['Site vitrine', 'Refonte de la présence web.', 1, [0, 2, 4]],
    ['Organisation équipe', 'Suivi des opérations internes.', 2, [0, 1, 5]],
  ];
  const projectIds = [];
  for (const [name, description, ownerIndex, memberIndexes] of projects) {
    const ownerId = userIds[ownerIndex];
    const result = await db.run(
      'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
      [name, description, ownerId]
    );
    projectIds.push(result.lastID);
    for (const memberIndex of new Set([ownerIndex, ...memberIndexes])) {
      const userId = userIds[memberIndex];
      await db.run(
        'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
        [result.lastID, userId, memberIndex === ownerIndex ? 'OWNER' : 'MEMBER']
      );
    }
  }

  const demoInviteToken = randomBytes(32).toString('base64url');
  await db.run(
    `INSERT INTO project_invitations
      (project_id, invited_by, token_hash, expires_at, max_uses)
     VALUES (?, ?, ?, NOW() + INTERVAL '7 days', 1)`,
    [projectIds[0], userIds[0], createHash('sha256').update(demoInviteToken).digest('hex')]
  );

  const tasks = [
    [0, 'Initialiser le dépôt Git', 'Créer le repo et le .gitignore', 'DONE', 0, 0, 0],
    [0, 'Configurer la base SQLite', 'Créer le schéma multi-projets', 'DONE', 1, 1, 0],
    [0, 'Développer l’API Auth', 'Routes register et login avec JWT', 'IN_PROGRESS', 0, 2, 1],
    [0, 'Intégrer Socket.io', 'Synchronisation temps réel par projet', 'TODO', 0, 3, null],
    [1, 'Définir la charte graphique', 'Couleurs, typographie et composants', 'DONE', 0, 1, 1],
    [1, 'Créer la page d’accueil', 'Présentation responsive du produit', 'IN_PROGRESS', 0, 2, null],
    [1, 'Préparer les contenus', 'Textes et visuels de la page', 'TODO', 0, 3, 4],
    [2, 'Planifier la semaine', 'Lister les priorités de l’équipe', 'DONE', 0, 2, 2],
    [2, 'Réviser le processus', 'Documenter le flux de travail', 'IN_PROGRESS', 0, 0, null],
    [2, 'Préparer la réunion', 'Rassembler les sujets à traiter', 'TODO', 0, 5, 5],
  ];
  for (const [projectIndex, title, description, status, position, creatorIndex, assigneeIndex] of tasks) {
    await db.run(
      `INSERT INTO tasks
        (project_id, title, description, status, position, created_by, assignee_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [projectIds[projectIndex], title, description, status, position,
        userIds[creatorIndex], assigneeIndex === null ? null : userIds[assigneeIndex]]
    );
  }

  console.log('Base de développement réinitialisée : 10 utilisateurs, 3 projets, 12 adhésions, 1 invitation et 10 tâches.');
  console.log(`Lien de démonstration KanbanSync : ${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')}/invitations/${demoInviteToken}`);
  await db.close();
}

seed().catch((error) => {
  console.error('Échec du seed :', error);
  process.exitCode = 1;
});
