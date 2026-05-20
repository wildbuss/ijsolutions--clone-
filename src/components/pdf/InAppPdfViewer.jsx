import { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { downloadPdf, buildPdfFilename } from '../../utils/pdfUtils';

/**
 * InAppPdfViewer — visionneur PDF intégré universel
 * Remplace l'ouverture dans un nouvel onglet.
 * Usage:
 *   <InAppPdfViewer url={pdfUrl} item={item} onClose={() => setViewer(null)} />
 */
export function InAppPdfViewer({ url, item, filename, onClose }) {
  const [page, setPage] = useState(1);
  const stripHtml = (html) => {
    if (!html) return '';
    return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
               .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();
  };
  const title = item ? (
    [item.numero, stripHtml(item.titre || item.nom || '')].filter(Boolean).join(' — ')
  ) : (filename || 'Document PDF');

  const effectiveFilename = filename || (item ? buildPdfFilename(item) : 'document.pdf');
  const iframeUrl = url ? `${url}#toolbar=1&view=FitH&page=${page}` : null;

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!url) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-2 md:p-4"
      onClick={onClose}>
      <div
        className="bg-card rounded-xl w-full max-w-5xl flex flex-col shadow-2xl"
        style={{ height: '92vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border flex-shrink-0">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{title}</p>
            {item?.projet_nom && (
              <p className="text-xs text-muted-foreground truncate">{item.projet_nom}</p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="Ouvrir dans un nouvel onglet"
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            {/* Bouton Télécharger retiré — utiliser l'icône de téléchargement du navigateur */}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PDF iframe */}
        <div className="flex-1 overflow-hidden bg-gray-800 relative">
          {iframeUrl ? (
            <iframe
              src={iframeUrl}
              className="w-full h-full border-0"
              title={title}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
              <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                <polyline points="14,2 14,8 20,8"/>
              </svg>
              <p className="text-sm">Aucun document disponible</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Hook pour gérer le visionneur PDF intégré
 * Usage:
 *   const { viewerState, openViewer, closeViewer, ViewerComponent } = usePdfViewer();
 *   openViewer(pdfUrl, item);
 *   return <>{ViewerComponent}</>;
 */
export function usePdfViewer() {
  const [viewerState, setViewerState] = useState(null);

  const openViewer = (url, item = null, filename = null) => {
    if (!url) return;
    setViewerState({ url, item, filename });
  };

  const closeViewer = () => setViewerState(null);

  const ViewerComponent = viewerState ? (
    <InAppPdfViewer
      url={viewerState.url}
      item={viewerState.item}
      filename={viewerState.filename}
      onClose={closeViewer}
    />
  ) : null;

  return { viewerState, openViewer, closeViewer, ViewerComponent };
}