import { X, AlertTriangle, Lock } from 'lucide-react';
import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';

/**
 * LockPdfModal — modal de verrouillage PDF
 * Fige la version actuelle du PDF (pdf_locked_url)
 * Le formulaire reste éditable, un nouveau PDF peut être généré
 */
export function LockPdfModal({ item, entityName, onClose, onLocked }) {
  const [locking, setLocking] = useState(false);

  const handleLock = async () => {
    if (!item?.pdf_url || !entityName || !item?.id) {
      notify('Aucun PDF à verrouiller.', 'error');
      return;
    }
    setLocking(true);
    try {
      const now = new Date().toISOString();
      const user = await base44.auth.me();
      const currentVersion = item.pdf_version || 1;
      const Entity = base44.entities[entityName];
      const updated = await Entity.update(item.id, {
        pdf_locked: true,
        pdf_locked_at: now,
        pdf_locked_by: user?.full_name || user?.email || 'Utilisateur',
        pdf_locked_url: item.pdf_url,
        pdf_version: currentVersion + 1,
      });
      notify(`PDF v${currentVersion} verrouillé avec succès.`, 'success');
      onLocked?.(updated);
      onClose();
    } catch (e) {
      notify('Erreur lors du verrouillage du PDF.', 'error');
    } finally {
      setLocking(false);
    }
  };

  const titre = item?.titre || item?.numero || 'Document';
  const version = item?.pdf_version || 1;
  const lockedAt = item?.pdf_locked_at ? new Date(item.pdf_locked_at).toLocaleDateString('fr-CA') : new Date().toLocaleDateString('fr-CA');

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-blue-600" />
            <h2 className="font-semibold text-foreground">Verrouiller le PDF</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-medium mb-1">Cette action va archiver la version actuelle du PDF.</p>
              <p>Le formulaire restera modifiable, mais cette version PDF sera conservée et ne pourra plus être modifiée.</p>
            </div>
          </div>

          <div className="text-sm text-muted-foreground space-y-1">
            <p>Document : <span className="font-medium text-foreground">{titre}</span></p>
            <p>Version : <span className="font-medium text-foreground">PDF v{version}</span> · {lockedAt}</p>
          </div>
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-border justify-end">
          <button onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
            Annuler
          </button>
          <button onClick={handleLock} disabled={locking}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium disabled:opacity-50">
            <Lock className="w-4 h-4" />
            {locking ? 'Verrouillage…' : 'Verrouiller PDF'}
          </button>
        </div>
      </div>
    </div>
  );
}