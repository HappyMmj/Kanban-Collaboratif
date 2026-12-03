import bcrypt from 'bcryptjs';
import { initDB } from './config/db.js';

async function seed() {
  const db = await initDB();

  // Mot de passe commun pour tous les comptes de démo : "123456"
  const hashedPassword = await bcrypt.hash('123456', 10);

  // 1. Insertion de 10 utilisateurs de démonstration
  const users = [
    ['Alice Martin', 'alice@kanban.com', hashedPassword],
    ['Bob Dupont', 'bob@kanban.com', hashedPassword],
    ['Charlie Bernard', 'charlie@kanban.com', hashedPassword],
    ['Diana Prince', 'diana@kanban.com', hashedPassword],
    ['Ethan Hunt', 'ethan@kanban.com', hashedPassword],
    ['Fiona Gallagher', 'fiona@kanban.com', hashedPassword],
    ['George Lucas', 'george@kanban.com', hashedPassword],
    ['Hannah Abbott', 'hannah@kanban.com', hashedPassword],
    ['Ivan Drago', 'ivan@kanban.com', hashedPassword],
    ['Julia Roberts', 'julia@kanban.com', hashedPassword],
  ];

  for (const [username, email, password] of users) {
    await db.run(
      'INSERT OR IGNORE INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, password]
    );
  }

  // 2. Insertion de 10 tâches de démonstration réparties dans les 3 colonnes
  const tasks = [
    ['Initialiser le dépôt Git', 'Créer le repo et le .gitignore', 'DONE', 0, 1],
    ['Configurer la base SQLite', 'Créer les tables users et tasks', 'DONE', 1, 2],
    ['Développer l’API Auth', 'Routes register et login avec JWT', 'DONE', 2, 3],
    ['Intégrer Socket.io', 'Synchronisation temps réel du tableau', 'IN_PROGRESS', 0, 4],
    ['Créer la page d’accueil', 'Design responsive avec Tailwind et daisyUI', 'IN_PROGRESS', 1, 5],
    ['Implémenter le Drag & Drop', 'Déplacement des cartes entre colonnes', 'IN_PROGRESS', 2, 1],
    ['Ajouter le filtre Mes tâches', 'Filtrage depuis la barre latérale', 'TODO', 0, 6],
    ['Rédiger le manuel d’installation', 'Compléter le README.md', 'TODO', 1, 7],
    ['Préparer le jeu de données', 'Insérer 10 utilisateurs et 10 tâches', 'TODO', 2, 8],
    ['Tester la démonstration multi-onglets', 'Vérifier la latence WebSocket', 'TODO', 3, 9],
  ];

  for (const [title, description, status, position, userId] of tasks) {
    await db.run(
      'INSERT INTO tasks (title, description, status, position, user_id) VALUES (?, ?, ?, ?, ?)',
      [title, description, status, position, userId]
    );
  }

  console.log('Jeu de données de démonstration inséré (10 utilisateurs et 10 tâches).');
  process.exit(0);
}

seed();
