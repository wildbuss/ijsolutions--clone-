import { Lock } from 'lucide-react';

/**
 * LockBanner — Bannière affichée sur tout formulaire verrouillé
 * Props: locked_at, locked_by
 */
export default function LockBanner({ locked_at, locked_by }) {
  const dateStr = locked_at
    ? new Date(locked_at).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 mb-4">
      <Lock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-amber-800 text-sm">Formulaire verrouillé</p>
        <p className="text-xs text-amber-700 mt-0.5">
          Signé le {dateStr}{locked_by ? ` par ${locked_by}` : ''}.{' '}
          <span className="font-medium">Aucune modification possible.</span>
        </p>
      </div>
    </div>
  );
}