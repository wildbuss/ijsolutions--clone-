import { useState } from 'react';
import { Link } from 'react-router-dom';
import { stripHtmlTags } from '../../lib/htmlUtils';
import { FileText, Wrench, CalendarCheck, Package, FolderKanban, Boxes,
  Plus, Edit2, Trash2, CheckCircle2, XCircle, ArrowUpCircle, Clock, Eye, Download, AlertTriangle, ClipboardCheck } from 'lucide-react';
import { InAppPdfViewer } from '../pdf/InAppPdfViewer';
import { base44 } from '@/api/base44Client';
import { openDocumentPdf } from '../../lib/pdfViewHelper';
import { downloadPdf, buildPdfFilename } from '../../utils/pdfUtils';

const DOC_ICONS = {
  ODCP: FileText, BonTravail: Wrench, Reunion: CalendarCheck, Livrable: Package,
  StockChantier: Boxes, Projet: FolderKanban, Inspection: ClipboardCheck, Observation: Eye, Incident: AlertTriangle,
};
const ACTION_CONFIG = {
  creation:      { icon: Plus,          color: 'text-green-600',  bg: 'bg-green-100',  label: 'Créé' },
  modification:  { icon: Edit2,         color: 'text-blue-600',   bg: 'bg-blue-100',   label: 'Modifié' },
  suppression:   { icon: Trash2,        color: 'text-red-600',    bg: 'bg-red-100',    label: 'Supprimé' },
  statut_change: { icon: ArrowUpCircle, color: 'text-amber-600',  bg: 'bg-amber-100',  label: 'Statut changé' },
  approbation:   { icon: CheckCircle2,  color: 'text-green-600',  bg: 'bg-green-100',  label: 'Approuvé' },
  refus:         { icon: XCircle,       color: 'text-red-600',    bg: 'bg-red-100',    label: 'Refusé' },
};
const QUICK_LINKS = [
  { label: '+ ODCP', href: '/odcp' }, { label: '+ Réunion', href: '/reunions' },
  { label: '+ Livrable', href: '/livrables' }, { label: '+ BT', href: '/bt' },
];
const ENTITY_API = {
  ODCP: () => base44.entities.ODCP, BonTravail: () => base44.entities.BonTravail,
  Reunion: () => base44.entities.Reunion, Livrable: () => base44.entities.Livrable,
  Inspection: () => base44.entities.Inspection, Observation: () => base44.entities.Observation,
  Incident: () => base44.entities.Incident,
};

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `Il y a ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Il y a ${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `Il y a ${days}j`;
  return new Date(dateStr).toLocaleDateString('fr-CA');
}

// getOrGeneratePdf → remplacé par getOrGeneratePdfUrl (lib/pdfViewHelper)

function PdfButtons({ item }) {
  const [viewer,  setViewer]  = useState(null);
  const [loading, setLoading] = useState(false);

  if (!ENTITY_API[item.document_type]) return null;

  const handleView = async (e) => {
    e.stopPropagation();
    if (!item.document_type || !item.document_id) return;
    setLoading(true);
    try {
      await openDocumentPdf(
        item.document_type,
        item.document_id,
        null,
        ({ url, item: full }) => setViewer({ url, item: full }),
        {}
      );
    } catch (err) {
      console.error('[PdfButtons view]', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (e) => {
    e.stopPropagation();
    if (!item.document_type || !item.document_id) return;
    setLoading(true);
    try {
      let pdfUrl = null;
      await openDocumentPdf(
        item.document_type,
        item.document_id,
        null,
        ({ url }) => { pdfUrl = url; },
        {}
      );
      if (pdfUrl) {
        const filename = `${item.document_numero || item.document_type}-${item.document_id?.slice(0,8)}.pdf`;
        await downloadPdf(pdfUrl, filename);
      }
    } catch (err) {
      console.error('[PdfButtons download]', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={handleView}
        disabled={loading}
        title="Voir le PDF"
        className="p-1.5 rounded-lg hover:bg-orange-50 text-orange-400 hover:text-orange-600 transition-colors flex-shrink-0 disabled:opacity-50"
      >
        {loading
          ? <span className="w-3.5 h-3.5 border-2 border-orange-300 border-t-orange-600 rounded-full animate-spin inline-block" />
          : <Eye className="w-3.5 h-3.5" />}
      </button>
      <button
        onClick={handleDownload}
        disabled={loading}
        title="Télécharger le PDF"
        className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-400 hover:text-blue-600 transition-colors flex-shrink-0 disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5" />
      </button>
      {viewer && (
        <InAppPdfViewer
          url={viewer.url}
          item={viewer.item}
          onClose={() => setViewer(null)}
        />
      )}
    </>
  );
}

export default function ActivityFeed({ items = [], loading = false, onDelete }) {
  const [deletingId, setDeletingId] = useState(null);
  const [confirmId, setConfirmId]   = useState(null);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    // 1er clic = demande confirmation, 2e clic = supprime
    if (confirmId !== id) { setConfirmId(id); return; }
    setDeletingId(id);
    try {
      await base44.entities.HistoriqueModification.delete(id);
      onDelete?.(id);
    } catch (err) {
      console.error('Erreur suppression historique:', err);
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  };

  if (loading) return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex gap-3 animate-pulse">
          <div className="w-8 h-8 rounded-lg bg-muted flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 bg-muted rounded w-3/4" />
            <div className="h-2.5 bg-muted rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );

  if (items.length === 0) return (
    <div className="bg-card rounded-xl border border-border p-8 text-center">
      <Clock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
      <p className="text-sm text-muted-foreground">Aucune activité récente</p>
    </div>
  );

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-semibold text-foreground">Historique des modifications</h3>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {QUICK_LINKS.map(l => (
            <Link key={l.href} to={l.href}
              className="text-xs px-2.5 py-1 rounded-md bg-primary/10 hover:bg-primary hover:text-primary-foreground text-primary transition-colors font-medium">
              {l.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="divide-y divide-border max-h-96 overflow-y-auto">
        {items.map(item => {
          const ac = ACTION_CONFIG[item.action] || ACTION_CONFIG.modification;
          const DocIcon = DOC_ICONS[item.document_type] || FileText;
          const ActionIcon = ac.icon;
          const isConfirming = confirmId === item.id;
          const isDeleting   = deletingId === item.id;

          return (
            <div key={item.id}
              className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
              onMouseLeave={() => { if (confirmId === item.id) setConfirmId(null); }}>
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <DocIcon className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <span className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded-full ${ac.bg} ${ac.color} mb-1`}>
                      <ActionIcon className="w-3 h-3" />{ac.label}
                    </span>
                    <p className="text-sm text-foreground font-medium truncate leading-tight">
                      {stripHtmlTags(item.document_titre) || item.document_id}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-xs text-muted-foreground">{item.document_type}</span>
                      {item.document_numero && <span className="text-xs text-muted-foreground">· {item.document_numero}</span>}
                      {item.projet_nom && <span className="text-xs text-muted-foreground">· {item.projet_nom}</span>}
                    </div>
                    {item.ancien_statut && item.nouveau_statut && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        <span className="line-through">{stripHtmlTags(item.ancien_statut)}</span>
                        {' → '}
                        <span className="font-medium text-foreground">{stripHtmlTags(item.nouveau_statut)}</span>
                      </p>
                    )}
                    {item.details && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{stripHtmlTags(item.details)}</p>
                    )}
                  </div>
                  {/* Actions: View + Download + Delete */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {item.action !== 'suppression' && <PdfButtons item={item} />}
                    <button
                      onClick={(e) => handleDelete(e, item.id)}
                      disabled={isDeleting}
                      title={isConfirming ? 'Cliquer pour confirmer la suppression' : "Supprimer de l'historique"}
                      className={`p-1.5 rounded-lg transition-all flex-shrink-0 disabled:opacity-50
                        ${isConfirming
                          ? 'bg-red-100 text-red-600 hover:bg-red-200 scale-110'
                          : 'opacity-0 group-hover:opacity-100 hover:bg-red-50 text-muted-foreground hover:text-red-500'}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-right ml-1">
                      <p className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(item.created_date)}</p>
                      {item.effectue_par && <p className="text-xs text-muted-foreground truncate max-w-24">{item.effectue_par}</p>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}