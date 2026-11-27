import { initDB } from '../config/db.js';

// Récupérer toutes les tâches triées par position
export const getTasks = async (req, res) => {
  try {
    const db = await initDB();
    const tasks = await db.all(`
      SELECT tasks.*, users.username AS author 
      FROM tasks 
      LEFT JOIN users ON tasks.user_id = users.id 
      ORDER BY position ASC
    `);
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Erreur récupération tâches.', error: error.message });
  }
};

// Créer une nouvelle tâche
export const createTask = async (req, res) => {
  try {
    const { title, description, status } = req.body;
    if (!title) return res.status(400).json({ message: 'Le titre est obligatoire.' });

    const db = await initDB();
    const taskStatus = status || 'TODO';

    // Calculer la dernière position dans cette colonne
    const row = await db.get(
      'SELECT COUNT(*) as count FROM tasks WHERE status = ?',
      [taskStatus]
    );
    const position = row.count;

    const result = await db.run(
      'INSERT INTO tasks (title, description, status, position, user_id) VALUES (?, ?, ?, ?, ?)',
      [title, description || '', taskStatus, position, req.user.id]
    );

    const newTask = await db.get(`
      SELECT tasks.*, users.username AS author 
      FROM tasks 
      LEFT JOIN users ON tasks.user_id = users.id 
      WHERE tasks.id = ?
    `, [result.lastID]);

    res.status(201).json(newTask);
  } catch (error) {
    res.status(500).json({ message: 'Erreur création tâche.', error: error.message });
  }
};

// Mettre à jour le statut et la position (lors du glisser-déposer)
export const updateTaskStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, position } = req.body;
    const db = await initDB();

    await db.run(
      'UPDATE tasks SET status = ?, position = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, position ?? 0, id]
    );

    const updatedTask = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ message: 'Erreur mise à jour tâche.', error: error.message });
  }
};

// Supprimer une tâche
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    const db = await initDB();
    await db.run('DELETE FROM tasks WHERE id = ?', [id]);
    res.json({ message: 'Tâche supprimée.', id: Number(id) });
  } catch (error) {
    res.status(500).json({ message: 'Erreur suppression tâche.', error: error.message });
  }
};
