import { initDB } from '../config/db.js';

export const getProjects = async (req, res) => {
  try {
    const db = await initDB();
    const projects = await db.all(
      `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, p.updated_at,
              u.username AS owner_name,
              (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count,
              (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
       FROM projects p
       JOIN project_members membership ON membership.project_id = p.id AND membership.user_id = ?
       JOIN users u ON u.id = p.owner_id
       ORDER BY p.updated_at DESC, p.id DESC`,
      [req.user.id]
    );
    res.json(projects);
  } catch (error) {
    console.error('Chargement des projets impossible.', error);
    res.status(500).json({ message: 'Impossible de charger les projets.' });
  }
};

export const getProject = async (req, res) => {
  try {
    const db = await initDB();
    const project = await db.get(
      `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, p.updated_at,
              u.username AS owner_name,
              (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count,
              (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
       FROM projects p
       JOIN project_members membership ON membership.project_id = p.id AND membership.user_id = ?
       JOIN users u ON u.id = p.owner_id
       WHERE p.id = ?`,
      [req.user.id, req.params.projectId]
    );
    if (!project) return res.status(404).json({ message: 'Projet introuvable ou accès refusé.' });
    res.json(project);
  } catch (error) {
    console.error('Chargement du projet impossible.', error);
    res.status(500).json({ message: 'Impossible de charger le projet.' });
  }
};

export const createProject = async (req, res) => {
  try {
    const body = req.body ?? {};
    if (body.name !== undefined && typeof body.name !== 'string') return res.status(400).json({ message: 'Le nom du projet est invalide.' });
    if (body.description !== undefined && typeof body.description !== 'string') return res.status(400).json({ message: 'La description du projet est invalide.' });
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!name) return res.status(400).json({ message: 'Le nom du projet est obligatoire.' });
    if (name.length > 100) return res.status(400).json({ message: 'Le nom ne peut pas dépasser 100 caractères.' });
    if (description.length > 1000) return res.status(400).json({ message: 'La description ne peut pas dépasser 1 000 caractères.' });

    const db = await initDB();
    await db.exec('BEGIN IMMEDIATE');
    try {
      const result = await db.run(
        'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
        [name, description, req.user.id]
      );
      await db.run(
        "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'OWNER')",
        [result.lastID, req.user.id]
      );
      await db.exec('COMMIT');
      const project = await db.get(
        `SELECT p.id, p.name, p.description, p.owner_id, p.created_at, p.updated_at,
                u.username AS owner_name, 1 AS member_count, 0 AS task_count
         FROM projects p JOIN users u ON u.id = p.owner_id WHERE p.id = ?`,
        [result.lastID]
      );
      res.status(201).json(project);
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Création du projet impossible.', error);
    res.status(500).json({ message: 'Impossible de créer le projet.' });
  }
};
