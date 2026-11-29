import { useEffect, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { io } from 'socket.io-client';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import AddTaskModal from '../components/AddTaskModal';
import {Trash } from 'lucide-react'

const COLUMNS = {
  TODO: { title: ' À faire', badge: 'bg-gray-200 text-gray-700' },
  IN_PROGRESS: { title: ' En cours', badge: 'bg-amber-100 text-amber-800' },
  DONE: { title: ' Terminé', badge: 'bg-emerald-100 text-emerald-800' }
};

export default function BoardPage() {
  const { user, logoutUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [socket, setSocket] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [filter, setFilter] = useState('ALL');

  const fetchTasks = async () => {
    try {
      const res = await api.get('/tasks');
      setTasks(res.data);
    } catch (err) {
      console.error('Erreur chargement tâches:', err);
    }
  };

  useEffect(() => {
    fetchTasks();
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);
    newSocket.on('board_updated', () => fetchTasks());
    return () => newSocket.disconnect();
  }, []);

  const handleAddTask = async (taskData) => {
    try {
      await api.post('/tasks', taskData);
      await fetchTasks();
      socket?.emit('sync_board');
    } catch (err) {
      console.error('Erreur ajout tâche:', err);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await api.delete(`/tasks/${id}`);
      await fetchTasks();
      socket?.emit('sync_board');
    } catch (err) {
      console.error('Erreur suppression tâche:', err);
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const newStatus = destination.droppableId;
    const taskId = Number(draggableId);

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: newStatus, position: destination.index } : t
      )
    );

    try {
      await api.put(`/tasks/${taskId}`, { status: newStatus, position: destination.index });
      await fetchTasks();
      socket?.emit('sync_board');
    } catch (err) {
      console.error('Erreur déplacement tâche:', err);
    }
  };

  const displayedTasks =
    filter === 'MINE' ? tasks.filter((t) => t.user_id === user?.id) : tasks;

  return (
    <div className="flex h-screen bg-[#f4f5f9] font-sans overflow-hidden">
      <Sidebar
        filter={filter}
        setFilter={setFilter}
        tasks={tasks}
        onLogout={logoutUser}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={user} onOpenModal={() => setIsModalOpen(true)} />

        <main className="flex-1 p-6 overflow-x-auto overflow-y-auto">
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid grid-cols-3 gap-1 md:gap-4 md:grid-cols-3 items-start min-w-[150px]">
              {Object.entries(COLUMNS).map(([statusKey, col]) => {
                const colTasks = displayedTasks.filter((t) => t.status === statusKey);

                return (
                  <Droppable key={statusKey} droppableId={statusKey}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className="bg-white/80 border border-gray-200/80 rounded-xl p-4 flex flex-col min-h-[140px] transition-all"
                      >
                        <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
                          <h3 className="font-bold text-gray-800 text-sm">
                            {col.title}
                          </h3>
                          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${col.badge}`}>
                            {colTasks.length}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {colTasks.map((task, index) => (
                            <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  className={`bg-white p-4 rounded-xl border transition ${
                                    snapshot.isDragging
                                      ? 'border-[#6347d1] shadow-lg ring-2 ring-[#6347d1]/20'
                                      : 'border-gray-200 shadow-xs hover:border-gray-300'
                                  }`}
                                >
                                  <div className="flex justify-between items-center gap-2">
                                    <h4 className="font-bold text-gray-900 text-sm">
                                      {task.title}
                                    </h4>
                                    <button
                                      onClick={() => handleDeleteTask(task.id)}
                                      className="text-gray-400  hover:text-red-500 text-xs font-bold cursor-pointer"
                                      title="Supprimer"
                                    >
                                      <Trash className='w-5 h-5 shrink-0' />
                                    </button>
                                  </div>
                                  {task.description && (
                                    <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                      {task.description}
                                    </p>
                                  )}
                                  <div className="mt-3 pt-2 border-t border-gray-50 flex items-center justify-between text-[11px] text-gray-400">
                                    <span>Créé par <strong className="text-gray-600">{task.author || 'Anonyme'}</strong></span>
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      </div>
                    )}
                  </Droppable>
                );
              })}
            </div>
          </DragDropContext>
        </main>
      </div>

      <AddTaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onAddTask={handleAddTask}
      />
    </div>
  );
}
