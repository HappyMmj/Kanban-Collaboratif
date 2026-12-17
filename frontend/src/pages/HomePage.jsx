import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ArrowLeftRight , UserGroup, Zap } from 'lucide-react';
import kanbanPreview from '../assets/capture/tableau_kanban_v2.png';

export default function HomePage() {
  const { user, logoutUser } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9ff] text-[#2b235a]">
      <header className="sticky top-0 w-full z-10 py-5 bg-white px-10 md:px-[10%] flex items-center justify-between border-b border-gray-300">
        <Link to="/" className="text-3xl font-extrabold tracking-tight flex items-center gap-0.5">
          <span className="text-[#2b235a]">Kanban</span>
          <span className="text-[#6347d1]">Sync</span>
        </Link>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <span className="text-sm text-gray-600 hidden sm:inline">
                Connecté : <strong className="text-[#2b235a]">{user.username}</strong>
              </span>
              <Link
                to="/projects"
                className="px-5 py-2.5 rounded-xl bg-[#6347d1] text-white text-sm font-semibold hover:bg-[#5238b8] transition"
              >
                Mon Tableau
              </Link>
              <button
                onClick={logoutUser}
                className="px-4 py-2.5 rounded-xl border border-red-200 text-red-600 text-sm font-semibold hover:bg-red-50 transition cursor-pointer"
              >
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-6 py-2.5 rounded-xl border border-[#6347d1]/30 text-[#6347d1] text-sm font-semibold hover:bg-[#6347d1] hover:text-white transition"
              >
                Se connecter
              </Link>
              <Link
                to="/register"
                className="px-6 py-2.5 rounded-xl bg-[#6347d1] text-white text-sm font-bold hover:bg-[#5238b8] transition"
              >
                S'inscrire
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-between">
        <section className="px-6 md:px-[13%] pt-14 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Colonne gauche */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 bg-[#ebe7fc] text-[#6347d1] text-xs font-semibold px-4 py-1.5 rounded-full mb-6">
              <span className="w-2 h-2 rounded-full bg-[#6347d1]"></span>
              Gestion de projet agile &amp; temps réel
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-[#2b235a] leading-tight mb-5">
              Organisez vos tâches en équipe,{' '}
              <span className="text-[#6347d1]">en temps réel !</span>
            </h1>

            <p className="text-base text-gray-600 leading-relaxed mb-8">
              Collaborez instantanément sur vos projets avec un tableau Kanban intuitif, le glisser-déposer et la synchronisation multi-utilisateurs.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              {user ? (
                <Link
                  to="/projects"
                  className="px-7 py-3.5 rounded-xl bg-[#6347d1] text-white text-sm font-bold shadow-md hover:bg-[#5238b8] transition"
                >
                  Accéder à Mes projets →
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="px-7 py-3.5 rounded-xl bg-[#6347d1] text-white text-sm font-bold shadow-md hover:bg-[#5238b8] transition"
                  >
                    Démarrer la démo →
                  </Link>
                  <Link
                    to="/register"
                    className="px-7 py-3.5 rounded-xl bg-white border border-gray-200 text-[#2b235a] text-sm font-semibold hover:border-[#6347d1] hover:text-[#6347d1] transition"
                  >
                    Créer un compte
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                <span className="w-7 h-7 rounded-full bg-[#d8d0fa] border-2 border-white flex items-center justify-center text-[10px] font-bold text-[#6347d1]">H</span>
                <span className="w-7 h-7 rounded-full bg-emerald-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-emerald-700">A</span>
                <span className="w-7 h-7 rounded-full bg-amber-100 border-2 border-white flex items-center justify-center text-[10px] font-bold text-amber-700">B</span>
              </div>
              <span className="text-xs font-medium text-gray-500">
                Synchronisé via <strong className="text-[#4a4275]">Socket.io &amp; SQLite</strong>
              </span>
            </div>
          </div>

          {/* Colonne droite */}
          <div className="lg:col-span-7 relative">
            <div className="absolute -inset-3 bg-[#6347d1]/15 rounded-3xl blur-2xl -z-10"></div>
            <div className="bg-white p-2 rounded-2xl border border-purple-100 shadow-[0_20px_50px_rgba(99,71,209,0.15)]">
              <img
                src={kanbanPreview}
                alt="Aperçu de l'interface KanbanSync"
                className="w-full h-auto rounded-xl object-cover"
              />
            </div>
          </div>
        </section>

        <section className="px-6 md:px-[10%] pb-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[#ebe7fc] text-[#6347d1] flex items-center justify-center font-bold mb-4">
              <ArrowLeftRight />
            </div>
            <h3 className="text-base font-bold text-[#2b235a] mb-2">Glisser-déposer fluide</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Déplacez vos cartes d'une colonne à l'autre pour mettre à jour l'avancement en un geste.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[#ebe7fc] text-[#6347d1] flex items-center justify-center font-bold mb-4">
              <Zap />
            </div>
            
            <h3 className="text-base font-bold text-[#2b235a] mb-2">Temps réel multi-onglets</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Chaque modification est diffusée instantanément aux membres connectés sans recharger.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[#ebe7fc] text-[#6347d1] flex items-center justify-center font-bold mb-4">
              <UserGroup />
            </div>
            
            <h3 className="text-base font-bold text-[#2b235a] mb-2">Gestion d'équipe</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Créez plusieurs projets, invitez vos collaborateurs et assignez chaque tâche.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full bg-white border-t border-gray-100 py-6 px-6 md:px-[10%]">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <div>
            <span className="font-extrabold text-[#2b235a]">
              Kanban<span className="text-[#6347d1]">Sync</span>
            </span>{' '}
            • Projet Académique 2026
          </div>

          <div className="text-xs font-medium text-[#4a4275] bg-[#ebe7fc]/70 px-3 py-1.5 rounded-full">
            React • Node.js • Express • SQLite • Socket.io
          </div>
        </div>
      </footer>
    </div>
  );
}
