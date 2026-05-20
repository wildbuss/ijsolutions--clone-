import { CalendarCheck, Clock, Users, MapPin, MessageSquare } from 'lucide-react';
import { CardIconBar } from '../pdf/CardIconBar';

const fmt_date = (d) => {
  if (!d) return null;
  try { return new Date(d).toLocaleDateString('fr-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return d; }
};

function stripHtml(html = '') {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const STATUT_COLORS = {
  brouillon:    'bg-gray-100 text-gray-600 border-gray-200',
  en_cours:     'bg-blue-100 text-blue-700 border-blue-200',
  en_revision:  'bg-amber-100 text-amber-700 border-amber-200',
  ferme:        'bg-green-100 text-green-700 border-green-200',
  archive:      'bg-gray-100 text-gray-500 border-gray-200',
};
const STATUT_LABELS = {
  brouillon:   'Brouillon',
  en_cours:    'En cours',
  en_revision: 'En révision',
  ferme:       'Fermé',
  archive:     'Archivé',
};

export default function ReunionCard({ item, projetName, onEdit, onDelete, onExportPDF, onEmail, onView, onRefresh, currentUser }) {
  const participants = item.participants || [];
  const points = item.points_discussion || [];
  const dateStr = fmt_date(item.date_reunion);
  const statutCls = STATUT_COLORS[item.statut_formulaire] || 'bg-slate-100 text-slate-600 border-slate-200';
  const hasPdf = !!item.pdf_url;
  const isSigLocked = item?.is_locked === true || item?.signature_locked === true;

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="p-4 pb-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center flex-shrink-0 mt-0.5">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="font-semibold text-foreground leading-tight line-clamp-2">
                {stripHtml(item.titre) || '(Sans titre)'}
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium border flex-shrink-0 ${statutCls}`}>
                {STATUT_LABELS[item.statut_formulaire] || item.statut_formulaire || 'Brouillon'}
              </span>
            </div>
            {item.numero && (
              <div className="text-xs text-muted-foreground mt-0.5">
                {item.numero}{projetName && ` · ${projetName}`}
              </div>
            )}
          </div>
        </div>

        {/* Date/heure */}
        {dateStr && (
          <div className="flex items-center gap-2 mt-2.5 text-xs text-muted-foreground">
            <CalendarCheck className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{dateStr}</span>
            {(item.heure_debut || item.heure_fin) && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {item.heure_debut && <span>{item.heure_debut}</span>}
                {item.heure_fin && <span>– {item.heure_fin}</span>}
              </span>
            )}
          </div>
        )}

        {/* Badges verrous */}
        {isSigLocked && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
              ✍ 🔒 {item?.locked_by || ''}
            </span>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-border mx-4" />

      {/* Meta */}
      <div className="px-4 py-2.5 flex flex-wrap gap-3 text-xs text-muted-foreground">
        {item.lieu && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{item.lieu}</span>}
        {participants.length > 0 && (
          <span className="flex items-center gap-1"><Users className="w-3 h-3" />{participants.length} participant{participants.length !== 1 ? 's' : ''}</span>
        )}
        {points.length > 0 && (
          <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" />{points.length} point{points.length !== 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Actions bar */}
      <div className="border-t border-border px-4 py-2 bg-muted/20 flex items-center justify-end gap-1">
        <CardIconBar item={item} onView={onView} onEmail={onEmail}
          onEdit={() => onEdit(item)} onDelete={() => onDelete(item)}
          onExportPDF={onExportPDF}
          entityName="Reunion" onRefresh={onRefresh} currentUser={currentUser}
          size={14} />
      </div>
    </div>
  );
}