import { useState } from 'react';

export default function AddTaskModal({ isOpen, onClose, onAddTask, members = [], canAssign = false }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('TODO');
  const [assigneeId, setAssigneeId] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const saved = await onAddTask({ title, description, status, assignee_id: assigneeId || null });
    if (!saved) return;
    setTitle('');
    setDescription('');
    setStatus('TODO');
    setAssigneeId('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-gray-100 p-6 animate-fadeIn">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-[#2b235a]">
            Créer une nouvelle tâche
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Titre de la tâche *
            </label>
            <input
              type="text"
              placeholder="Ex: Concevoir la base SQLite"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20"
            />
          </div>

          {canAssign && <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Responsable <span className="font-normal text-gray-400">(facultatif)</span></label>
            <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#6347d1]">
              <option value="">Aucun responsable</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.username}{member.role === 'OWNER' ? ' (propriétaire)' : ''}</option>)}
            </select>
          </div>}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              placeholder="Détails supplémentaires (optionnel)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Colonne initiale
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#6347d1]"
            >
              <option value="TODO">À faire</option>
              <option value="IN_PROGRESS">En cours</option>
              <option value="DONE">Terminé</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#6347d1] hover:bg-[#5238b8] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              Ajouter la tâche
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
