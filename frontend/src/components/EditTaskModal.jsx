import { useState } from 'react';
import { X } from 'lucide-react';

export default function EditTaskModal({ task, members, canAssign, onClose, onSave }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [assigneeId, setAssigneeId] = useState(task.assignee_id ? String(task.assignee_id) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const changes = { title, description };
      if (canAssign) changes.assignee_id = assigneeId || null;
      await onSave(task.id, changes);
      onClose();
    } catch (err) {
      setError(err.message || 'Impossible de modifier cette tâche.');
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center bg-[#1b1735]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="edit-task-title" className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between"><div><p className="text-sm font-semibold text-[#6347d1]">Tâche du projet</p><h2 id="edit-task-title" className="mt-1 text-2xl font-bold text-[#2b235a]">Modifier la tâche</h2></div><button aria-label="Fermer" onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button></div>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-1 text-sm text-red-700">{error}</p>}
        <form onSubmit={submit} className="space-y-4">
          <div><label htmlFor="edit-task-title-input" className="mb-1.5 block text-sm font-semibold text-gray-800">Titre</label><input id="edit-task-title-input" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20" /></div>
          <div><label htmlFor="edit-task-description" className="mb-1.5 block text-sm font-semibold text-gray-800">Description</label><textarea id="edit-task-description" maxLength={5000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full resize-y rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20" /></div>
          {canAssign ? <div><label htmlFor="edit-task-assignee" className="mb-1.5 block text-sm font-semibold text-gray-800">Responsable</label><select id="edit-task-assignee" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm"><option value="">Aucun responsable</option>{members.map((member) => <option key={member.id} value={member.id}>{member.username}{member.role === 'OWNER' ? ' (propriétaire)' : ''}</option>)}</select></div> : <p className="text-xs text-gray-500">Responsable : {task.assignee_name || 'Personne'} (attribution gérée par le propriétaire)</p>}
          <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Annuler</button><button disabled={busy || !title.trim()} className="rounded-lg bg-[#6347d1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5238b8] disabled:opacity-50">{busy ? 'Enregistrement…' : 'Enregistrer'}</button></div>
        </form>
      </section>
    </div>
  );
}
