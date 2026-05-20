import { CheckCircle2, Mail, Save } from 'lucide-react';

/**
 * Modale de choix après enregistrement réussi.
 * Props:
 *   open: bool
 *   documentLabel: string (ex. "BT-00001")
 *   onSendEmail: fn → ouvre SharedEmailModal
 *   onSaveOnly: fn  → ferme sans email
 */
export default function PostSaveChoiceModal({ open, documentLabel, onSendEmail, onSaveOnly }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex flex-col items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-green-600" />
          </div>
          <h2 className="font-semibold text-foreground text-center">Formulaire enregistré avec succès</h2>
          {documentLabel && <p className="text-sm text-muted-foreground text-center">{documentLabel}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={onSendEmail}
            className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 transition-colors"
          >
            <Mail className="w-4 h-4" /> Envoyer par courriel
          </button>
          <button
            onClick={onSaveOnly}
            className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg border border-border text-foreground text-sm hover:bg-muted transition-colors"
          >
            <Save className="w-4 h-4" /> Enregistrer seulement
          </button>
        </div>
      </div>
    </div>
  );
}