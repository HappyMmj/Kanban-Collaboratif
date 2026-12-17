import { useCallback, useEffect, useRef, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { io } from 'socket.io-client';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, CircleUserRound, Pencil, Settings2, Trash } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import AddTaskModal from '../components/AddTaskModal';
import InvitationManager from '../components/InvitationManager';
import ProjectMembersModal from '../components/ProjectMembersModal';
import EditTaskModal from '../components/EditTaskModal';

const COLUMNS = {
  TODO: { title: 'À faire', badge: 'bg-gray-200 text-gray-700' },
  IN_PROGRESS: { title: 'En cours', badge: 'bg-amber-100 text-amber-800' },
  DONE: { title: 'Terminé', badge: 'bg-emerald-100 text-emerald-800' },
};

export default function BoardPage() {
  const { projectId } = useParams();
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const socketRef = useRef(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [filter, setFilter] = useState('ALL');
  const isOwner = project?.owner_id === user?.id;

  const fetchBoard = useCallback(async () => {
    try {
      const [projectRes, tasksRes, membersRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/tasks`),
        api.get(`/projects/${projectId}/members`),
      ]);
      setProject(projectRes.data);
      setTasks(tasksRes.data);
      setMembers(membersRes.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger ce projet.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const initialLoad = window.setTimeout(fetchBoard, 0);
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const newSocket = io(socketUrl, { withCredentials: true });
    socketRef.current = newSocket;
    const joinProject = () => newSocket.emit('join_project', { projectId: Number(projectId) }, (result) => {
      if (!result?.ok) setError(result?.message || 'Accès temps réel refusé.');
    });
    newSocket.on('connect', joinProject);
    newSocket.on('connect_error', (socketError) => setError(socketError.message || 'Connexion temps réel refusée.'));
    newSocket.on('board_updated', (event) => {
      if (Number(event?.projectId) === Number(projectId)) fetchBoard();
    });
    newSocket.on('project_access_revoked', (event) => {
      if (Number(event?.projectId) === Number(projectId)) navigate('/projects', { replace: true });
    });
    newSocket.on('project_updated', (event) => {
      if (Number(event?.projectId) === Number(projectId)) fetchBoard();
    });
    if (newSocket.connected) joinProject();
    return () => {
      window.clearTimeout(initialLoad);
      newSocket.emit('leave_project', { projectId: Number(projectId) });
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [fetchBoard, navigate, projectId]);

  const handleAddTask = async (taskData) => {
    try {
      await api.post(`/projects/${projectId}/tasks`, taskData);
      await fetchBoard();
      socketRef.current?.emit('sync_board', { projectId: Number(projectId) });
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la création de la tâche.');
      return false;
    }
  };

  const handleDeleteTask = async (taskId) => {
    const task = tasks.find((item) => item.id === taskId);
    if (!window.confirm(`Supprimer la tâche « ${task?.title || ''} » ?`)) return;
    try {
      await api.delete(`/projects/${projectId}/tasks/${taskId}`);
      await fetchBoard();
      socketRef.current?.emit('sync_board', { projectId: Number(projectId) });
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la suppression de la tâche.');
    }
  };

  const handleTakeTask = async (taskId) => {
    try {
      await api.put(`/projects/${projectId}/tasks/${taskId}`, { assignee_id: user.id });
      await fetchBoard();
      socketRef.current?.emit('sync_board', { projectId: Number(projectId) });
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de prendre cette tâche.');
    }
  };

  const handleSaveTask = async (taskId, changes) => {
    try {
      await api.put(`/projects/${projectId}/tasks/${taskId}`, changes);
      await fetchBoard();
      socketRef.current?.emit('sync_board', { projectId: Number(projectId) });
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Erreur lors de la modification de la tâche.');
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    const taskId = Number(draggableId);
    const previousTasks = tasks;
    const nextStatus = destination.droppableId;
    setTasks((current) => current.map((task) => task.id === taskId
      ? { ...task, status: nextStatus, position: destination.index }
      : task));
    try {
      await api.put(`/projects/${projectId}/tasks/${taskId}`, {
        status: nextStatus,
        position: destination.index,
      });
      await fetchBoard();
      socketRef.current?.emit('sync_board', { projectId: Number(projectId) });
    } catch (err) {
      setTasks(previousTasks);
      setError(err.response?.data?.message || 'Erreur lors du déplacement de la tâche.');
    }
  };

  const displayedTasks = filter === 'MINE'
    ? tasks.filter((task) => task.assignee_id === user?.id)
    : filter === 'CREATED'
      ? tasks.filter((task) => task.created_by === user?.id)
      : tasks;

  if (loading) return <div className="min-h-screen animate-pulse bg-[#f4f5f9]" />;
  if (error && !project) return <main className="min-h-screen bg-[#f6f5fb] p-8"><Link to="/projects" className="text-sm font-semibold text-[#6347d1]">← Mes projets</Link><p role="alert" className="mx-auto mt-8 max-w-2xl rounded-xl bg-red-50 p-5 text-red-700">{error}</p></main>;

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f5f9] font-sans">
      <Sidebar filter={filter} setFilter={setFilter} tasks={tasks} userId={user?.id} onLogout={logoutUser} isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} onOpenModal={() => setIsModalOpen(true)} />
        <main className="flex-1 overflow-y-auto p-5 md:p-7">
          <div className="mx-auto max-w-7xl">
            <Link to="/projects" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#6347d1] hover:underline"><ArrowLeft size={16} />Mes projets</Link>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold text-[#2b235a] md:text-3xl">{project?.name}</h1>
                  {isOwner && <span className="rounded-full bg-[#eeebff] px-2.5 py-1 text-xs font-semibold text-[#6347d1]">Propriétaire</span>}
                </div>
                {project?.description && <p className="mt-1 max-w-2xl text-sm text-gray-500">{project.description}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2"><div className="mr-1 text-sm text-gray-500">{members.length} membre{members.length === 1 ? '' : 's'} · {tasks.length} tâche{tasks.length === 1 ? '' : 's'}</div><button onClick={() => setIsMembersOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><Settings2 size={16} />Membres</button>{isOwner && <button onClick={() => setIsInviteOpen(true)} className="rounded-lg border border-[#d8d1ff] bg-white px-3.5 py-2 text-sm font-semibold text-[#6347d1] hover:bg-[#f8f7ff]">Inviter</button>}</div>
            </div>
            {error && <div role="alert" className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button onClick={() => setError('')} aria-label="Fermer" className="font-bold">×</button></div>}
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="grid min-w-[760px] grid-cols-3 items-start gap-4">
                {Object.entries(COLUMNS).map(([statusKey, column]) => {
                  const columnTasks = displayedTasks.filter((task) => task.status === statusKey);
                  return <Droppable key={statusKey} droppableId={statusKey}>
                    {(provided) => <section ref={provided.innerRef} {...provided.droppableProps} className="flex min-h-52 flex-col rounded-xl border border-gray-200 bg-white/80 p-4">
                      <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
                        <h2 className="text-sm font-bold text-gray-800">{column.title}</h2>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${column.badge}`}>{columnTasks.length}</span>
                      </div>
                      <div className="space-y-3">
                        {columnTasks.length === 0 && <p className="rounded-lg border border-dashed border-gray-200 px-3 py-5 text-center text-xs text-gray-400">Aucune tâche ici pour le moment.</p>}
                        {columnTasks.map((task, index) => <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                          {(dragProvided, snapshot) => <article ref={dragProvided.innerRef} {...dragProvided.draggableProps} {...dragProvided.dragHandleProps} className={`rounded-xl border bg-white p-4 transition ${snapshot.isDragging ? 'border-[#6347d1] shadow-lg ring-2 ring-[#6347d1]/20' : 'border-gray-200 shadow-sm hover:border-gray-300'}`}>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold text-gray-900">{task.title}</h3>
                              <div className="flex shrink-0 items-center gap-1"><button onClick={() => setEditingTask(task)} className="rounded p-1 text-gray-400 hover:bg-[#f1efff] hover:text-[#6347d1]" title="Modifier la tâche" aria-label={`Modifier ${task.title}`}><Pencil size={15} /></button><button onClick={() => handleDeleteTask(task.id)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500" title="Supprimer la tâche" aria-label={`Supprimer ${task.title}`}><Trash size={16} /></button></div>
                            </div>
                            {task.description && <p className="mt-1.5 text-xs leading-relaxed text-gray-500">{task.description}</p>}
                            <div className="mt-3 space-y-2 border-t border-gray-100 pt-2 text-[11px] text-gray-500">
                              <div className="flex items-center gap-1.5"><CircleUserRound size={14} />Créée par <strong className="text-gray-700">{task.author}</strong></div>
                              <div className="flex items-center justify-between gap-2">
                                <span>Responsable : <strong className="text-gray-700">{task.assignee_name || 'Personne'}</strong></span>
                                {!task.assignee_id && <button onClick={() => handleTakeTask(task.id)} className="rounded-md bg-[#eeebff] px-2 py-1 font-semibold text-[#6347d1] hover:bg-[#e1dcff]">Prendre</button>}
                              </div>
                            </div>
                          </article>}
                        </Draggable>)}
                        {provided.placeholder}
                      </div>
                    </section>}
                  </Droppable>;
                })}
              </div>
            </DragDropContext>
          </div>
        </main>
      </div>
      <AddTaskModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onAddTask={handleAddTask} members={members} canAssign={isOwner} />
      {isInviteOpen && <InvitationManager projectId={projectId} onClose={() => setIsInviteOpen(false)} />}
      {isMembersOpen && project && <ProjectMembersModal project={project} members={members} currentUserId={user.id} onClose={() => setIsMembersOpen(false)} onChanged={fetchBoard} onDeleted={() => navigate('/projects', { replace: true })} />}
      {editingTask && <EditTaskModal key={editingTask.id} task={editingTask} members={members} canAssign={isOwner} onClose={() => setEditingTask(null)} onSave={handleSaveTask} />}
    </div>
  );
}
