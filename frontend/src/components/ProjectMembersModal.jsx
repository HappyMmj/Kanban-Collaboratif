import { useState } from 'react';
import { ArrowRightLeft, Crown, Trash2, Users, X } from 'lucide-react';
import api from '../services/api';

export default function ProjectMembersModal({ project, members, currentUserId, onClose, onChanged, onDeleted }) {
  const [transferTo, setTransferTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isOwner = project.owner_id === currentUserId;

  const removeMember = async (member) => {
    if (!window.confirm(`Retirer ${member.username} du projet ? Ses tâches attribuées redeviendront libres.`)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/projects/${project.id}/members/${member.id}`);
      await onChanged();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de retirer ce membre.');
    } finally { setBusy(false); }
  };

  const transferOwnership = async (event) => {
    event.preventDefault();
    if (!transferTo) return;
    const target = members.find((member) => String(member.id) === transferTo);
    if (!window.confirm(`Transférer la propriété du projet à ${target?.username} ? Vous deviendrez membre.`)) return;
    setBusy(true);
    setError('');
    try {
      await api.put(`/projects/${project.id}/owner`, { userId: Number(transferTo) });
      await onChanged();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de transférer le projet.');
    } finally { setBusy(false); }
  };

  const deleteProject = async () => {
    if (!window.confirm(`Supprimer définitivement « ${project.name} » et toutes ses tâches ? Cette action est irréversible.`)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/projects/${project.id}`);
      onDeleted();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de supprimer le projet.');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center bg-[#1b1735]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="members-title" className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-sm font-semibold text-[#6347d1]">{project.name}</p><h2 id="members-title" className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#2b235a]"><Users size={22} />Membres</h2></div>
          <button aria-label="Fermer" onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button>
        </div>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <ul className="mt-6 divide-y divide-gray-100 rounded-xl border border-gray-200">
          {members.map((member) => <li key={member.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-gray-900">{member.username}{member.id === currentUserId ? ' (vous)' : ''}</p><p className="mt-0.5 text-xs text-gray-500">{member.role === 'OWNER' ? 'Propriétaire' : 'Membre'}</p></div>
            <div className="flex items-center gap-2">{member.role === 'OWNER' && <Crown size={17} className="text-amber-500" />}{isOwner && member.role !== 'OWNER' && <button disabled={busy} onClick={() => removeMember(member)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={14} />Retirer</button>}</div>
          </li>)}
        </ul>
        {isOwner && <>
          {members.filter((member) => member.role !== 'OWNER').length > 0 && <form onSubmit={transferOwnership} className="mt-6 rounded-xl border border-gray-200 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-800"><ArrowRightLeft size={16} />Transférer la propriété</h3>
            <p className="mt-1 text-xs leading-5 text-gray-500">Le nouveau propriétaire doit déjà être membre. Vous conserverez un accès membre.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row"><select required value={transferTo} onChange={(event) => setTransferTo(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm"><option value="">Choisir un membre</option>{members.filter((member) => member.role !== 'OWNER').map((member) => <option key={member.id} value={member.id}>{member.username}</option>)}</select><button disabled={busy || !transferTo} className="rounded-lg bg-[#6347d1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5238b8] disabled:opacity-50">Transférer</button></div>
          </form>}
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50/60 p-4">
            <h3 className="text-sm font-bold text-red-800">Zone de suppression</h3>
            <p className="mt-1 text-xs leading-5 text-red-700">La suppression efface le projet, ses tâches, ses invitations et les accès de ses membres.</p>
            <button disabled={busy} onClick={deleteProject} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"><Trash2 size={15} />Supprimer le projet</button>
          </div>
        </>}
      </section>
    </div>
  );
}
