import { Link } from 'react-router-dom';
import { stripHtmlTags } from '../../lib/htmlUtils';
import { Plus, Edit2, Trash2, CheckCircle2, XCircle, ArrowUpCircle, ArrowRight, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { getOrGeneratePdfUrl } from '../../lib/pdfViewHelper';

const ENTITY_MAP = {
  ODCP:        () => base44.entities.ODCP,
  BonTravail:  () => base44.entities.BonTravail,
  Reunion:     () => base44.entities.Reunion,
  Livrable:    () => base44.entities.Livrable,
  Inspection:  () => base44.entities.Inspection,
  Observation: () => base44.entities.Observation,
  Incident:    () => base44.entities.Incident,
};

const ACTION_CONFIG = {
  creation:      { icon: Plus,          color: 'text-green-600',  bg: 'bg-green-100',  label: 'Créé' },
  modification:  { icon: Edit2,         color: 'text-blue-600',   bg: 'bg-blue-100',   label: 'Modifié' },
  suppression:   { icon: Trash2,        color: 'text-red-600',    bg: 'bg-red-100',    label: 'Supprimé' },
  statut_change: { icon: ArrowUpCircle, color: 'text-amber-600',  bg: 'bg-amber-100',  label: 'Statut changé' },
  approbation:   { icon: CheckCircle2,  color: 'text-green-600',  bg: 'bg-green-100',  label: 'Approuvé' },
  refus:         { icon: XCircle,       color: 'text-red-600',    bg: 'bg-red-100',    label: 'Refusé' },
};

const PDF_EXPORTABLE = ['ODCP', 'BonTravail', 'Reunion', 'Livrable', 'Inspection', 'Observation', 'Incident'];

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

/**
 * DocPdfActions — icône vue + téléchargement pour chaque ligne d'historique.
 * Charge pdf_url via filter({id}) au clic — simple, sans génération.
 */
function DocPdfActions({ item }) {
  const [pdfUrl,  setPdfUrl]  = useState(null);
  const [loading, setLoading] = useState(false);

  const loadUrl = async () => {
    if (pdfUrl) return pdfUrl;
    setLoading(true);
    try {
      const url = await getOrGeneratePdfUrl(item.document_type, item.document_id, item.projet_id, item.projet_nom, '');
      if (url) setPdfUrl(url);
      return url || null;
    } catch (err) {
      console.warn('[DocPdfActions]', err);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const url = pdfUrl || await loadUrl();
    if (!url) return;
    const filename = `${item.document_numero || item.document_type || 'DOC'}.pdf`;
    try {
      // Fetch as blob — fonctionne sur tous les navigateurs y compris Safari
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch {
      // Fallback si CORS bloque le fetch
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <button type="button" onClick={handleDownload} disabled={loading} title="Télécharger le PDF"
      className="p-1 rounded-md text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-all disabled:opacity-50 flex-shrink-0">
      {loading
        ? <Loader2 className="w-3 h-3 animate-spin" />
        : <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
            <polyline points="7,10 12,15 17,10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
      }
    </button>
  );
}

export default function ModuleCard({ title, href, newLabel, icon: Icon, iconColor, iconBg, docType, historique = [], loading = false }) {
  const items = historique
    .filter(h => h.document_type === docType && h.action !== 'suppression')
    .slice(0, 4);

  const canExportPDF = PDF_EXPORTABLE.includes(docType);

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg ${iconBg} flex items-center justify-center flex-shrink-0`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
          <span className="font-semibold text-sm text-foreground">{title}</span>
        </div>
        <div className="flex items-center gap-2">
          <Link to={`${href}?new=1`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${iconBg} ${iconColor} border border-current/20 hover:opacity-80 transition-opacity`}>
            <Plus className="w-3.5 h-3.5" />
            {newLabel}
          </Link>
          <Link to={href} className="text-xs text-muted-foreground hover:text-primary flex items-center gap-0.5 transition-colors">
            Tout voir <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Historique récent */}
      <div className="divide-y divide-border">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="flex gap-3 px-4 py-2.5 animate-pulse">
              <div className="w-5 h-5 rounded bg-muted flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <div className="h-3 bg-muted rounded w-3/4" />
                <div className="h-2.5 bg-muted rounded w-1/2" />
              </div>
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="px-4 py-4 text-center text-xs text-muted-foreground">
            Aucune activité récente
          </div>
        ) : (
          items.map(item => {
            const ac = ACTION_CONFIG[item.action] || ACTION_CONFIG.modification;
            const ActionIcon = ac.icon;
            return (
              <div key={item.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/30 transition-colors">
                <span className={`inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded-full flex-shrink-0 ${ac.bg} ${ac.color}`}>
                  <ActionIcon className="w-3 h-3" />
                  {ac.label}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground font-medium truncate">
                    {stripHtmlTags(item.document_titre) || item.document_numero || item.document_id}
                  </p>
                  {item.projet_nom && (
                    <p className="text-xs text-muted-foreground truncate">{item.projet_nom}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {canExportPDF && item.action !== 'suppression' && <DocPdfActions item={item} />}
                  <span className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(item.created_date)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}