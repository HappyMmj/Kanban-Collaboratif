import { useState } from 'react';
import { X } from 'lucide-react';
import api from '../services/api';

export default function CreateProjectModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { data } = await api.post('/projects', { name, description });
      onCreated(data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de créer le projet.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-20 bg-black/50 backdrop-blur-xs flex items-center justify-center bg-[#1b1735]/40 p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="create-project-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-[#6347d1]">Nouvel espace de travail</p>
            <h2 id="create-project-title" className="mt-1 text-2xl font-bold text-[#2b235a]">Créer un projet</h2>
          </div>
          <button type="button" aria-label="Fermer" onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="project-name" className="mb-1.5 block text-sm font-semibold text-gray-800">Nom du projet</label>
            <input
              id="project-name"
              autoFocus
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex. Refonte du site"
              className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm outline-none transition focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20"
            />
          </div>
          <div>
            <label htmlFor="project-description" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Description <span className="font-normal text-gray-400">(facultatif)</span>
            </label>
            <textarea
              id="project-description"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Quel est l’objectif de ce projet ?"
              className="w-full resize-y rounded-lg border border-gray-300 px-3.5 py-3 text-sm outline-none transition focus:border-[#6347d1] focus:ring-2 focus:ring-[#6347d1]/20"
            />
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Annuler</button>
            <button type="submit" disabled={saving || !name.trim()} className="rounded-lg bg-[#6347d1] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5238b8] disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? 'Création…' : 'Créer le projet'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
