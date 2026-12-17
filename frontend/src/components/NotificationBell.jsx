import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import api from '../services/api';

export default function NotificationBell() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadInvitations = useCallback(async () => {
    try {
      const { data } = await api.get('/invitations/pending');
      setItems(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les invitations.');
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(loadInvitations, 0);
    const refreshId = window.setInterval(loadInvitations, 30000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(refreshId);
    };
  }, [loadInvitations]);

  const respond = async (invitation, action) => {
    setBusyId(invitation.id);
    setError('');
    try {
      const { data } = await api.post(`/invitations/${invitation.id}/${action}`);
      setItems((current) => current.filter((item) => item.id !== invitation.id));
      if (data.status === 'ACCEPTED') {
        setOpen(false);
        navigate(`/projects/${data.project_id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de répondre à cette invitation.');
      loadInvitations();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="relative">
      <button type="button" aria-label={`Notifications, ${items.length} invitation${items.length === 1 ? '' : 's'} en attente`} aria-expanded={open} onClick={() => { setOpen((value) => !value); loadInvitations(); }} className="relative rounded-lg p-2 text-gray-600 transition hover:bg-[#f1efff] hover:text-[#6347d1]">
        <Bell size={20} />
        {items.length > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{items.length > 9 ? '9+' : items.length}</span>}
      </button>
      {open && <>
        <button aria-label="Fermer les notifications" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
        <section aria-label="Invitations reçues" className="absolute right-0 z-40 mt-3 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5">
            <div><h2 className="text-sm font-bold text-[#2b235a]">Notifications</h2><p className="mt-0.5 text-xs text-gray-500">{items.length} invitation{items.length === 1 ? '' : 's'} en attente</p></div>
            <button onClick={loadInvitations} className="text-xs font-semibold text-[#6347d1] hover:underline">Actualiser</button>
          </div>
          {error && <p role="alert" className="mx-4 mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}
          <div className="max-h-[min(65vh,28rem)] overflow-y-auto p-3">
            {items.length === 0 ? <div className="px-3 py-8 text-center text-sm text-gray-500">Aucune invitation en attente.</div> : items.map((invitation) => <article key={invitation.id} className="rounded-xl p-3 hover:bg-gray-50">
              <p className="text-sm leading-5 text-gray-700"><strong className="text-gray-900">{invitation.inviter_name}</strong> vous invite dans <strong className="text-gray-900">{invitation.project_name}</strong>.</p>
              <p className="mt-1 text-xs text-gray-500">Expire le {new Date(invitation.expires_at).toLocaleDateString()}</p>
              <div className="mt-3 flex gap-2">
                <button disabled={busyId === invitation.id} onClick={() => respond(invitation, 'accept')} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#6347d1] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5238b8] disabled:opacity-50"><Check size={14} />Accepter</button>
                <button disabled={busyId === invitation.id} onClick={() => respond(invitation, 'decline')} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-white disabled:opacity-50"><X size={14} />Refuser</button>
              </div>
            </article>)}
          </div>
        </section>
      </>}
    </div>
  );
}
