import { Eye } from 'lucide-react';
import { stripHtml } from '@/lib/utils';
import { CardIconBar } from '../pdf/CardIconBar';

const STATUT_COLORS = { initie: 'bg-blue-100 text-blue-700', ferme: 'bg-gray-100 text-gray-500' };
const STATUT_LABELS = { initie: 'Initié', ferme: 'Fermé' };
const PRIORITE_COLORS = { faible: 'bg-gray-100 text-gray-600', moyen: 'bg-blue-100 text-blue-700', eleve: 'bg-amber-100 text-amber-700' };
const PRIORITE_LABELS = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' };

export default function ObservationCard({ item, compact = false, onEdit, onDelete, onEmail, onExportPDF, onView, onSign, onRefresh, currentUser, projetName = '' }) {
  const isSigLocked = item?.is_locked === true || item?.signature_locked === true;
  const hasPdf = !!item?.pdf_url;

  if (compact) {
    return (
      <div className="flex items-center justify-between p-2 border border-border rounded-lg hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-md bg-teal-100 flex items-center justify-center flex-shrink-0">
            <Eye size={12} className="text-teal-600" />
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
            entityName="Observation" onRefresh={onRefresh} currentUser={currentUser}
            size={14} />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Eye className="w-4 h-4" />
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
        <div className="flex flex-wrap gap-1.5 mb-2">
          {item.priorite && <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${PRIORITE_COLORS[item.priorite] || 'bg-gray-100'}`}>{PRIORITE_LABELS[item.priorite] || item.priorite}</span>}
          {item.type_observation && <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-medium">{item.type_observation}</span>}
        </div>
        <div className="space-y-1 text-xs text-muted-foreground">
          {item.date_observation && <div>📅 {item.date_observation}</div>}
          {item.lieu && <div>📍 {item.lieu}</div>}
          {item.entreprise && <div>🏢 {item.entreprise}</div>}
          {item.rapporte_par && <div>👤 {item.rapporte_par}</div>}
        </div>
        {item.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2" dangerouslySetInnerHTML={{ __html: item.description }} />}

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
          onEdit={onEdit} onDelete={onDelete} onSign={onSign}
          onExportPDF={!hasPdf ? onExportPDF : undefined}
          entityName="Observation" onRefresh={onRefresh} currentUser={currentUser}
          size={14} />
      </div>
    </div>
  );
}