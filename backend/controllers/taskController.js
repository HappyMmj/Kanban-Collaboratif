import { initDB } from '../config/db.js';

const VALID_STATUSES = new Set(['TODO', 'IN_PROGRESS', 'DONE']);

const taskSelect = `SELECT t.*, creator.username AS author,
                           assignee.username AS assignee_name
                    FROM tasks t
                    JOIN users creator ON creator.id = t.created_by
                    LEFT JOIN users assignee ON assignee.id = t.assignee_id`;

export const getProjectTasks = async (req, res) => {
  try {
    const db = await initDB();
    const tasks = await db.all(`${taskSelect} WHERE t.project_id = ? ORDER BY t.status, t.position, t.id`, [req.params.projectId]);
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Erreur récupération tâches.', error: error.message });
  }
};

export const createProjectTask = async (req, res) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const status = req.body.status || 'TODO';
    if (!title) return res.status(400).json({ message: 'Le titre est obligatoire.' });
    if (title.length > 200) return res.status(400).json({ message: 'Le titre ne peut pas dépasser 200 caractères.' });
    if (!VALID_STATUSES.has(status)) return res.status(400).json({ message: 'Statut de tâche invalide.' });

    const db = await initDB();
    const assigneeId = req.body.assignee_id == null || req.body.assignee_id === '' ? null : Number(req.body.assignee_id);
    if (assigneeId !== null) {
      if (req.projectRole !== 'OWNER') return res.status(403).json({ message: 'Seul le propriétaire peut attribuer une tâche.' });
      const member = await db.get('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, assigneeId]);
      if (!member) return res.status(400).json({ message: 'Le responsable doit être membre du projet.' });
    }
    const positionRow = await db.get('SELECT COALESCE(MAX(position) + 1, 0) AS position FROM tasks WHERE project_id = ? AND status = ?', [req.params.projectId, status]);
    const result = await db.run(
      `INSERT INTO tasks (project_id, title, description, status, position, created_by, assignee_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.params.projectId, title, description, status, positionRow.position, req.user.id, assigneeId]
    );
    const task = await db.get(`${taskSelect} WHERE t.id = ? AND t.project_id = ?`, [result.lastID, req.params.projectId]);
    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ message: 'Erreur création tâche.', error: error.message });
  }
};

export const updateProjectTask = async (req, res) => {
  const { projectId, taskId } = req.params;
  const { status, position } = req.body;
  if (status !== undefined && !VALID_STATUSES.has(status)) return res.status(400).json({ message: 'Statut de tâche invalide.' });
  if (position !== undefined && (!Number.isInteger(position) || position < 0)) return res.status(400).json({ message: 'Position de tâche invalide.' });
  try {
    const db = await initDB();
    const task = await db.get('SELECT * FROM tasks WHERE id = ? AND project_id = ?', [taskId, projectId]);
    if (!task) return res.status(404).json({ message: 'Tâche introuvable dans ce projet.' });

    const title = req.body.title === undefined ? task.title : (typeof req.body.title === 'string' ? req.body.title.trim() : '');
    const description = req.body.description === undefined ? task.description : (typeof req.body.description === 'string' ? req.body.description.trim() : null);
    if (!title) return res.status(400).json({ message: 'Le titre est obligatoire.' });
    if (title.length > 200) return res.status(400).json({ message: 'Le titre ne peut pas dépasser 200 caractères.' });
    if (description === null || description.length > 5000) return res.status(400).json({ message: 'La description ne peut pas dépasser 5 000 caractères.' });

    let assigneeId = task.assignee_id;
    if (Object.hasOwn(req.body, 'assignee_id')) {
      const requested = req.body.assignee_id == null || req.body.assignee_id === '' ? null : Number(req.body.assignee_id);
      if (requested === null) {
        if (req.projectRole !== 'OWNER' && task.assignee_id !== null) return res.status(403).json({ message: 'Seul le propriétaire peut retirer une attribution.' });
        assigneeId = null;
      } else if (req.projectRole === 'OWNER') {
        const member = await db.get('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, requested]);
        if (!member) return res.status(400).json({ message: 'Le responsable doit être membre du projet.' });
        assigneeId = requested;
      } else if (task.assignee_id === null && requested === req.user.id) {
        assigneeId = req.user.id;
      } else {
        return res.status(403).json({ message: 'Vous pouvez prendre une tâche libre; seul le propriétaire peut attribuer une tâche.' });
      }
    }

    const nextStatus = status ?? task.status;
    const nextPosition = position ?? task.position;
    await db.exec('BEGIN IMMEDIATE');
    try {
      if (status !== undefined || position !== undefined) {
        if (nextStatus === task.status) {
          if (nextPosition < task.position) {
            await db.run('UPDATE tasks SET position = position + 1 WHERE project_id = ? AND status = ? AND id <> ? AND position >= ? AND position < ?', [projectId, task.status, taskId, nextPosition, task.position]);
          } else if (nextPosition > task.position) {
            await db.run('UPDATE tasks SET position = position - 1 WHERE project_id = ? AND status = ? AND id <> ? AND position > ? AND position <= ?', [projectId, task.status, taskId, task.position, nextPosition]);
          }
        } else {
          await db.run('UPDATE tasks SET position = position - 1 WHERE project_id = ? AND status = ? AND position > ?', [projectId, task.status, task.position]);
          await db.run('UPDATE tasks SET position = position + 1 WHERE project_id = ? AND status = ? AND position >= ?', [projectId, nextStatus, nextPosition]);
        }
      }
      await db.run(
        'UPDATE tasks SET title = ?, description = ?, status = ?, position = ?, assignee_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND project_id = ?',
        [title, description, nextStatus, nextPosition, assigneeId, taskId, projectId]
      );
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
    const updated = await db.get(`${taskSelect} WHERE t.id = ? AND t.project_id = ?`, [taskId, projectId]);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Erreur mise à jour tâche.', error: error.message });
  }
};

export const deleteProjectTask = async (req, res) => {
  try {
    const db = await initDB();
    const task = await db.get('SELECT status, position FROM tasks WHERE id = ? AND project_id = ?', [req.params.taskId, req.params.projectId]);
    if (!task) return res.status(404).json({ message: 'Tâche introuvable dans ce projet.' });
    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.run('DELETE FROM tasks WHERE id = ? AND project_id = ?', [req.params.taskId, req.params.projectId]);
      await db.run('UPDATE tasks SET position = position - 1 WHERE project_id = ? AND status = ? AND position > ?', [req.params.projectId, task.status, task.position]);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
    res.json({ message: 'Tâche supprimée.', id: Number(req.params.taskId) });
  } catch (error) {
    res.status(500).json({ message: 'Erreur suppression tâche.', error: error.message });
  }
};

export const getProjectMembers = async (req, res) => {
  try {
    const db = await initDB();
    const members = await db.all(
      `SELECT u.id, u.username, pm.role, pm.joined_at
       FROM project_members pm JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ? ORDER BY CASE pm.role WHEN 'OWNER' THEN 0 ELSE 1 END, u.username`,
      [req.params.projectId]
    );
    res.json(members);
  } catch (error) {
    res.status(500).json({ message: 'Erreur récupération des membres.', error: error.message });
  }
};
