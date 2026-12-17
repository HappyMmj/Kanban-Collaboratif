import { Link } from 'react-router';
import { LayoutDashboard, ListCheck, LogOut, Menu, UserCheck } from 'lucide-react';

export default function Sidebar({ filter, setFilter, tasks, userId, onLogout, isCollapsed, setIsCollapsed }) {
  const todoCount = tasks.filter((t) => t.status === 'TODO').length;
  const progressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const doneCount = tasks.filter((t) => t.status === 'DONE').length;
  const assignedCount = tasks.filter((task) => task.assignee_id === userId).length;
  const createdCount = tasks.filter((task) => task.created_by === userId).length;

  return (
    <aside
      className={`${
        isCollapsed ? 'w-20' : 'w-64'
      } bg-white border-r border-gray-200 flex flex-col justify-between p-4 transition-all duration-300 ease-in-out shrink-0`}
    >
      <div>
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} mb-8 px-1`}>
          {!isCollapsed && (
            <Link to="/" className="text-2xl font-extrabold tracking-tight text-[#2b235a] flex items-center gap-1 truncate">
              <span>Kanban</span>
              <span className="text-[#6347d1]">Sync</span>
            </Link>
          )}

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-2 rounded-lg text-gray-600 hover:bg-[#e6e3fc] hover:text-[#6347d1] transition cursor-pointer"
            title={isCollapsed ? 'Agrandir le menu' : 'Réduire le menu'}
          >
            <Menu />
          </button>
        </div>

        {/* Navigation / Filtres */}
        {!isCollapsed && (
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 px-3 mb-2">
            Vues du tableau
          </p>
        )}
        <nav className="space-y-1.5 mb-8">
          <button
            onClick={() => setFilter('ALL')}
            title="Toutes les tâches"
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-0' : 'px-3 gap-2.5'
            } py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
              filter === 'ALL'
                ? 'bg-[#e6e3fc] text-[#6347d1]'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <LayoutDashboard className='w-5 h-5 shrink-0' />
            {!isCollapsed && <span className="truncate">Toutes les tâches ({tasks.length})</span>}
          </button>

          <button
            onClick={() => setFilter('MINE')}
            title="Mes tâches — celles dont je suis responsable"
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-0' : 'px-3 gap-2.5'
            } py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
              filter === 'MINE'
                ? 'bg-[#e6e3fc] text-[#6347d1]'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <UserCheck className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate">Mes tâches ({assignedCount})</span>}
          </button>

          <button
            onClick={() => setFilter('CREATED')}
            title="Tâches créées par moi"
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-0' : 'px-3 gap-2.5'
            } py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
              filter === 'CREATED'
                ? 'bg-[#e6e3fc] text-[#6347d1]'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <ListCheck className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate">Créées par moi ({createdCount})</span>}
          </button>
        </nav>

        {/* Statistiques rapides (masquées quand réduit) */}
        {!isCollapsed && (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400 px-3 mb-3">
              Avancement
            </p>
            <div className="bg-gray-50 rounded-xl p-3.5 space-y-2 text-xs font-medium text-gray-600 border border-gray-100">
              <div className="flex justify-between">
                <span>À faire</span>
                <span className="font-bold text-gray-900">{todoCount}</span>
              </div>
              <div className="flex justify-between">
                <span>En cours</span>
                <span className="font-bold text-amber-600">{progressCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Terminé</span>
                <span className="font-bold text-emerald-600">{doneCount}</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bouton Déconnexion tout en bas */}
      <button
        onClick={onLogout}
        title="Déconnexion"
        className="w-full py-2.5 px-3 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white font-semibold text-sm transition cursor-pointer flex items-center justify-start gap-2"
      >
        <LogOut className='w-5 h-5 shrink-0' />
        {!isCollapsed && <span>Déconnexion</span>}
      </button>
    </aside>
  );
}
