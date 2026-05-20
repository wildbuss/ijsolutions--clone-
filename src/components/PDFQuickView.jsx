import { X, Download, FileText, Eye } from 'lucide-react';
import { useState } from 'react';

export default function PDFQuickView({ url, blob, filename, onClose }) {
  const [showFallback, setShowFallback] = useState(false);
  const viewUrl = blob ? URL.createObjectURL(blob) : url;

  return (
    <div
      className="fixed inset-0 bg-black/75 z-[60] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-xl w-full max-w-5xl flex flex-col shadow-2xl"
        style={{ height: '88vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <p className="text-sm font-semibold truncate text-foreground">{filename}</p>
          <div className="flex gap-2">
            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-muted transition-colors"
            >
              <Eye className="w-4 h-4" /> Plein écran
            </a>
            <a
              href={viewUrl}
              download={filename}
              onClick={e => e.stopPropagation()}
              className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors"
            >
              <Download className="w-4 h-4" /> Télécharger
            </a>
            <button
              onClick={onClose}
              className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewer */}
        <div className="flex-1 overflow-hidden bg-muted/30">
          {!showFallback ? (
            <object
              data={viewUrl + '#toolbar=1&scrollbar=1'}
              type="application/pdf"
              className="w-full h-full"
              onError={() => setShowFallback(true)}
            >
              <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
                <FileText size={48} className="text-muted-foreground" />
                <p className="text-muted-foreground text-center text-sm">Impossible d'afficher le document ici.</p>
                <div className="flex gap-3">
                  <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90"
                  >
                    ↗ Ouvrir dans un nouvel onglet
                  </a>
                  <a
                    href={viewUrl}
                    download={filename}
                    className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-muted"
                  >
                    ⬇ Télécharger
                  </a>
                </div>
              </div>
            </object>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
              <FileText size={48} className="text-muted-foreground" />
              <p className="text-muted-foreground text-center text-sm">Votre navigateur ne supporte pas l'aperçu PDF intégré.</p>
              <div className="flex gap-3">
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90"
                >
                  ↗ Ouvrir dans un nouvel onglet
                </a>
                <a
                  href={viewUrl}
                  download={filename}
                  className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-muted"
                >
                  ⬇ Télécharger
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}