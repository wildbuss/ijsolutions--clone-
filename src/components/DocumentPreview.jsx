import { useState } from 'react';
import { stripHtml } from '@/lib/utils';
import { X, Download } from 'lucide-react';

export default function DocumentPreview({ doc, onClose }) {
  const [loading, setLoading] = useState(true);

  if (!doc) return null;

  const getViewerUrl = () => {
    if (doc.type === 'PDF') {
      return doc.url;
    } else if (doc.type === 'Excel' || doc.type === 'Word') {
      return `https://docs.google.com/viewer?url=${encodeURIComponent(doc.url)}&embedded=true`;
    }
    return null;
  };

  const viewerUrl = getViewerUrl();

  const handleDownload = () => {
    const ext = doc.type === 'Excel' ? '.xlsx' : doc.type === 'Word' ? '.docx' : '.pdf';
    const a = document.createElement('a');
    a.href = doc.url;
    a.download = `${doc.numero} — ${stripHtml(doc.titre)}${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60">
      <div className="bg-card rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-border flex-shrink-0">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground truncate">{doc.numero} — {stripHtml(doc.titre)}</h3>
            <p className="text-xs text-muted-foreground mt-1">
              {doc.type} · {doc.projet_nom} · {new Date(doc.created_date).toLocaleDateString('fr-CA')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview */}
        <div className="flex-1 overflow-hidden bg-background relative min-h-[500px]">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
                <p className="text-xs text-muted-foreground">Chargement du document…</p>
              </div>
            </div>
          )}
          <iframe
            src={viewerUrl}
            className="w-full h-full border-0"
            onLoad={() => setLoading(false)}
            title={`Preview of ${doc.numero}`}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border flex-shrink-0 gap-3">
          <p className="text-xs text-muted-foreground">
            {doc.is_locked && '🔒 Document signé et verrouillé'}
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleDownload}
              className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Télécharger
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}