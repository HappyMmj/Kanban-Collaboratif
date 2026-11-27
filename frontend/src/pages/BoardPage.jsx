import { useEffect, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { io } from 'socket.io-client';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const COLUMNS = {
  TODO: { title: '📝 À faire', color: '#f3f4f6' },
  IN_PROGRESS: { title: '⚡ En cours', color: '#fef3c7' },
  DONE: { title: '✅ Terminé', color: '#d1fae5' }
};

export default function BoardPage() {
  const { user, logoutUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [socket, setSocket] = useState(null);

  // Charger les tâches depuis l'API
  const fetchTasks = async () => {
    try {
      const res = await api.get('/tasks');
      setTasks(res.data);
    } catch (err) {
      console.error('Erreur chargement tâches:', err);
    }
  };

  // Initialiser Socket.io et charger les données
  useEffect(() => {
    fetchTasks();

    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);

    // Écouter les mises à jour des autres utilisateurs
    newSocket.on('board_updated', () => {
      fetchTasks();
    });

    return () => newSocket.disconnect();
  }, []);

  // Ajouter une tâche
  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      await api.post('/tasks', { title, description, status: 'TODO' });
      setTitle('');
      setDescription('');
      await fetchTasks();
      socket?.emit('sync_board'); // Prévenir les autres utilisateurs
    } catch (err) {
      console.error('Erreur ajout tâche:', err);
    }
  };

  // Supprimer une tâche
  const handleDeleteTask = async (id) => {
    try {
      await api.delete(`/tasks/${id}`);
      await fetchTasks();
      socket?.emit('sync_board');
    } catch (err) {
      console.error('Erreur suppression tâche:', err);
    }
  };

  // Gérer la fin du glisser-déposer
  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    const newStatus = destination.droppableId;
    const taskId = Number(draggableId);

    // Mise à jour immédiate de l'interface (optimiste)
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: newStatus, position: destination.index } : t
      )
    );

    try {
      await api.put(`/tasks/${taskId}`, {
        status: newStatus,
        position: destination.index
      });
      await fetchTasks();
      socket?.emit('sync_board'); // Synchroniser chez les autres utilisateurs
    } catch (err) {
      console.error('Erreur déplacement tâche:', err);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto' }}>
      {/* En-tête */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #ddd', paddingBottom: '10px' }}>
        <h2>📋 Tableau Kanban Collaboratif</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <span>Connecté : <strong>{user?.username}</strong></span>
          <button onClick={logoutUser} style={{ padding: '6px 12px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
            Déconnexion
          </button>
        </div>
      </header>

      {/* Formulaire d'ajout */}
      <form onSubmit={handleAddTask} style={{ display: 'flex', gap: '10px', marginBottom: '30px' }}>
        <input
          type="text"
          placeholder="Titre de la tâche..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          style={{ flex: 1, padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <input
          type="text"
          placeholder="Description (optionnelle)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ flex: 2, padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
        />
        <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          + Ajouter
        </button>
      </form>

      {/* Colonnes Drag & Drop */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
          {Object.entries(COLUMNS).map(([statusKey, col]) => {
            const colTasks = tasks.filter((t) => t.status === statusKey);

            return (
              <Droppable key={statusKey} droppableId={statusKey}>
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    style={{
                      backgroundColor: col.color,
                      padding: '15px',
                      borderRadius: '8px',
                      minHeight: '450px'
                    }}
                  >
                    <h3 style={{ marginTop: 0 }}>{col.title} ({colTasks.length})</h3>

                    {colTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            style={{
                              backgroundColor: snapshot.isDragging ? '#e0e7ff' : '#fff',
                              padding: '12px',
                              marginBottom: '10px',
                              borderRadius: '6px',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                              ...provided.draggableProps.style
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                              <strong>{task.title}</strong>
                              <button
                                onClick={() => handleDeleteTask(task.id)}
                                style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', fontWeight: 'bold' }}
                                title="Supprimer"
                              >
                                ✕
                              </button>
                            </div>
                            {task.description && (
                              <p style={{ fontSize: '0.9em', color: '#555', margin: '6px 0' }}>{task.description}</p>
                            )}
                            <small style={{ color: '#888' }}>Par : {task.author || 'Anonyme'}</small>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}
