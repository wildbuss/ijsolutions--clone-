import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  MapPin, Users, AlertTriangle, Eye, ClipboardCheck,
  RefreshCw, ChevronDown, ChevronUp, Flame, CheckCircle2, Activity
} from 'lucide-react';

// Calcule le score de risque SSTE pour une zone donnée
function computeRiskScore(zone, incidents, observations, inspections) {
  const incZone = incidents.filter(i =>
    i.lieu && i.lieu.toLowerCase().includes(zone.toLowerCase()) &&
    (i.statut === 'ouvert' || i.statut === 'en_enquête')
  );
  const obsZone = observations.filter(o =>
    o.lieu && o.lieu.toLowerCase().includes(zone.toLowerCase()) &&
    (o.statut === 'ouverte' || o.statut === 'en_cours')
  );
  const inspZone = inspections.filter(ins =>
    ins.lieu && ins.lieu.toLowerCase().includes(zone.toLowerCase()) &&
    ins.statut !== 'complétée'
  );

  // Pondération : incident critique = 10, grave = 6, modéré = 3, mineur = 1
  const incScore = incZone.reduce((s, i) => {
    const w = { critique: 10, grave: 6, modéré: 3, mineur: 1 };
    return s + (w[i.gravite] ?? 1);
  }, 0);

  // Observations : critique=5, élevée=3, moyenne=1, faible=0.5
  const obsScore = obsZone.reduce((s, o) => {
    const w = { critique: 5, élevée: 3, moyenne: 1, faible: 0.5 };
    return s + (w[o.priorite] ?? 1);
  }, 0);

  return {
    score: incScore + obsScore,
    incidents: incZone,
    observations: obsZone,
    inspections: inspZone,
  };
}

function getRiskLevel(score) {
  if (score === 0) return { label: 'Aucun', color: 'bg-green-100 text-green-700 border-green-200', bar: 'bg-green-500', heat: 'from-green-50 to-green-100', dot: 'bg-green-500' };
  if (score <= 3) return { label: 'Faible', color: 'bg-blue-100 text-blue-700 border-blue-200', bar: 'bg-blue-400', heat: 'from-blue-50 to-blue-100', dot: 'bg-blue-400' };
  if (score <= 8) return { label: 'Modéré', color: 'bg-amber-100 text-amber-700 border-amber-200', bar: 'bg-amber-500', heat: 'from-amber-50 to-amber-100', dot: 'bg-amber-500' };
  if (score <= 15) return { label: 'Élevé', color: 'bg-orange-100 text-orange-700 border-orange-200', bar: 'bg-orange-500', heat: 'from-orange-50 to-orange-100', dot: 'bg-orange-500' };
  return { label: 'Critique', color: 'bg-red-100 text-red-700 border-red-200', bar: 'bg-red-600', heat: 'from-red-50 to-red-100', dot: 'bg-red-600' };
}

function ZoneCard({ zone, riskData, maxScore, personnel }) {
  const [expanded, setExpanded] = useState(false);
  const { score, incidents, observations, inspections } = riskData;
  const risk = getRiskLevel(score);
  const barWidth = maxScore > 0 ? Math.min(100, Math.round((score / maxScore) * 100)) : 0;
  const zonePersonnel = personnel.filter(p =>
    p.zone && p.zone.toLowerCase().includes(zone.toLowerCase())
  );

  return (
    <div className={`rounded-xl border overflow-hidden transition-all duration-200 ${risk.color}`}>
      {/* Heat gradient header */}
      <div className={`bg-gradient-to-r ${risk.heat} px-4 py-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 flex-shrink-0" />
            <span className="font-semibold text-sm truncate">{zone}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${risk.color}`}>
              {risk.label}
            </span>
            <button onClick={() => setExpanded(e => !e)} className="p-1 rounded-lg hover:bg-black/10 transition-colors">
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Score bar */}
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-2 bg-black/10 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${risk.bar}`} style={{ width: `${barWidth}%` }} />
          </div>
          <span className="text-xs font-bold w-8 text-right">
            {score > 0 ? score.toFixed(0) : '0'}
          </span>
        </div>

        {/* KPI pills */}
        <div className="flex flex-wrap gap-2 mt-2">
          {incidents.length > 0 && (
            <span className="flex items-center gap-1 text-xs bg-white/60 rounded-full px-2 py-0.5 font-medium">
              <AlertTriangle className="w-3 h-3 text-red-600" /> {incidents.length} incident{incidents.length > 1 ? 's' : ''}
            </span>
          )}
          {observations.length > 0 && (
            <span className="flex items-center gap-1 text-xs bg-white/60 rounded-full px-2 py-0.5 font-medium">
              <Eye className="w-3 h-3 text-teal-600" /> {observations.length} obs.
            </span>
          )}
          {inspections.length > 0 && (
            <span className="flex items-center gap-1 text-xs bg-white/60 rounded-full px-2 py-0.5 font-medium">
              <ClipboardCheck className="w-3 h-3 text-indigo-600" /> {inspections.length} insp.
            </span>
          )}
          {zonePersonnel.length > 0 && (
            <span className="flex items-center gap-1 text-xs bg-white/60 rounded-full px-2 py-0.5 font-medium">
              <Users className="w-3 h-3 text-purple-600" /> {zonePersonnel.length} pers.
            </span>
          )}
          {incidents.length === 0 && observations.length === 0 && (
            <span className="flex items-center gap-1 text-xs bg-white/60 rounded-full px-2 py-0.5 font-medium">
              <CheckCircle2 className="w-3 h-3 text-green-600" /> Aucun risque actif
            </span>
          )}
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="bg-white/80 dark:bg-card px-4 py-3 space-y-3 border-t border-current/10">
          {incidents.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-700 mb-1 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Incidents ouverts
              </p>
              <div className="space-y-1">
                {incidents.map(i => (
                  <div key={i.id} className="text-xs bg-red-50 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{stripHtml(i.titre)}</span>
                    <span className="text-red-600 font-semibold flex-shrink-0">{i.gravite}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {observations.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-teal-700 mb-1 flex items-center gap-1">
                <Eye className="w-3 h-3" /> Observations ouvertes
              </p>
              <div className="space-y-1">
                {observations.map(o => (
                  <div key={o.id} className="text-xs bg-teal-50 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{stripHtml(o.titre)}</span>
                    <span className="text-teal-600 font-semibold flex-shrink-0">{o.priorite}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {zonePersonnel.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-purple-700 mb-1 flex items-center gap-1">
                <Users className="w-3 h-3" /> Personnel affecté
              </p>
              <div className="flex flex-wrap gap-1.5">
                {zonePersonnel.map((p, i) => (
                  <span key={i} className="text-xs bg-purple-50 text-purple-700 rounded-full px-2.5 py-1 font-medium">
                    {p.nom} {p.classification ? `· ${p.classification}` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function HeatmapLegend() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="font-medium">Risque :</span>
      {[
        { label: 'Aucun', dot: 'bg-green-500' },
        { label: 'Faible', dot: 'bg-blue-400' },
        { label: 'Modéré', dot: 'bg-amber-500' },
        { label: 'Élevé', dot: 'bg-orange-500' },
        { label: 'Critique', dot: 'bg-red-600' },
      ].map(({ label, dot }) => (
        <div key={label} className="flex items-center gap-1">
          <div className={`w-2.5 h-2.5 rounded-full ${dot}`} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function VueChantier() {
  const { t } = useOutletContext();
  const [projets, setProjets] = useState([]);
  const [selectedProjet, setSelectedProjet] = useState(null);
  const [dbLocale, setDbLocale] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [observations, setObservations] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [bts, setBts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingProjets, setLoadingProjets] = useState(true);

  useEffect(() => {
    base44.entities.Projet.filter({ statut: 'actif' }, '-created_date').then(ps => {
      setProjets(ps);
      if (ps.length > 0) setSelectedProjet(ps[0]);
      setLoadingProjets(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedProjet) return;
    setLoading(true);
    const pid = selectedProjet.id;
    Promise.all([
      base44.entities.DbLocale.filter({ projet_id: pid }),
      base44.entities.Incident.filter({ projet_id: pid }),
      base44.entities.Observation.filter({ projet_id: pid }),
      base44.entities.Inspection.filter({ projet_id: pid }),
      base44.entities.BonTravail.filter({ projet_id: pid }),
    ]).then(([dbs, inc, obs, insp, bts]) => {
      setDbLocale(dbs[0] ?? null);
      setIncidents(inc);
      setObservations(obs);
      setInspections(insp);
      setBts(bts);
      setLoading(false);
    });
  }, [selectedProjet]);

  // Extraire toutes les zones depuis DbLocale + incidents/obs/insp
  const zones = (() => {
    const set = new Set();
    (dbLocale?.lieux ?? []).forEach(l => set.add(l));
    [...incidents, ...observations, ...inspections].forEach(item => {
      if (item.lieu) set.add(item.lieu);
    });
    return Array.from(set).filter(Boolean);
  })();

  // Extraire le personnel depuis les BTs actifs
  const personnel = bts.flatMap(bt =>
    (bt.main_oeuvre ?? []).map(mo => ({ ...mo, zone: bt.lieu }))
  );

  // Calculer les scores par zone
  const zonesWithRisk = zones.map(zone => ({
    zone,
    risk: computeRiskScore(zone, incidents, observations, inspections),
  })).sort((a, b) => b.risk.score - a.risk.score);

  const maxScore = Math.max(1, ...zonesWithRisk.map(z => z.risk.score));

  // KPIs globaux du projet
  const openIncidents = incidents.filter(i => i.statut === 'ouvert' || i.statut === 'en_enquête').length;
  const openObs = observations.filter(o => o.statut === 'ouverte' || o.statut === 'en_cours').length;
  const critiques = incidents.filter(i => i.gravite === 'critique' && (i.statut === 'ouvert' || i.statut === 'en_enquête')).length;
  const totalPersonnel = [...new Set(personnel.map(p => p.employe).filter(Boolean))].length;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Vue Chantier</h1>
            <p className="text-xs text-muted-foreground">Carte de chaleur SSTE par zone</p>
          </div>
        </div>
        <div className="sm:ml-auto flex items-center gap-2">
          {!loadingProjets && (
            <select
              value={selectedProjet?.id ?? ''}
              onChange={e => setSelectedProjet(projets.find(p => p.id === e.target.value) ?? null)}
              className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring font-medium"
            >
              {projets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <button
            onClick={() => { if (selectedProjet) setSelectedProjet({ ...selectedProjet }); }}
            className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loadingProjets ? (
        <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Chargement des projets…</div>
      ) : projets.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-16 text-center">
          <MapPin className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Aucun projet actif trouvé.</p>
        </div>
      ) : selectedProjet && (
        <>
          {/* Projet info */}
          <div className="bg-card rounded-xl border border-border p-4 mb-5 flex flex-wrap gap-4 items-center">
            <div className="flex-1 min-w-0">
              <div className="font-bold text-foreground text-base">{selectedProjet.name}</div>
              <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-3">
                {selectedProjet.client && <span>Client : {selectedProjet.client}</span>}
                {selectedProjet.adresse && <span>📍 {selectedProjet.adresse}</span>}
                {selectedProjet.responsable && <span>Responsable : {selectedProjet.responsable}</span>}
              </div>
            </div>
            <HeatmapLegend />
          </div>

          {/* KPI bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {[
              { label: 'Zones SSTE', value: zones.length, icon: MapPin, bg: 'bg-orange-100', color: 'text-orange-600' },
              { label: 'Incidents ouverts', value: openIncidents, icon: AlertTriangle, bg: 'bg-red-100', color: 'text-red-600' },
              { label: 'Observations ouvertes', value: openObs, icon: Eye, bg: 'bg-teal-100', color: 'text-teal-600' },
              { label: 'Zones critiques', value: critiques > 0 ? critiques : 0, icon: Flame, bg: critiques > 0 ? 'bg-red-100' : 'bg-green-100', color: critiques > 0 ? 'text-red-700' : 'text-green-700' },
            ].map(({ label, value, icon: Icon, bg, color }) => (
              <div key={label} className="bg-card rounded-xl border border-border p-4">
                <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center mb-2`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div className="text-2xl font-bold text-foreground">{value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
              </div>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-32 bg-card rounded-xl border border-border animate-pulse" />
              ))}
            </div>
          ) : zones.length === 0 ? (
            <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
              <Activity className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Aucune zone définie pour ce projet.</p>
              <p className="text-xs text-muted-foreground mt-1">Configurez les zones dans les paramètres du projet ou renseignez le lieu sur les incidents/observations.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-foreground text-sm flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500" />
                  Carte de chaleur — {zones.length} zone{zones.length > 1 ? 's' : ''}
                </h2>
                <span className="text-xs text-muted-foreground">Triées par risque décroissant</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {zonesWithRisk.map(({ zone, risk }) => (
                  <ZoneCard
                    key={zone}
                    zone={zone}
                    riskData={risk}
                    maxScore={maxScore}
                    personnel={personnel}
                  />
                ))}
              </div>

              {/* Personnel global */}
              {totalPersonnel > 0 && (
                <div className="mt-5 bg-card rounded-xl border border-border p-4">
                  <h3 className="font-semibold text-sm text-foreground mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-500" /> Personnel sur le chantier ({totalPersonnel} travailleurs)
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {[...new Set(personnel.map(p => p.employe).filter(Boolean))].map(nom => {
                      const p = personnel.find(x => x.employe === nom);
                      return (
                        <div key={nom} className="flex items-center gap-2 bg-muted/60 rounded-lg px-3 py-1.5 text-sm">
                          <div className="w-6 h-6 rounded-full bg-purple-200 text-purple-800 flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {nom[0]?.toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-foreground text-xs">{nom}</div>
                            {p?.zone && <div className="text-xs text-muted-foreground">{p.zone}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}