import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { io } from 'socket.io-client';
import { ArrowRight, FolderKanban, LogOut, Plus, Users } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/NotificationBell';
import CreateProjectModal from '../components/CreateProjectModal';

export default function ProjectsPage() {
  const { user, logoutUser } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const loadProjects = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/projects');
      setProjects(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les projets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadProjects, 0);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined;
    const socket = io(socketUrl, { withCredentials: true });
    socket.on('project_members_updated', () => loadProjects());
    return () => socket.disconnect();
  }, [loadProjects]);

  const addProject = (project) => setProjects((current) => [project, ...current]);

  return (
    <div className="min-h-screen bg-[#f6f5fb] font-sans text-[#2b235a]">
      <header className="sticky top-0 w-full z-10 py-5 bg-white px-10 md:px-[10%] flex items-center justify-between border-b border-gray-200">
          <Link to="/" className="text-3xl font-extrabold tracking-tight flex items-center gap-0.5">
            <span className="text-[#2b235a]">Kanban</span>
            <span className="text-[#6347d1]">Sync</span>
          </Link>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="hidden text-sm text-gray-600 sm:inline">Connecté : <strong className="text-gray-900">{user?.username}</strong></span>
            <button onClick={logoutUser} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"><LogOut size={17} /><span className="hidden sm:inline">Déconnexion</span></button>
          </div>
        
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-9 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-sm font-semibold text-[#6347d1]">Votre espace de travail</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mes projets</h1>
            <p className="mt-2 max-w-xl text-gray-600">Retrouvez les projets que vous gérez ou que votre équipe a partagés avec vous.</p>
          </div>
          <button 
            onClick={() => setShowCreate(true)} 
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6347d1] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5238b8]">
            <Plus size={19} 
            />
              Créer un projet
          </button>
        </div>

        {error && <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error} <button onClick={loadProjects} className="ml-2 font-bold underline">Réessayer</button></div>}

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl border border-gray-200 bg-white" />)}</div>
        ) : projects.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-[#c9c2ef] bg-white px-6 py-16 text-center sm:py-20">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eeebff] text-[#6347d1]"><FolderKanban size={28} /></div>
            <h2 className="text-xl font-bold">Aucun projet pour le moment</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">Créez votre premier projet pour organiser les tâches et inviter votre équipe ensuite.</p>
            <button onClick={() => setShowCreate(true)} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#6347d1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5238b8]"><Plus size={17} />Créer mon premier projet</button>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project, index) => (
              <Link key={project.id} to={`/projects/${project.id}`} className="group flex min-h-56 flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#c9c2ef] hover:shadow-md">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${['bg-[#eeebff] text-[#6347d1]', 'bg-sky-50 text-sky-700', 'bg-emerald-50 text-emerald-700'][index % 3]}`}><FolderKanban size={22} /></div>
                  <span className="rounded-full bg-[#eeebff] px-2.5 py-1 text-xs font-semibold text-[#6347d1]">{project.owner_id === user?.id ? 'Propriétaire' : 'Membre'}</span>
                </div>
                <h2 className="text-lg font-bold text-gray-900 group-hover:text-[#6347d1]">{project.name}</h2>
                <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-gray-500">{project.description || 'Aucune description pour ce projet.'}</p>
                <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1.5"><Users size={15} />{project.member_count} membre{project.member_count === 1 ? '' : 's'}</span>
                  <span>{project.task_count} tâche{project.task_count === 1 ? '' : 's'}</span>
                  <ArrowRight size={17} className="text-[#6347d1] transition group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} onCreated={addProject} />}
    </div>
  );
}
