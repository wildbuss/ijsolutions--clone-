import { useState } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import TiptapEditor from '../shared/TiptapEditor';

const ETAPES_DEFAUT = ['Ébauche', 'Soumis', 'En révision', 'Approuvé', 'Exécuté'];

const STATUT_ETAPE = {
  en_attente: { label: 'En attente', color: 'bg-gray-100 text-gray-600' },
  en_cours:   { label: 'En cours',   color: 'bg-blue-100 text-blue-700' },
  fait:       { label: 'Fait',       color: 'bg-green-100 text-green-700' },
  refuse:     { label: 'Refusé',     color: 'bg-red-100 text-red-700' },
};

export default function LivrableFluxTravail({ value = {}, onChange, isLocked = false }) {
  const etapes = value.etapes || ETAPES_DEFAUT.map((nom, i) => ({
    id: `e${i}`, nom, statut: i === 0 ? 'en_cours' : 'en_attente', responsable: '', date: '', notes: ''
  }));
  const [newEtape, setNewEtape] = useState('');

  const update = (updated) => onChange({ ...value, etapes: updated });

  const updateEtape = (i, key, val) => {
    const arr = [...etapes];
    arr[i] = { ...arr[i], [key]: val };
    update(arr);
  };

  const addEtape = () => {
    if (!newEtape.trim()) return;
    update([...etapes, { id: `e${Date.now()}`, nom: newEtape.trim(), statut: 'en_attente', responsable: '', date: '', notes: '' }]);
    setNewEtape('');
  };

  const removeEtape = (i) => update(etapes.filter((_, idx) => idx !== i));

  const currentStep = etapes.findLastIndex(e => e.statut === 'fait' || e.statut === 'en_cours');

  return (
    <div className="space-y-4">
      {/* Barre de progression */}
      <div className="flex items-center gap-0 overflow-x-auto pb-1">
        {etapes.map((e, i) => {
          const isDone = e.statut === 'fait';
          const isCurrent = e.statut === 'en_cours';
          return (
            <div key={e.id || i} className="flex items-center gap-0 flex-shrink-0">
              <div className="flex flex-col items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all
                  ${isDone ? 'bg-green-500 border-green-500 text-white' :
                    isCurrent ? 'bg-primary border-primary text-primary-foreground' :
                    'bg-background border-border text-muted-foreground'}`}>
                  {isDone ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span className={`text-xs whitespace-nowrap max-w-20 text-center leading-tight
                  ${isDone ? 'text-green-600 font-medium' : isCurrent ? 'text-primary font-semibold' : 'text-muted-foreground'}`}>
                  {e.nom}
                </span>
              </div>
              {i < etapes.length - 1 && (
                <div className={`h-0.5 w-8 mb-5 flex-shrink-0 transition-colors
                  ${i < currentStep ? 'bg-green-500' : 'bg-border'}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* Étapes en cartes verticales */}
      <div className="space-y-3">
        {etapes.map((e, i) => (
          <div key={e.id || i} className="border border-border rounded-lg overflow-hidden">
            {/* En-tête étape */}
            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/30 border-b border-border">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0
                ${e.statut === 'fait' ? 'bg-green-500 text-white' : e.statut === 'en_cours' ? 'bg-primary text-primary-foreground' : 'bg-border text-muted-foreground'}`}>
                {e.statut === 'fait' ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </div>
              <span className="font-semibold text-sm text-foreground flex-1">{e.nom}</span>
              {!isLocked && (
                <button type="button" onClick={() => removeEtape(i)}
                  className="p-1 rounded hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors flex-shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Champs de l'étape */}
            <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Statut</label>
                {isLocked ? (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_ETAPE[e.statut]?.color || ''}`}>
                    {STATUT_ETAPE[e.statut]?.label || e.statut}
                  </span>
                ) : (
                  <select value={e.statut} onChange={ev => updateEtape(i, 'statut', ev.target.value)}
                    className="w-full px-2 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring">
                    {Object.entries(STATUT_ETAPE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Responsable</label>
                {isLocked ? (
                  <span className="text-sm text-foreground">{e.responsable || '—'}</span>
                ) : (
                  <input value={e.responsable || ''} onChange={ev => updateEtape(i, 'responsable', ev.target.value)}
                    placeholder="Nom…"
                    className="w-full px-2 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring" />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
                {isLocked ? (
                  <span className="text-sm text-foreground">{e.date || '—'}</span>
                ) : (
                  <input type="date" value={e.date || ''} onChange={ev => updateEtape(i, 'date', ev.target.value)}
                    className="w-full px-2 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring" />
                )}
              </div>
            </div>

            {/* Notes avec éditeur riche */}
            <div className="px-4 pb-3">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Notes</label>
              {isLocked ? (
                <div className="prose prose-sm max-w-none text-sm text-muted-foreground px-2 py-1.5 rounded-lg bg-muted/30 min-h-8"
                  dangerouslySetInnerHTML={{ __html: e.notes || '<span class="italic">—</span>' }} />
              ) : (
                <TiptapEditor
                  value={e.notes || ''}
                  onChange={v => updateEtape(i, 'notes', v)}
                  rows={2}
                  placeholder="Notes sur cette étape…"
                />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Ajouter étape */}
      {!isLocked && (
        <div className="flex gap-2">
          <input value={newEtape} onChange={e => setNewEtape(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addEtape())}
            placeholder="Nouvelle étape…"
            className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
          <button type="button" onClick={addEtape}
            className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
            <Plus className="w-3 h-3" /> Ajouter
          </button>
        </div>
      )}
    </div>
  );
}