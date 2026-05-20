import { AlertTriangle } from 'lucide-react';

/**
 * ConfirmDialog — strip HTML robuste via regex (pas de DOM API)
 * Fonctionne dans tous les contextes (SSR, test, browser)
 */
const stripHtml = (html) => {
  if (!html) return '';
  if (typeof html !== 'string') return String(html);
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(p|div|h[1-6]|li|tr|td|th)(\s[^>]*)?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, ' ')
    .trim();
};

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, t }) {
  if (!open) return null;

  const displayMessage = stripHtml(message);
  const displayTitle = stripHtml(title);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-destructive" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">{displayTitle || (t ? t('common.confirm_delete') : 'Confirmer la suppression')}</h3>
            {displayMessage && (
              <p className="text-sm text-muted-foreground mt-1 break-words">
                <span className="font-medium text-foreground">&laquo; {displayMessage} &raquo;</span>
                {' '}&mdash; {t ? t('common.irreversible') : 'cette action est irréversible.'}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 justify-end mt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors"
          >
            {t ? t('common.cancel') : 'Annuler'}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
          >
            {t ? t('common.yes_delete') : 'Supprimer'}
          </button>
        </div>
      </div>
    </div>
  );
}