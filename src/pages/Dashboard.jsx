import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { useOutletContext, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { RefreshCw, Plus, AlertTriangle, CalendarCheck, FileText } from 'lucide-react';
import PullToRefresh from '../components/PullToRefresh';
import MeteoCanada from '../components/meteo/MeteoCanada';
import DashboardCalendar from '../components/dashboard/DashboardCalendar';
import BudgetConsolide from '../components/dashboard/BudgetConsolide';
import EcheanceAlertBanner from '../components/dashboard/EcheanceAlertBanner';

const STATUT_COLORS = {
  brouillon: 'bg-gray-100 text-gray-600',
  soumis: 'bg-blue-100 text-blue-700',
  approuvé: 'bg-green-100 text-green-700',
  approuve: 'bg-green-100 text-green-700',
  refusé: 'bg-red-100 text-red-700',
  'en_att_tarifs': 'bg-amber-100 text-amber-700',
  'en_att_revision': 'bg-orange-100 text-orange-700',
  complété: 'bg-green-100 text-green-700',
  planifiée: 'bg-blue-100 text-blue-700',
  en_cours: 'bg-amber-100 text-amber-700',
};

function StatutPill({ statut }) {
  const label = {
    brouillon: 'Brouillon', soumis: 'Soumis', approuvé: 'Approuvé', approuve: 'Approuvé',
    refusé: 'Refusé', en_att_tarifs: 'En attente tarifs', en_att_revision: 'En révision',
    complété: 'Complété', planifiée: 'Planifiée', en_cours: 'En cours',
  }[statut] || statut || '—';
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${STATUT_COLORS[statut] || 'bg-gray-100 text-gray-500'}`}>
      {label}
    </span>
  );
}

function CollapsibleSection({ id, title, icon: Icon, iconColor = 'text-primary', children }) {
  const key = `dashboard_section_${id}`;
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(key) !== 'false'; } catch { return true; }
  });
  const toggle = () => {
    const next = !open;
    try { localStorage.setItem(key, String(next)); } catch {}
    setOpen(next);
  };
  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={toggle}
        className="w-full flex items-center gap-2 px-5 py-4 hover:bg-muted/40 transition-colors text-left"
      >
        <Icon className={`w-4 h-4 ${iconColor} flex-shrink-0`} />
        <h2 className="font-semibold text-foreground text-sm flex-1">{title}</h2>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && <div className="border-t border-border">{children}</div>}
    </section>
  );
}

export default function Dashboard() {
  const { t } = useOutletContext();
  const [reunions, setReunions] = useState([]);
  const [dailyReports, setDailyReports] = useState([]);
  const [livrablesRetard, setLivrablesRetard] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadingRef = useRef(false);

  const [reunionsFull, setReunionsFull] = useState([]);
  const [livrablesFull, setLivrablesFull] = useState([]);

  const loadDashboard = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const today = new Date().toISOString().slice(0, 10);

    try {
      const [reu, liv, dr] = await Promise.all([
        base44.entities.Reunion.list('-date_reunion', 20),
        base44.entities.Livrable.list('-created_date', 100),
        base44.entities.DailyReport.list('-date_rapport', 5),
      ]);

      const retard = liv.filter(l =>
        l.date_echeance && l.date_echeance < today &&
        l.statut !== 'approuvé' && l.statut !== 'refusé'
      ).length;

      setReunions(reu.slice(0, 5));
      setReunionsFull(reu);
      setLivrablesFull(liv);
      setDailyReports(dr.slice(0, 5));
      setLivrablesRetard(retard);
    } catch (err) {
      console.error('[Dashboard] Load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      loadingRef.current = false;
    }
  };

  useEffect(() => { loadDashboard(); }, []);

  const handleRefresh = () => { setRefreshing(true); loadDashboard(); };

  const today = new Date().toLocaleDateString('fr-CA', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  return (
    <PullToRefresh onRefresh={loadDashboard}>
      <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Tableau de bord</h1>
            <p className="text-muted-foreground text-sm mt-1 capitalize">{today}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground disabled:opacity-50"
              title="Rafraîchir"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/projets?new=1"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" /> Nouveau projet
            </Link>
          </div>
        </div>

        {/* Bannière alertes échéances */}
        <EcheanceAlertBanner />

        {/* Météo */}
        <MeteoCanada />

        {/* KPI Livrables en retard */}
        {!loading && (
          <Link to="/livrables"
            className="flex items-center gap-4 px-5 py-4 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 transition-colors group">
            <div className="w-11 h-11 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0 group-hover:bg-red-200 transition-colors">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <div className="text-2xl font-bold text-red-600">{livrablesRetard}</div>
              <div className="text-sm font-medium text-red-700">
                livrable{livrablesRetard !== 1 ? 's' : ''} en retard
              </div>
            </div>
            <div className="ml-auto text-xs text-red-500 font-medium group-hover:text-red-700">Voir →</div>
          </Link>
        )}

        {/* 5 derniers rapports journaliers */}
        <CollapsibleSection id="rapports" title="5 derniers rapports journaliers" icon={FileText} iconColor="text-orange-600">
          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-14 bg-muted rounded-lg animate-pulse" />
              ))}
            </div>
          ) : dailyReports.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Aucun rapport journalier</div>
          ) : (
            <div className="divide-y divide-border">
              {dailyReports.map(r => (
                <div key={r.id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-3.5 h-3.5 text-orange-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {r.numero || r.dossier_titre || 'Rapport'}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {r.projet_nom || r.dossier_titre || '—'} · {r.date_rapport
                        ? new Date(r.date_rapport).toLocaleDateString('fr-CA', { day: '2-digit', month: 'short', year: 'numeric' })
                        : '—'}
                    </p>
                  </div>
                  <StatutPill statut={r.statut} />
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>

        {/* Budget consolidé */}
        <CollapsibleSection id="budget" title="Budget consolidé" icon={FileText} iconColor="text-green-600">
          <BudgetConsolide />
        </CollapsibleSection>

        {/* 5 dernières réunions */}
        <CollapsibleSection id="reunions" title="5 dernières réunions" icon={CalendarCheck} iconColor="text-purple-600">
          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-14 bg-muted rounded-lg animate-pulse" />
              ))}
            </div>
          ) : reunions.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Aucune réunion</div>
          ) : (
            <div className="divide-y divide-border">
              {reunions.map(r => (
                <div key={r.id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <CalendarCheck className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{r.titre || r.numero || 'Réunion'}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {r.projet_nom || r.projet_id || '—'} · {r.date_reunion
                        ? new Date(r.date_reunion).toLocaleDateString('fr-CA', { day: '2-digit', month: 'short', year: 'numeric' })
                        : '—'}
                    </p>
                  </div>
                  <StatutPill statut={r.statut_formulaire || r.statut} />
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>

        {/* Calendrier */}
        {!loading && (
          <DashboardCalendar reunions={reunionsFull} livrables={livrablesFull} />
        )}

      </div>
    </PullToRefresh>
  );
}