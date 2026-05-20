import { AlertTriangle } from 'lucide-react';
import { stripHtml } from '@/lib/utils';
import { CardIconBar } from '../pdf/CardIconBar';

const STATUT_COLORS = { ouvert: 'bg-blue-100 text-blue-700', en_enquête: 'bg-amber-100 text-amber-700', clos: 'bg-green-100 text-green-700', archivé: 'bg-gray-100 text-gray-500' };
const STATUT_LABELS = { ouvert: 'Ouvert', en_enquête: 'En enquête', clos: 'Clos', archivé: 'Archivé' };
const GRAVITE_COLORS = { mineur: 'bg-green-100 text-green-700', modéré: 'bg-amber-100 text-amber-700', grave: 'bg-orange-100 text-orange-700', critique: 'bg-red-100 text-red-700' };
const GRAVITE_LABELS = { mineur: 'Mineur', modéré: 'Modéré', grave: 'Grave', critique: 'Critique' };

export default function IncidentCard({ item, compact = false, onEdit, onDelete, onEmail, onExportPDF, onView, onSign, onRefresh, currentUser, projetName = '' }) {
  const isSigLocked = item?.is_locked === true || item?.signature_locked === true;
  const hasPdf = !!item?.pdf_url;

  if (compact) {
    return (
      <div className="flex items-center justify-between p-2 border border-border rounded-lg hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-md bg-red-100 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={12} className="text-red-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">{item.numero} — {stripHtml(item.titre.titre)}</p>
            <p className="text-xs text-muted-foreground truncate">{projetName} · {new Date(item.created_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUT_COLORS[item.statut] || 'bg-gray-100'}`}>{STATUT_LABELS[item.statut] || item.statut}</span>
          <CardIconBar item={item} onView={onView} onEmail={onEmail}
            onEdit={onEdit} onDelete={onDelete}
            entityName="Incident" onRefresh={onRefresh} currentUser={currentUser}
            size={14} />
        </div>
      </div>
    );
  }

  const isAlerte = item.gravite === 'grave' || item.gravite === 'critique';
  return (
    <div className={`bg-card rounded-xl border overflow-hidden hover:shadow-md transition-shadow ${isAlerte ? 'border-red-300' : 'border-border'}`}>
      {isAlerte && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 flex items-center gap-2 text-red-700 text-xs font-semibold">
          <AlertTriangle className="w-3.5 h-3.5" /> Incident {GRAVITE_LABELS[item.gravite] || item.gravite}
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center flex-shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-foreground leading-tight truncate">{stripHtml(item.titre.titre)}</div>
              {item.numero && <div className="text-xs text-muted-foreground">{item.numero}</div>}
            </div>
          </div>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${STATUT_COLORS[item.statut] || 'bg-gray-100'}`}>
            {STATUT_LABELS[item.statut] || item.statut}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 mb-2">
          {item.gravite && <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${GRAVITE_COLORS[item.gravite] || 'bg-gray-100'}`}>{GRAVITE_LABELS[item.gravite]}</span>}
          {item.type_incident && <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-medium">{item.type_incident}</span>}
        </div>
        <div className="space-y-1 text-xs text-muted-foreground">
          {item.date_incident && <div>📅 {item.date_incident}</div>}
          {item.lieu && <div>📍 {item.lieu}</div>}
          {item.rapporte_par && <div>👤 {item.rapporte_par}</div>}
        </div>
        {item.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{stripHtml(item.description.description)}</p>}

        {/* Badges verrous */}
        {(isSigLocked || item?.pdf_locked) && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {isSigLocked && (
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
                ✍ 🔒 {item?.locked_by || item?.signature_locked_by_name || ''}
              </span>
            )}
            {item?.pdf_locked && (
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                📄 🔒 v{item?.pdf_version || 1} {item?.pdf_locked_by_name || ''}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="px-4 py-2.5 bg-muted/30 border-t border-border flex justify-end gap-1">
        <CardIconBar item={item} onView={onView} onEmail={onEmail}
          onEdit={onEdit} onDelete={onDelete}
          onSign={onSign} onExportPDF={!hasPdf ? onExportPDF : undefined}
          entityName="Incident" onRefresh={onRefresh} currentUser={currentUser}
          size={14} />
      </div>
    </div>
  );
}