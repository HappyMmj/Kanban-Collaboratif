import { StickyNotePlus } from 'lucide-react';
import { Link } from 'react-router';
import NotificationBell from './NotificationBell';

export default function Topbar({ user, onOpenModal }) {
  return (
    <header className="h-16 bg-white border-b border-gray-200 px-6 md:px-8 flex items-center justify-between shrink-0">
      <div>
        <Link to="/projects" className="text-base font-bold text-[#2b235a] md:text-lg">Mes projets</Link>
      </div>

      <div className="flex items-center gap-4">
        <NotificationBell />
        <div className="hidden sm:flex items-center gap-2 bg-gray-50 border border-gray-200 px-3.5 py-1.5 rounded-full text-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-gray-600">
            Connecté : <strong className="text-gray-900">{user?.username}</strong>
          </span>
        </div>

        <button
          onClick={onOpenModal}
          className="px-4 py-2 flex items-center gap-2 rounded-lg bg-[#6347d1] hover:bg-[#5238b8] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
        >
          <StickyNotePlus className = 'w-5 h-5' /> 
          <span>Nouvelle tâche</span>
        </button>
      </div>
    </header>
  );
}
