import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user, logoutUser } = useAuth();

  return (
    <div className="min-h-screen flex flex-col  ">
      <header className="m-0 py-7 bg-white px-5 md:px-[12%] flex items-center justify-between border-b border-gray-100">
        <Link to="/" className="text-4xl font-extrabold tracking-tight flex items-center gap-1">
          <span>Kanban</span>
          <span className="text-primary">Sync</span>
        </Link>

        {/* Boutons d'action à droite */}
        <div className="flex items-center gap-5">
          {user ? (
            <>
              <span className="text-sm text-gray-600 hidden sm:inline">
                Connecté : <strong className="text-[#2b235a]">{user.username}</strong>
              </span>
              <Link
                to="/projects"
                className="px-5 py-2 rounded-md bg-[#6347d1] text-white text-sm font-semibold hover:bg-[#5238b8] transition"
              >
                Mon Tableau
              </Link>
              <button
                onClick={logoutUser}
                className="px-4 py-2 rounded-md border border-red-300 text-red-600 text-sm font-semibold hover:bg-red-50 transition cursor-pointer"
              >
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-10 py-2 flex items-center rounded-xl border-2 border-primary text-primary text-base font-semibold hover:bg-primary text- transition"
              >
                Se connecter
              </Link>
              <Link
                to="/register"
                className="px-10 py-2 rounded-md bg-primary text-white text-base font-bold hover:bg-[#5238b8] transition"
              >
                S'inscrire
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Section Hero */}
      <main className="flex-1 bg-[#e6e3fc] flex flex-col items-center text-center px-0 md:px-[12%] ">
        <p className="text-xs md:text-base text-primary text-[#4a4275] mt-15 mb-10 font-medium">
          Gestion de projet agile &gt; Collaboration et synchronisation temps réel
        </p>
        <h1 className="text-4xl md:text-8xl font-bold text-[#6347d1] max-w-6xl leading-tight mb-5 leading-[1.1]">
          Organisez vos tâches en équipe, en temps réel !
        </h1>
        <p className="text-lg md:text-lg font-bold text-[#2b235a] mb-6">
          Projet Full-Stack • React, Node.js, SQLite &amp; Socket.io
        </p>
        <span className="inline-block bg-[#b8b0f0] text-white text-xs font-semibold px-6 py-1.5 rounded-full mb-6">
          Glisser-déposer &amp; Multi-utilisateurs
        </span>
        <div className="flex flex-wrap items-center justify-center gap-4 mb-6">
          {user ? (
            <Link
              to="/projects"
              className="px-8 py-3.5 rounded-lg bg-[#6347d1] text-white font-bold shadow-md hover:bg-[#5238b8] transition"
            >
              Accéder à Mes projets →
            </Link>
          ) : (
            <Link
              to="/login"
              className="px-8 py-3.5 rounded-lg bg-[#6347d1] text-white font-bold shadow-md hover:bg-[#5238b8] transition"
            >
              Démarrer la démonstration →
            </Link>
          )}
        </div>
      </main>

            {/* Pied de page (Footer) */}
      <footer className="w-full bg-white border-t border-gray-100 py-6 px-6 md:px-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#2b235a]">
              Kanban<span className="text-[#6347d1]">Sync</span>
            </span>
            <span>• Projet Académique 2026</span>
          </div>

          <div className="text-xs font-medium text-[#4a4275] bg-[#e6e3fc]/60 px-3 py-1.5 rounded-full">
            React • Node.js • Express • SQLite • Socket.io
          </div>

          <div className="flex items-center gap-5 font-medium">
            <Link to="/login" className="hover:text-[#6347d1] transition">
              Connexion
            </Link>
            <Link to="/register" className="hover:text-[#6347d1] transition">
              Inscription
            </Link>
            <Link to="/board" className="hover:text-[#6347d1] transition">
              Tableau
            </Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
