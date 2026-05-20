import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { openDocumentPdf } from '../../lib/pdfViewHelper';
import { downloadPdf, buildPdfFilename } from '../../utils/pdfUtils';
import { InAppPdfViewer } from './InAppPdfViewer';

/**
 * CardIconBar — icônes uniformes sur toutes les cards.
 * Règle absolue : type="button" sur chaque bouton.
 *
 * ICÔNE VIEW:
 *   - Si onView fourni par le parent → délègue au parent (qui gère son propre setPdfViewer)
 *   - Sinon → openDocumentPdf avec viewer inline intégré dans CardIconBar
 */
export function CardIconBar({
  item,
  onView,
  onEdit,
  onDelete,
  onEmail,
  onSign,
  onLockSig,
  onLockPdf,
  entityName,
  onRefresh,
  currentUser,
  size = 14,
}) {
  const [pdfViewer,  setPdfViewer]  = useState(null);  // { url, item }
  const [confirmDel, setConfirmDel] = useState(false);
  const [viewing,    setViewing]    = useState(false);

  const hasPdf = !!(item?.pdf_url || item?.pdfUrl || item?.pdf);
  const pdfUrl = item?.pdf_url || item?.pdfUrl || item?.pdf || '';
  const S   = item?.is_locked === true || item?.signature_locked === true;
  const P   = item?.pdf_locked === true;
  const SBy = item?.locked_by || item?.signature_locked_by_name || '';
  const SAt = (item?.locked_at || item?.signature_locked_at)
    ? new Date(item?.locked_at || item?.signature_locked_at).toLocaleDateString('fr-CA') : '';
  const PBy = item?.pdf_locked_by_name || '';
  const PAt = item?.pdf_locked_at
    ? new Date(item.pdf_locked_at).toLocaleDateString('fr-CA') : '';

  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };

  // ── Icône View ────────────────────────────────────────────────
  const handleView = async (e) => {
    stop(e);
    setViewing(true);
    try {
      if (onView) {
        // Parent gère son propre viewer (ODCP, BT, etc.)
        await onView(item);
      } else if (entityName) {
        // Viewer inline dans CardIconBar
        await openDocumentPdf(entityName, item?.id, pdfUrl, setPdfViewer, item);
      } else if (hasPdf) {
        setPdfViewer({ url: pdfUrl, item });
      }
    } catch (err) {
      console.error('[CardIconBar handleView]', err);
    } finally {
      setViewing(false);
    }
  };

  const handleDownload = async (e) => {
    stop(e);
    if (pdfUrl) {
      await downloadPdf(pdfUrl, buildPdfFilename(item));
      return;
    }
    // Pas de PDF en cache → générer puis télécharger directement
    if (!entityName) return;
    setViewing(true);
    try {
      await openDocumentPdf(entityName, item?.id, '', (v) => {
        if (v?.url) downloadPdf(v.url, buildPdfFilename(item));
      }, item);
    } catch (err) {
      console.error('[CardIconBar handleDownload gen]', err);
    } finally {
      setViewing(false);
    }
  };

  const handleEmail = (e) => { stop(e); onEmail?.(item); };
  const handleSign  = (e) => { stop(e); if (!S) onSign?.(item); };
  const handleEdit  = (e) => { stop(e); if (!P) onEdit?.(item); };
  const handleDelete = (e) => { stop(e); if (!P) setConfirmDel(true); };
  const handleDeleteConfirm = (e) => { stop(e); setConfirmDel(false); onDelete?.(item); };

  const handleLockSig = async (e) => {
    stop(e);
    if (onLockSig) { onLockSig(item); return; }
    if (entityName && base44.entities[entityName]) {
      const now = new Date().toISOString();
      await base44.entities[entityName].update(item.id, {
        is_locked: !S, signature_locked: !S, locked_at: now,
        locked_by: currentUser?.full_name || currentUser?.email || '',
        signature_locked_at: now,
        signature_locked_by_name: currentUser?.full_name || currentUser?.email || '',
      });
      onRefresh?.();
    }
  };

  const handleLockPdf = async (e) => {
    stop(e);
    if (onLockPdf) { onLockPdf(item); return; }
    if (entityName && base44.entities[entityName]) {
      const now = new Date().toISOString();
      await base44.entities[entityName].update(item.id, {
        pdf_locked: !P, pdf_locked_at: now,
        pdf_locked_by_name: currentUser?.full_name || currentUser?.email || '',
        pdf_locked_url: pdfUrl,
        pdf_version: (item?.pdf_version || 1) + 1,
      });
      onRefresh?.();
    }
  };

  const sz  = size === 14 ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const btn = 'p-1.5 rounded-md transition-all duration-150 flex items-center justify-center';

  return (
    <>
      <div className="flex items-center gap-0.5 flex-nowrap" onClick={stop}>

        {/* 👁 VOIR */}
        <button type="button"
          title="Voir le PDF"
          onClick={handleView}
          disabled={viewing}
          className={`${btn} text-gray-400 hover:text-orange-500 hover:bg-orange-50 ${viewing ? 'opacity-50' : ''}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </button>

        {/* ⬇ TÉLÉCHARGEMENT */}
        <button type="button"
          title={hasPdf ? 'Télécharger le PDF' : 'Générer et télécharger le PDF'}
          onClick={handleDownload}
          disabled={viewing}
          className={`${btn} text-orange-400 hover:text-orange-600 hover:bg-orange-50 ${viewing ? 'opacity-50' : ''}`}>
          {viewing
            ? <svg className={`${sz} animate-spin`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" strokeOpacity="0.25"/>
                <path d="M12 2a10 10 0 0 1 10 10"/>
              </svg>
            : <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                <polyline points="7,10 12,15 17,10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
          }
        </button>

        {/* 📧 EMAIL */}
        <button type="button" title="Envoyer par courriel" onClick={handleEmail}
          className={`${btn} text-gray-400 hover:text-purple-500 hover:bg-purple-50`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
            <polyline points="22,6 12,13 2,6"/>
          </svg>
        </button>

        {/* ✍ SIGNER */}
        <button type="button"
          title={S ? `Signé · ${SBy}${SAt ? ' · ' + SAt : ''}` : 'Signer'}
          onClick={handleSign} disabled={S}
          className={`${btn} ${S ? 'text-gray-300 cursor-not-allowed' : 'text-gray-400 hover:text-green-500 hover:bg-green-50'}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 20h9"/>
            <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
        </button>

        {/* 🔏 VERR. SIGNATURE */}
        <button type="button"
          title={S ? `Sig. verrouillée · ${SBy}${SAt ? ' · ' + SAt : ''}` : 'Verrouiller signature'}
          onClick={handleLockSig}
          className={`${btn} ${S ? 'text-green-500 bg-green-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0110 0v4"/>
          </svg>
        </button>

        {/* ✏ ÉDITER */}
        <button type="button" title={P ? 'PDF verrouillé' : 'Modifier'} onClick={handleEdit} disabled={P}
          className={`${btn} ${P ? 'text-gray-300 cursor-not-allowed' : 'text-gray-400 hover:text-orange-500 hover:bg-orange-50'}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>

        {/* 🔒 VERR. PDF */}
        <button type="button"
          title={P ? `PDF verrouillé · ${PBy}${PAt ? ' · ' + PAt : ''}` : 'Verrouiller PDF'}
          onClick={handleLockPdf}
          className={`${btn} ${P ? 'text-blue-500 bg-blue-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
            <polyline points="14,2 14,8 20,8"/>
            <line x1="8" y1="13" x2="8" y2="17"/>
            <line x1="12" y1="13" x2="12" y2="17"/>
            <line x1="16" y1="13" x2="16" y2="17"/>
          </svg>
        </button>

        {/* 🗑 SUPPRIMER */}
        <button type="button" title={P ? 'PDF verrouillé' : 'Supprimer'} onClick={handleDelete} disabled={P}
          className={`${btn} ${P ? 'text-gray-300 cursor-not-allowed' : 'text-gray-400 hover:text-red-500 hover:bg-red-50'}`}>
          <svg className={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3,6 5,6 21,6"/>
            <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
          </svg>
        </button>

      </div>

      {/* ── VIEWER PDF INLINE ── */}
      {pdfViewer?.url && (
        <InAppPdfViewer
          url={pdfViewer.url}
          item={pdfViewer.item || item}
          onClose={() => setPdfViewer(null)}
        />
      )}

      {/* ── CONFIRMATION SUPPRESSION ── */}
      {confirmDel && (
        <div className="fixed inset-0 z-[400] bg-black/50 flex items-center justify-center"
          onClick={(e) => { stop(e); setConfirmDel(false); }}>
          <div className="bg-card rounded-xl p-6 w-80 shadow-2xl" onClick={stop}>
            <p className="font-semibold mb-1 text-foreground">⚠ Confirmer la suppression</p>
            <p className="text-sm text-muted-foreground mb-4">
              {item?.titre || item?.numero || 'Ce document'} — irréversible.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button"
                onClick={(e) => { stop(e); setConfirmDel(false); }}
                className="px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted">
                Annuler
              </button>
              <button type="button" onClick={handleDeleteConfirm}
                className="px-3 py-1.5 text-sm rounded-lg bg-red-500 text-white hover:bg-red-600">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}