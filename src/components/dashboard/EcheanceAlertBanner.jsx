/**
 * EcheanceAlertBanner — Bannière in-app d'alertes d'échéances
 * Affiche les inspections et observations dont l'échéance est dans <= 3 jours ou dépassée.
 */
import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, X, ChevronDown, ChevronUp, ClipboardCheck, Eye } from 'lucide-react';

function getDiffDays(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + 'T00:00:00');
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
}

function AlertRow({ item }) {
  const diff = getDiffDays(item._date);
  const overdue = diff < 0;
  const isInsp = item._type === 'inspection';

  const Icon = isInsp ? ClipboardCheck : Eye;
  const iconColor = isInsp ? 'text-indigo-600' : 'text-teal-600';
  const iconBg = isInsp ? 'bg-indigo-100' : 'bg-teal-100';
  const linkTo = isInsp ? '/inspections' : '/observations';

  let diffLabel;
  if (diff === 0)       diffLabel = <span className="text-orange-600 font-semibold">Aujourd'hui</span>;
  else if (diff === 1)  diffLabel = <span className="text-orange-500 font-semibold">Demain</span>;
  else if (diff > 0)    diffLabel = <span className="text-amber-600 font-semibold">Dans {diff} j</span>;
  else                  diffLabel = <span className="text-red-600 font-bold">Dépassé de {Math.abs(diff)} j</span>;

  return (
    <Link to={linkTo} className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-black/5 transition-colors group">
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{item.titre || '—'}</p>
        <p className="text-xs text-muted-foreground truncate">
          {isInsp ? 'Inspection' : 'Observation'}
          {item.projet_nom ? ` · ${item.projet_nom}` : ''}
          {item.lieu ? ` · ${item.lieu}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 text-xs">
        <span className="text-muted-foreground">{item._date}</span>
        {diffLabel}
      </div>
    </Link>
  );
}

export default function EcheanceAlertBanner() {
  const [alerts, setAlerts] = useState([]);
  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Vérifier si l'utilisateur a déjà dismissé aujourd'hui
    const key = 'echeance_banner_dismissed_' + new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(key)) {
      setDismissed(true);
      setLoading(false);
      return;
    }

    const load = async () => {
      const today = new Date().toISOString().slice(0, 10);
      const in3 = new Date();
      in3.setDate(in3.getDate() + 3);
      const in3Str = in3.toISOString().slice(0, 10);

      const [inspections, observations] = await Promise.all([
        base44.entities.Inspection.list('-created_date', 500).catch(() => []),
        base44.entities.Observation.list('-created_date', 500).catch(() => []),
      ]);

      const result = [
        ...inspections
          .filter(i =>
            i.date_inspection &&
            i.date_inspection <= in3Str &&
            i.statut !== 'complétée' && i.statut !== 'annulée'
          )
          .map(i => ({ ...i, _type: 'inspection', _date: i.date_inspection })),
        ...observations
          .filter(o => {
            const date = o.date_echeance;
            return date && date <= in3Str && o.statut !== 'ferme' && o.statut !== 'résolue';
          })
          .map(o => ({ ...o, _type: 'observation', _date: o.date_echeance })),
      ].sort((a, b) => a._date.localeCompare(b._date));

      setAlerts(result);
      setLoading(false);
    };
    load();
  }, []);

  const handleDismiss = () => {
    const key = 'echeance_banner_dismissed_' + new Date().toISOString().slice(0, 10);
    localStorage.setItem(key, '1');
    setDismissed(true);
  };

  if (loading || dismissed || alerts.length === 0) return null;

  const overdueCount  = alerts.filter(a => getDiffDays(a._date) < 0).length;
  const urgentCount   = alerts.filter(a => getDiffDays(a._date) === 0).length;
  const upcomingCount = alerts.length - overdueCount - urgentCount;

  const bannerColor = overdueCount > 0
    ? 'bg-red-50 border-red-200'
    : urgentCount > 0
    ? 'bg-orange-50 border-orange-200'
    : 'bg-amber-50 border-amber-200';

  const iconColor = overdueCount > 0 ? 'text-red-500' : urgentCount > 0 ? 'text-orange-500' : 'text-amber-500';

  return (
    <div className={`rounded-xl border ${bannerColor} overflow-hidden`}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3">
        <AlertTriangle className={`w-5 h-5 flex-shrink-0 ${iconColor}`} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {alerts.length} échéance{alerts.length > 1 ? 's' : ''} à surveiller
          </p>
          <p className="text-xs text-muted-foreground">
            {overdueCount > 0 && <span className="text-red-600 font-medium">{overdueCount} dépassée{overdueCount > 1 ? 's' : ''} </span>}
            {urgentCount  > 0 && <span className="text-orange-600 font-medium">{urgentCount} aujourd'hui </span>}
            {upcomingCount > 0 && <span className="text-amber-600">{upcomingCount} dans les 3 jours</span>}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setExpanded(e => !e)}
            className="p-1.5 rounded-lg hover:bg-black/10 text-muted-foreground transition-colors"
            title={expanded ? 'Réduire' : 'Développer'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            onClick={handleDismiss}
            className="p-1.5 rounded-lg hover:bg-black/10 text-muted-foreground transition-colors"
            title="Masquer pour aujourd'hui"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Liste */}
      {expanded && (
        <div className="border-t border-inherit px-2 pb-2 space-y-0.5 max-h-64 overflow-y-auto">
          {alerts.map(item => (
            <AlertRow key={item.id + item._type} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}