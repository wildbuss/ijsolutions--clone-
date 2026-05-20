import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { serialFetch } from '../lib/apiQueue';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  AlertTriangle, ClipboardCheck, Eye, Calendar, ArrowRight,
  TrendingUp, CheckCircle2, Clock, XCircle, RefreshCw, FileText
} from 'lucide-react';

const GRAVITE_COLORS = {
  mineur:   { bar: 'bg-green-500',  badge: 'bg-green-100 text-green-700',  label: 'Mineur' },
  modéré:   { bar: 'bg-amber-500',  badge: 'bg-amber-100 text-amber-700',  label: 'Modéré' },
  grave:    { bar: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700', label: 'Grave' },
  critique: { bar: 'bg-red-500',    badge: 'bg-red-100 text-red-700',       label: 'Critique' },
};

const PRIORITE_COLORS = {
  faible:   { bar: 'bg-gray-400',   badge: 'bg-gray-100 text-gray-600',   label: 'Faible' },
  moyenne:  { bar: 'bg-blue-500',   badge: 'bg-blue-100 text-blue-700',   label: 'Moyenne' },
  élevée:   { bar: 'bg-amber-500',  badge: 'bg-amber-100 text-amber-700', label: 'Élevée' },
  critique: { bar: 'bg-red-500',    badge: 'bg-red-100 text-red-700',     label: 'Critique' },
};

function KPICard({ icon: Icon, iconBg, iconColor, label, value, sub, linkTo }) {
  const inner = (
    <div className="bg-card rounded-xl border border-border p-4 hover:shadow-md transition-shadow">
      <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center mb-3`}>
        <Icon className={`w-5 h-5 ${iconColor}`} />
      </div>
      <div className="text-2xl font-bold text-foreground">{value}</div>
      <div className="text-sm text-muted-foreground mt-0.5">{label}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
  return linkTo ? <Link to={linkTo}>{inner}</Link> : inner;
}

function ProgressBar({ label, value, max, colorClass, badge }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 text-xs text-muted-foreground text-right flex-shrink-0">{label}</div>
      <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${badge}`}>{value}</span>
    </div>
  );
}

export default function SSTEDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    const [inspections, observations, incidents, dailyReports] = await serialFetch([
      () => base44.entities.Inspection.list('-created_date', 500),
      () => base44.entities.Observation.list('-created_date', 500),
      () => base44.entities.Incident.list('-created_date', 500),
      () => base44.entities.DailyReport.list('-created_date', 500).catch(() => []),
    ]);

    // Incidents par gravité
    const gravites = ['mineur', 'modéré', 'grave', 'critique'];
    const incidentsByGravite = gravites.map(g => ({
      key: g,
      count: incidents.filter(i => i.gravite === g).length,
    }));

    // Inspections à venir (planifiées ou en cours avec date future)
    const inspectionsAVenir = inspections.filter(i =>
      (i.statut === 'planifiée' || i.statut === 'en_cours') &&
      i.date_inspection && i.date_inspection >= today
    ).sort((a, b) => a.date_inspection.localeCompare(b.date_inspection)).slice(0, 5);

    // Top 5 obs ouvertes par priorité
    const obsOuvertes = observations
      .filter(o => o.statut === 'ouverte' || o.statut === 'en_cours')
      .sort((a, b) => {
        const order = { critique: 0, élevée: 1, moyenne: 2, faible: 3 };
        return (order[a.priorite] ?? 4) - (order[b.priorite] ?? 4);
      })
      .slice(0, 5);

    // Échéances proches (7 jours)
    const in7 = new Date(); in7.setDate(in7.getDate() + 7);
    const in7Str = in7.toISOString().slice(0, 10);
    const echeancesProches = [
      ...observations.filter(o => o.date_echeance && o.date_echeance <= in7Str && o.date_echeance >= today && o.statut !== 'résolue' && o.statut !== 'fermée').map(o => ({ ...o, _type: 'observation' })),
      ...inspections.filter(i => i.date_inspection && i.date_inspection <= in7Str && i.date_inspection >= today && i.statut !== 'complétée').map(i => ({ ...i, _type: 'inspection' })),
    ].sort((a, b) => (a.date_echeance || a.date_inspection || '').localeCompare(b.date_echeance || b.date_inspection || ''));

    setData({
      inspections,
      observations,
      incidents,
      dailyReports,
      incidentsByGravite,
      inspectionsAVenir,
      obsOuvertes,
      echeancesProches,
      totals: {
        inspections: inspections.length,
        observations: observations.length,
        incidents: incidents.length,
        dailyReports: dailyReports.length,
        incidentsOuverts: incidents.filter(i => i.statut === 'ouvert' || i.statut === 'en_enquête').length,
        inspAVenir: inspections.filter(i => i.statut === 'planifiée').length,
        obsOuvertes: observations.filter(o => o.statut === 'ouverte').length,
      }
    });
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-4">
      {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 bg-card rounded-xl border border-border animate-pulse" />)}
    </div>
  );

  const maxGravite = Math.max(1, ...data.incidentsByGravite.map(g => g.count));

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-500" /> Tableau de bord SSTE
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Sécurité, Santé, Travail, Environnement</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground" title="Rafraîchir">
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link to="/sste/calendrier" className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground">
            <Calendar className="w-4 h-4" /> Calendrier global
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard icon={AlertTriangle} iconBg="bg-red-100" iconColor="text-red-600"
          label="Incidents ouverts" value={data.totals.incidentsOuverts}
          sub={`${data.totals.incidents} total`} linkTo="/incidents" />
        <KPICard icon={ClipboardCheck} iconBg="bg-indigo-100" iconColor="text-indigo-600"
          label="Inspections planifiées" value={data.totals.inspAVenir}
          sub={`${data.totals.inspections} total`} linkTo="/inspections" />
        <KPICard icon={Eye} iconBg="bg-teal-100" iconColor="text-teal-600"
          label="Observations ouvertes" value={data.totals.obsOuvertes}
          sub={`${data.totals.observations} total`} linkTo="/observations" />
        <KPICard icon={Clock} iconBg="bg-amber-100" iconColor="text-amber-600"
          label="Échéances 7 jours" value={data.echeancesProches.length}
          sub="observations + inspections" />
        <KPICard icon={FileText} iconBg="bg-emerald-100" iconColor="text-emerald-600"
          label="Rapports journaliers" value={data.totals.dailyReports}
          linkTo="/finance" />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Incidents par gravité */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Incidents par gravité
            </h2>
            <Link to="/incidents" className="text-xs text-primary flex items-center gap-1 hover:underline">
              Voir tout <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {data.incidentsByGravite.map(({ key, count }) => {
              const cfg = GRAVITE_COLORS[key];
              return (
                <ProgressBar key={key} label={cfg.label} value={count} max={maxGravite}
                  colorClass={cfg.bar} badge={cfg.badge} />
              );
            })}
            {data.totals.incidents === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">Aucun incident enregistré</p>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span>{data.totals.incidents} incident(s) total</span>
            <span className="text-red-600 font-semibold">
              {data.incidentsByGravite.find(g => g.key === 'critique')?.count ?? 0} critique(s)
            </span>
          </div>
        </div>

        {/* Top 5 observations ouvertes */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
              <Eye className="w-4 h-4 text-teal-500" /> Top 5 observations ouvertes
            </h2>
            <Link to="/observations" className="text-xs text-primary flex items-center gap-1 hover:underline">
              Voir tout <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {data.obsOuvertes.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">Aucune observation ouverte</p>
            )}
            {data.obsOuvertes.map((obs, i) => {
              const pc = PRIORITE_COLORS[obs.priorite] ?? PRIORITE_COLORS.moyenne;
              const overdue = obs.date_echeance && obs.date_echeance < new Date().toISOString().slice(0, 10);
              return (
                <div key={obs.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground flex-shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{stripHtml(obs.titre || '')}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {obs.date_echeance && (
                        <span className={`text-xs ${overdue ? 'text-red-600 font-semibold' : 'text-muted-foreground'}`}>
                          {overdue ? '⚠ ' : ''}Éch. {obs.date_echeance}
                        </span>
                      )}
                      {obs.lieu && <span className="text-xs text-muted-foreground truncate">{obs.lieu}</span>}
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${pc.badge}`}>{pc.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Inspections à venir */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-indigo-500" /> Inspections à venir
            </h2>
            <Link to="/inspections" className="text-xs text-primary flex items-center gap-1 hover:underline">
              Voir tout <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {data.inspectionsAVenir.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">Aucune inspection planifiée</p>
            )}
            {data.inspectionsAVenir.map(insp => {
              const isToday = insp.date_inspection === new Date().toISOString().slice(0, 10);
              return (
                <div key={insp.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isToday ? 'bg-orange-500' : 'bg-indigo-400'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{stripHtml(insp.titre || '')}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`text-xs font-medium ${isToday ? 'text-orange-600' : 'text-muted-foreground'}`}>
                        {isToday ? "Aujourd'hui" : insp.date_inspection}
                      </span>
                      {insp.lieu && <span className="text-xs text-muted-foreground truncate">{insp.lieu}</span>}
                    </div>
                  </div>
                  {insp.type_inspection && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium flex-shrink-0">
                      {insp.type_inspection}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Échéances proches */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" /> Échéances dans les 7 jours
            </h2>
            <Link to="/sste/calendrier" className="text-xs text-primary flex items-center gap-1 hover:underline">
              Calendrier <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {data.echeancesProches.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">Aucune échéance imminente</p>
            )}
            {data.echeancesProches.map(item => {
              const dateStr = item.date_echeance || item.date_inspection;
              const isInsp = item._type === 'inspection';
              return (
                <div key={item.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${isInsp ? 'bg-indigo-100 text-indigo-600' : 'bg-teal-100 text-teal-600'}`}>
                    {isInsp ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{stripHtml(item.titre || '')}</div>
                    <div className="text-xs text-muted-foreground">{isInsp ? 'Inspection' : 'Observation'}</div>
                  </div>
                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full flex-shrink-0">{dateStr}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rapports journaliers */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-500" /> Rapports journaliers
            </h2>
            <Link to="/finance" className="text-xs text-primary flex items-center gap-1 hover:underline">
              Voir tout <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {data.dailyReports.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">Aucun rapport enregistré</p>
            )}
            {data.dailyReports.slice(0, 5).map(report => (
              <div key={report.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground truncate">{report.numero || report.dossier_titre || 'Rapport'}</div>
                  <div className="text-xs text-muted-foreground">{report.date_rapport || report.created_date?.slice(0, 10)}</div>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium flex-shrink-0 capitalize">
                  {report.statut || 'En cours'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
            {data.totals.dailyReports} rapport(s) au total
          </div>
        </div>
        </div>
    </div>
  );
}