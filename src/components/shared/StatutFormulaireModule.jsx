import { Info } from 'lucide-react';

const STATUT_OPTIONS = [
  { value: 'brouillon',   label: 'Brouillon',   color: 'bg-gray-100 text-gray-600' },
  { value: 'en_cours',    label: 'En cours',     color: 'bg-blue-100 text-blue-700' },
  { value: 'en_revision', label: 'En révision',  color: 'bg-amber-100 text-amber-700' },
  { value: 'ferme',       label: 'Fermé',        color: 'bg-green-100 text-green-700' },
  { value: 'archive',     label: 'Archivé',      color: 'bg-gray-100 text-gray-500' },
];

/**
 * Module statut du formulaire réutilisable
 * Props: value, onChange
 */
export default function StatutFormulaireModule({ value = 'brouillon', onChange }) {
  const current = STATUT_OPTIONS.find(s => s.value === value);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        {current && (
          <span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${current.color}`}>
            {current.label}
          </span>
        )}
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {STATUT_OPTIONS.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        Ce formulaire sera enregistré dans la base de données et un PDF sera généré automatiquement à la sauvegarde.
      </div>
    </div>
  );
}