import { useCallback, useEffect, useState } from 'react';
import { Copy, Link2, Plus, X } from 'lucide-react';
import api from '../services/api';

export default function InvitationManager({ projectId, onClose }) {
  const [invitations, setInvitations] = useState([]);
  const [createdInvite, setCreatedInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/projects/${projectId}/invitations`);
      setInvitations(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les liens.');
    } finally { setLoading(false); }
  }, [projectId]);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const createLink = async () => {
    setError('');
    try {
      const { data } = await api.post(`/projects/${projectId}/invitations`);
      setCreatedInvite(data);
      setInvitations((items) => [data, ...items]);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de créer le lien.');
    }
  };

  const revoke = async (id) => {
    setError('');
    try {
      await api.delete(`/projects/${projectId}/invitations/${id}`);
      setInvitations((items) => items.map((invite) => invite.id === id ? { ...invite, status: 'REVOKED' } : invite));
      if (createdInvite?.id === id) setCreatedInvite(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de révoquer le lien.');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(createdInvite.url);
      setCopied(true);
    } catch {
      setError('La copie automatique a échoué. Sélectionnez et copiez le lien dans le champ.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center bg-[#1b1735]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="invite-title" className="w-full max-w-xl rounded-2xl bg-white p-3 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-sm font-semibold text-[#6347d1]">Collaborateurs</p><h2 id="invite-title" className="mt-1 text-2xl font-bold text-[#2b235a]">Inviter des membres</h2><p className="mt-2 text-sm text-gray-500">Chaque lien est utilisable une fois et expire après 7 jours.</p></div>
          <button aria-label="Fermer" onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button>
        </div>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {createdInvite && <div className="mt-5 rounded-xl border border-[#d8d1ff] bg-[#f8f7ff] p-4">
          <p className="mb-2 text-sm font-semibold text-[#2b235a]">Lien prêt à partager</p>
          <div className="flex gap-2"><input readOnly value={createdInvite.url} onFocus={(event) => event.target.select()} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-700" /><button onClick={copyLink} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#6347d1] px-3 py-2 text-xs font-semibold text-white"><Copy size={14} />{copied ? 'Copié' : 'Copier'}</button></div>
          <p className="mt-2 text-xs text-gray-500">Le jeton n’est affiché qu’à sa création. Partage-le maintenant.</p>
        </div>}
        <button onClick={createLink} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6347d1] px-4 py-3 text-sm font-semibold text-white hover:bg-[#5238b8]"><Plus size={17} />Générer un lien d’invitation</button>
        <div className="mt-6 border-t border-gray-100 pt-5">
          <h3 className="text-sm font-bold text-gray-800">Liens existants</h3>
          {loading ? <p className="mt-3 text-sm text-gray-500">Chargement…</p> : invitations.length === 0 ? <p className="mt-3 text-sm text-gray-500">Aucun lien créé.</p> : <ul className="mt-3 max-h-52 space-y-2 overflow-y-auto">
            {invitations.map((invite) => <li key={invite.id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5">
              <div className="min-w-0"><p className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"><Link2 size={14} />Lien #{invite.id} · {invite.status === 'PENDING' && new Date(invite.expires_at) <= new Date() ? 'EXPIRÉ' : invite.status}</p><p className="mt-0.5 text-xs text-gray-500">Expire le {new Date(invite.expires_at).toLocaleDateString()}</p></div>
              {invite.status === 'PENDING' && new Date(invite.expires_at) > new Date() && <button onClick={() => revoke(invite.id)} className="shrink-0 text-xs font-semibold text-red-600 hover:underline">Révoquer</button>}
            </li>)}
          </ul>}
        </div>
      </section>
    </div>
  );
}
