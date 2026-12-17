import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Check, Clock3, FolderKanban, Link2, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const statusText = {
  ACCEPTED: 'Cette invitation a déjà été acceptée.',
  DECLINED: 'Cette invitation a été refusée.',
  REVOKED: 'Ce lien a été révoqué par le propriétaire.',
  EXPIRED: 'Ce lien d’invitation a expiré.',
};

export default function InvitationPage() {
  const { token } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const returnTo = `/invitations/${token}`;
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(`/invitations/${token}`)
      .then(({ data }) => { if (active) setInvitation(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Impossible de vérifier cette invitation.'); });
    return () => { active = false; };
  }, [token]);

  const respond = async (response) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/invitations/${token}/respond`, { response });
      if (data.status === 'ACCEPTED') navigate(`/projects/${data.project_id}`, { replace: true });
      else navigate('/projects', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible d’enregistrer votre réponse.');
      setBusy(false);
    }
  };

  const needsAuth = !user;
  const alreadyResponded = invitation?.response && invitation.response !== 'PENDING' ? invitation.response : null;
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f5fb] px-4 py-10 font-sans">
      <section className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">
        <Link to="/" className="text-xl font-extrabold tracking-tight text-[#2b235a]">Kanban<span className="text-[#6347d1]">Sync</span></Link>
        {error && <div role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {invitation ? <>
          <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-xl bg-[#eeebff] text-[#6347d1]"><FolderKanban size={24} /></div>
          <p className="mt-6 text-sm font-semibold text-[#6347d1]">Invitation à collaborer</p>
          <h1 className="mt-1 text-2xl font-bold text-[#2b235a]">{invitation.project_name}</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600"><strong className="text-gray-900">{invitation.inviter_name}</strong> vous invite à rejoindre ce projet.</p>
          <p className="mt-4 inline-flex items-center gap-2 text-xs text-gray-500"><Clock3 size={15} />Expire le {new Date(invitation.expires_at).toLocaleString()}</p>
          {alreadyResponded ? <div className="mt-7 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">{alreadyResponded === 'ACCEPTED' ? 'Vous avez accepté cette invitation.' : 'Vous avez refusé cette invitation.'}</div>
            : !invitation.available ? <div className="mt-7 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">{statusText[invitation.status] || 'Ce lien n’est plus disponible.'}</div>
              : invitation.is_member ? <div className="mt-7 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">Vous avez déjà accès à ce projet.</div>
              : needsAuth ? <div className="mt-7 rounded-xl bg-[#f6f5fb] p-4 text-sm text-gray-600">Connectez-vous ou créez un compte pour accepter ou refuser cette invitation.</div>
                : <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <button disabled={busy} onClick={() => respond('accept')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#6347d1] px-4 py-3 text-sm font-semibold text-white hover:bg-[#5238b8] disabled:opacity-50"><Check size={17} />Accepter</button>
                  <button disabled={busy} onClick={() => respond('decline')} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"><X size={17} />Refuser</button>
                </div>}
          {needsAuth && invitation.available && <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`} className="flex-1 rounded-lg bg-[#6347d1] px-4 py-3 text-center text-sm font-semibold text-white hover:bg-[#5238b8]">Se connecter</Link>
            <Link to={`/register?returnTo=${encodeURIComponent(returnTo)}`} className="flex-1 rounded-lg border border-[#d8d1ff] px-4 py-3 text-center text-sm font-semibold text-[#6347d1] hover:bg-[#f6f5ff]"><Link2 className="mr-1 inline" size={15} />Créer un compte</Link>
          </div>}
        </> : !error ? <div className="mt-8 h-40 animate-pulse rounded-xl bg-gray-100" /> : null}
        <Link to="/projects" className="mt-8 inline-block text-sm font-semibold text-[#6347d1] hover:underline">Retour à Mes projets</Link>
      </section>
    </main>
  );
}
