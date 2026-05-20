import { useState } from 'react';
import { stripHtml } from '@/lib/utils';
import { X, Calendar, Tag, FileText, AlertCircle, Eye, Download, ExternalLink } from 'lucide-react';
import StatutBadge from '../StatutBadge';

const TYPES_COLORS = {
  Plan: 'bg-blue-100 text-blue-700',
  Rapport: 'bg-purple-100 text-purple-700',
  Calcul: 'bg-orange-100 text-orange-700',
  Devis: 'bg-green-100 text-green-700',
  Calendrier: 'bg-teal-100 text-teal-700',
  Procédure: 'bg-yellow-100 text-yellow-700',
  Dessin: 'bg-pink-100 text-pink-700',
  Certification: 'bg-indigo-100 text-indigo-700',
  Autre: 'bg-gray-100 text-gray-600',
};

export default function LivrableDetailModal({ livrable, projetName, onClose, t }) {
  const [pdfView, setPdfView] = useState(false);
  if (!livrable) return null;
  const isOverdue = livrable.date_echeance && livrable.statut !== 'approuvé' && new Date(livrable.date_echeance) < new Date();
  const hasPDF = !!livrable.pdf_url;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-foreground text-lg">{stripHtml(livrable.titre.titre)}</h2>
              {livrable.numero && <span className="text-sm text-muted-foreground">({livrable.numero})</span>}
            </div>
            {projetName && <p className="text-xs text-muted-foreground mt-0.5">{projetName}</p>}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {hasPDF && (
              <>
                <button
                  onClick={() => setPdfView(v => !v)}
                  title={pdfView ? 'Masquer le PDF' : 'Voir le PDF'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${pdfView ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80 text-foreground'}`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {pdfView ? 'Infos' : 'Voir PDF'}
                </button>
                <a
                  href={livrable.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Télécharger le PDF"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted hover:bg-muted/80 text-foreground transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </a>
              </>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer PDF intégré */}
        {pdfView && hasPDF && (
          <div className="flex-1 min-h-0 border-b border-border">
            <iframe
              src={`${livrable.pdf_url}#toolbar=1&navpanes=0`}
              className="w-full h-full min-h-[500px]"
              title="Aperçu PDF"
              style={{ border: 'none' }}
            />
          </div>
        )}

        {/* Content (masqué quand PDF ouvert) */}
        {!pdfView && (
          <div className="p-6 space-y-5 overflow-y-auto flex-1">

            {/* Status + Type */}
            <div className="flex flex-wrap gap-3 items-center">
              <StatutBadge statut={livrable.statut || 'en_attente'} t={t} />
              {livrable.type && (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${TYPES_COLORS[livrable.type] || 'bg-gray-100 text-gray-600'}`}>
                  <Tag className="w-3 h-3 inline mr-1" />{livrable.type}
                </span>
              )}
              {isOverdue && (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                  <AlertCircle className="w-3 h-3" /> En retard
                </span>
              )}
              {hasPDF && (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                  <FileText className="w-3 h-3" /> PDF disponible
                </span>
              )}
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/40 rounded-lg p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
                  <Calendar className="w-3 h-3" /> Date d'échéance
                </div>
                <div className={`text-sm font-semibold ${isOverdue ? 'text-red-600' : 'text-foreground'}`}>
                  {livrable.date_echeance || '—'}
                </div>
              </div>
              <div className="bg-muted/40 rounded-lg p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
                  <Calendar className="w-3 h-3" /> Date de soumission
                </div>
                <div className="text-sm font-semibold text-foreground">{livrable.date_soumission || '—'}</div>
              </div>
            </div>

            {/* Responsable */}
            {livrable.responsable && (
              <div className="bg-muted/40 rounded-lg p-3">
                <div className="text-xs font-medium text-muted-foreground mb-1">Responsable</div>
                <div className="text-sm font-semibold text-foreground">{livrable.responsable}</div>
              </div>
            )}

            {/* Description */}
            {livrable.description && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  <FileText className="w-3 h-3" /> Description
                </div>
                <p className="text-sm text-foreground bg-muted/30 rounded-lg p-3 whitespace-pre-wrap">{stripHtml(livrable.description.description)}</p>
              </div>
            )}

            {/* Notes */}
            {livrable.notes && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Notes</div>
                <p className="text-sm text-foreground bg-muted/30 rounded-lg p-3 whitespace-pre-wrap">{livrable.notes}</p>
              </div>
            )}

            {/* Pièces jointes */}
            {livrable.pieces_jointes?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Pièces jointes</div>
                <div className="space-y-1">
                  {livrable.pieces_jointes.map((pj, i) => {
                    const url = typeof pj === 'string' ? pj : pj?.url;
                    const nom = typeof pj === 'object' ? (pj.nom || `Pièce jointe ${i + 1}`) : `Pièce jointe ${i + 1}`;
                    return (
                      <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 hover:bg-muted text-sm text-primary transition-colors">
                        <FileText className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">{nom}</span>
                        <ExternalLink className="w-3 h-3 ml-auto flex-shrink-0 opacity-60" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Distribution */}
            {livrable.distribution?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Distribution ({livrable.distribution.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {livrable.distribution.map((d, i) => (
                    <span key={i} className="px-2.5 py-1 bg-muted rounded-full text-xs text-foreground">{d}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="px-6 py-4 border-t border-border flex justify-end flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
