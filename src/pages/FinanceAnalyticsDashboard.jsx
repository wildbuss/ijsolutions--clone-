import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  AlertTriangle, TrendingDown, TrendingUp, Clock, DollarSign, Zap,
  RefreshCw, Activity, Target, Gauge, FileDown, BarChart3
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { exportFinancierPDF } from '../lib/pdfExportFinancier';
import { notify } from '../lib/useNotifications';
import ProjetAnalyticsTab from '../components/finance/ProjetAnalyticsTab';

const COLORS = ['#f97316', '#06b6d4', '#10b981', '#8b5cf6', '#ec4899', '#0d9488', '#3b82f6', '#f59e0b'];
const fmt = (n) => n?.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }) ?? '$0';

// ─── Composants Analytics Heures ────────────────────────────────────────────

function PredictiveAlert({ dossier, activities, reports }) {
  if (!dossier || activities.length === 0) return null;
  const totalMax = activities.reduce((sum, a) => sum + (a.max_heures || 0), 0);
  const totalUsed = activities.reduce((sum, a) => sum + (a.heures_utilisees_cache || 0), 0);
  const finPrevue = dossier.date_fin_prevue
    ? new Date(dossier.date_fin_prevue)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const maintenant = new Date();
  const jrsEcoules = Math.max(1, (maintenant - new Date(dossier.created_date)) / (24 * 60 * 60 * 1000));
  const jrsRestants = Math.max(1, (finPrevue - maintenant) / (24 * 60 * 60 * 1000));
  const jrsTotal = jrsEcoules + jrsRestants;
  const rythmeActuel = totalUsed / jrsEcoules;
  const rythmeProjecte = totalMax / jrsTotal;
  const heuresALaFin = totalUsed + (rythmeActuel * jrsRestants);
  const depassement = heuresALaFin - totalMax;
  const pourcentDepassement = ((heuresALaFin / totalMax) * 100 - 100).toFixed(1);
  const enDanger = depassement > 0;
  const rythmeAlerte = rythmeActuel > rythmeProjecte * 1.1;
  return (
    <div className={`rounded-xl border-2 p-4 ${enDanger ? 'bg-red-50 border-red-200' : rythmeAlerte ? 'bg-orange-50 border-orange-200' : 'bg-green-50 border-green-200'}`}>
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${enDanger ? 'bg-red-100 text-red-600' : rythmeAlerte ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
          {enDanger ? <AlertTriangle className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
        </div>
        <div className="flex-1">
          <h3 className={`font-semibold text-sm ${enDanger ? 'text-red-900' : rythmeAlerte ? 'text-orange-900' : 'text-green-900'}`}>
            {enDanger ? 'Dépassement prédit du budget' : rythmeAlerte ? 'Rythme de consommation élevé' : 'Projet dans les clous'}
          </h3>
          <div className="space-y-1 mt-1">
            <p className="text-xs text-muted-foreground">
              Rythme actuel: <span className="font-semibold text-foreground">{rythmeActuel.toFixed(2)} h/j</span>
              {' '} vs prévu: <span className="font-semibold text-foreground">{rythmeProjecte.toFixed(2)} h/j</span>
            </p>
            {enDanger && <p className="text-xs text-red-700 font-medium">Projection: <span className="font-bold">{heuresALaFin.toFixed(0)}h</span> ({pourcentDepassement}% du budget)</p>}
            <p className="text-xs text-muted-foreground">Temps restant: <span className="font-semibold">{jrsRestants.toFixed(0)} jours</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConsumptionChart({ activities }) {
  const data = activities.filter(a => a.max_heures > 0)
    .sort((a, b) => (b.heures_utilisees_cache || 0) - (a.heures_utilisees_cache || 0))
    .slice(0, 8)
    .map(a => ({
      name: (a.titre || a.numero || 'N/A').substring(0, 12),
      utilisé: a.heures_utilisees_cache || 0,
      restant: Math.max(0, (a.max_heures || 0) - (a.heures_utilisees_cache || 0)),
    }));
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-4">
      <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
        <Activity className="w-4 h-4 text-primary" /> Consommation par activité (Top 8)
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="name" stroke="var(--muted-foreground)" style={{ fontSize: 11 }} />
          <YAxis stroke="var(--muted-foreground)" style={{ fontSize: 11 }} />
          <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="utilisé" fill="hsl(var(--primary))" />
          <Bar dataKey="restant" fill="hsl(var(--muted))" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ProgressionChart({ reports }) {
  const data = (reports || []).slice(-30).map((r, i) => ({
    date: r.date_rapport ? new Date(r.date_rapport).toLocaleDateString('fr-CA', { month: 'short', day: 'numeric' }) : `J${i}`,
    heures: r.heures_total || 0,
  })).reduce((acc, d) => {
    const cumul = (acc[acc.length - 1]?.cumul || 0) + d.heures;
    return [...acc, { ...d, cumul }];
  }, []);
  if (data.length === 0) return null;
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-4">
      <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-orange-500" /> Progression cumulée (30 derniers jours)
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorCumul" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="date" stroke="var(--muted-foreground)" style={{ fontSize: 11 }} />
          <YAxis stroke="var(--muted-foreground)" style={{ fontSize: 11 }} />
          <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
          <Area type="monotone" dataKey="cumul" stroke="hsl(var(--primary))" fill="url(#colorCumul)" name="Heures cumulées" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ProjectStatusGrid({ dossiers, allActivities, allReports }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {dossiers.slice(0, 6).map(d => {
        const acts = allActivities.filter(a => a.dossier_id === d.id);
        const reps = allReports.filter(r => r.dossier_id === d.id);
        const totalUsed = acts.reduce((s, a) => s + (a.heures_utilisees_cache || 0), 0);
        const totalMax = acts.reduce((s, a) => s + (a.max_heures || 0), 0);
        const pct = totalMax > 0 ? Math.round((totalUsed / totalMax) * 100) : 0;
        const over = totalUsed > totalMax;
        return (
          <div key={d.id} className="bg-card rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-foreground truncate">{d.titre || d.projet_nom}</h4>
                <p className="text-xs text-muted-foreground">{d.numero}</p>
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded-full flex-shrink-0 ${over ? 'bg-red-100 text-red-700' : pct > 80 ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>
                {pct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div className={`h-full rounded-full transition-all ${over ? 'bg-red-500' : pct > 80 ? 'bg-orange-400' : 'bg-green-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{totalUsed.toFixed(0)}h / {totalMax.toFixed(0)}h</span>
              <span className="text-muted-foreground">{reps.length} rapports</span>
            </div>
            {over && (
              <div className="flex items-center gap-1.5 px-2 py-1.5 bg-red-50 border border-red-200 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                <span className="text-xs font-medium text-red-700">Dépassement détecté</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BudgetDistributionChart({ activities }) {
  const data = activities.filter(a => a.max_heures > 0)
    .map(a => ({ name: (a.titre || a.numero || 'N/A').substring(0, 10), value: a.max_heures || 0 }))
    .sort((a, b) => b.value - a.value).slice(0, 5);
  if (data.length === 0) return null;
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-4">
      <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
        <Target className="w-4 h-4 text-cyan-500" /> Distribution du budget (Top 5)
      </h3>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" labelLine={false} label={({ name, value }) => `${name}: ${value.toFixed(0)}h`} outerRadius={80} dataKey="value">
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v) => `${v.toFixed(0)}h`} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function StatusKPI({ label, value, icon: Icon, color = 'text-primary', subtext = '' }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-2">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-muted/40 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
        {subtext && <p className="text-xs text-muted-foreground/70 mt-1">{subtext}</p>}
      </div>
    </div>
  );
}

// ─── Composants Budget ODCP/BT ───────────────────────────────────────────────

function BudgetKPI({ label, value, icon: Icon, color, bg }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-2`}>
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
      <div className={`text-lg font-bold ${color}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function BudgetTab({ projets, odcps, bts, budgets, loading }) {
  const [filterProjet, setFilterProjet] = useState('');
  const [exporting, setExporting] = useState(false);

  const projetData = projets.map(p => {
    const pOdcps = odcps.filter(o => o.projet_id === p.id);
    const pBts = bts.filter(b => b.projet_id === p.id);
    const budget = budgets.find(bg => bg.projet_id === p.id);
    const montantODCP = pOdcps.filter(o => o.statut === 'approuvé').reduce((s, o) => s + (o.montant_total || 0), 0);
    const montantBT = pBts.reduce((s, b) => s + (b.montant_total || 0), 0);
    const totalEngage = montantODCP + montantBT;
    const budgetInitial = budget?.budget_initial || 0;
    const resteDisponible = budgetInitial - totalEngage;
    const pctUtilise = budgetInitial > 0 ? Math.round((totalEngage / budgetInitial) * 100) : 0;
    return {
      id: p.id, name: p.name || p.nom || p.display_name, statut: p.statut, numero: p.numero,
      budgetInitial, montantODCP, montantBT, totalEngage, resteDisponible, pctUtilise,
      nbODCP: pOdcps.length, nbBT: pBts.length,
      alerte: budgetInitial > 0 && pctUtilise > 90,
    };
  });

  const filtered = filterProjet ? projetData.filter(p => p.id === filterProjet) : projetData;
  const totalBudget = filtered.reduce((s, p) => s + p.budgetInitial, 0);
  const totalEngage = filtered.reduce((s, p) => s + p.totalEngage, 0);
  const totalODCP = filtered.reduce((s, p) => s + p.montantODCP, 0);
  const totalBT = filtered.reduce((s, p) => s + p.montantBT, 0);
  const alerteCount = filtered.filter(p => p.alerte).length;

  const barData = filtered.slice(0, 10).map(p => ({
    name: (p.name || '').length > 14 ? (p.name || '').slice(0, 14) + '…' : (p.name || ''),
    Budget: p.budgetInitial, ODCP: p.montantODCP, BT: p.montantBT,
  }));

  const pieData = [
    { name: 'ODCP approuvés', value: totalODCP },
    { name: 'Bons de travail', value: totalBT },
    { name: 'Disponible', value: Math.max(0, totalBudget - totalEngage) },
  ].filter(d => d.value > 0);

  const handleExport = () => {
    setExporting(true);
    notify('Génération du rapport financier…', 'info');
    setTimeout(() => {
      exportFinancierPDF(filtered, { totalBudget, totalEngage, totalODCP, totalBT });
      notify('Rapport PDF exporté !', 'success');
      setExporting(false);
    }, 300);
  };

  return (
    <div className="space-y-6">
      {/* Filters + export */}
      <div className="flex items-center gap-2 flex-wrap">
        <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les projets</option>
          {projets.map(p => <option key={p.id} value={p.id}>{p.name || p.nom || p.display_name}</option>)}
        </select>
        <button onClick={handleExport} disabled={exporting || loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors disabled:opacity-50">
          <FileDown className="w-4 h-4" />
          <span className="hidden sm:inline">Export PDF</span>
        </button>
      </div>

      {alerteCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span><strong>{alerteCount} projet{alerteCount > 1 ? 's' : ''}</strong> dépassent 90 % de leur budget.</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <BudgetKPI label="Budget total" value={fmt(totalBudget)} icon={DollarSign} color="text-teal-600" bg="bg-teal-50" />
        <BudgetKPI label="Total engagé" value={fmt(totalEngage)} icon={TrendingUp} color="text-blue-600" bg="bg-blue-50" />
        <BudgetKPI label="ODCP approuvés" value={fmt(totalODCP)} icon={BarChart3} color="text-purple-600" bg="bg-purple-50" />
        <BudgetKPI label="Bons de travail" value={fmt(totalBT)} icon={TrendingDown} color="text-orange-600" bg="bg-orange-50" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Budget vs Engagé par projet</h3>
          {barData.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-8">Aucune donnée</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={v => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
                <Tooltip formatter={(v) => fmt(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Budget" fill="#0d9488" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ODCP" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="BT" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Répartition des dépenses</h3>
          {pieData.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-8">Aucune donnée</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" nameKey="name">
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => fmt(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="px-5 py-3 border-b border-border bg-muted/30">
          <h3 className="text-sm font-semibold text-foreground">Détail par projet</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {['Projet', 'Budget initial', 'ODCP approuvés', 'Bons de travail', 'Total engagé', 'Reste disponible', '% Utilisé'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground text-sm">Aucun projet avec données financières</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id} className={`hover:bg-muted/20 transition-colors ${p.alerte ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{p.name}</div>
                    {p.numero && <div className="text-xs text-muted-foreground">{p.numero}</div>}
                  </td>
                  <td className="px-4 py-3 text-foreground font-medium">{fmt(p.budgetInitial)}</td>
                  <td className="px-4 py-3 text-blue-600">{fmt(p.montantODCP)}</td>
                  <td className="px-4 py-3 text-orange-600">{fmt(p.montantBT)}</td>
                  <td className="px-4 py-3 font-semibold text-foreground">{fmt(p.totalEngage)}</td>
                  <td className={`px-4 py-3 font-medium ${p.resteDisponible < 0 ? 'text-red-600' : 'text-green-600'}`}>{fmt(p.resteDisponible)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-muted rounded-full h-2 min-w-[60px]">
                        <div className={`h-2 rounded-full transition-all ${p.pctUtilise > 90 ? 'bg-red-500' : p.pctUtilise > 70 ? 'bg-yellow-500' : 'bg-teal-500'}`} style={{ width: `${Math.min(p.pctUtilise, 100)}%` }} />
                      </div>
                      <span className={`text-xs font-medium ${p.pctUtilise > 90 ? 'text-red-600' : 'text-foreground'}`}>{p.pctUtilise}%</span>
                      {p.alerte && <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ─────────────────────────────────────────────────────────

const TABS = [
  { id: 'heures', label: 'Analytics Heures' },
  { id: 'budget', label: 'Budget ODCP / BT' },
  { id: 'projet', label: 'Analytics par projet' },
];

export default function FinanceAnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState('heures');
  const [dossiers, setDossiers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [reports, setReports] = useState([]);
  const [projets, setProjets] = useState([]);
  const [odcps, setOdcps] = useState([]);
  const [bts, setBts] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [d, a, r, ps, os, bs, bgs] = await Promise.all([
        base44.entities.FinanceDossier.list('-created_date', 100).catch(() => []),
        base44.entities.FinanceActivity.list('-created_date', 500).catch(() => []),
        base44.entities.DailyReport.list('-date_rapport', 500).catch(() => []),
        base44.entities.Projet.list('-created_date').catch(() => []),
        base44.entities.ODCP.list('-created_date', 500).catch(() => []),
        base44.entities.BonTravail.list('-created_date', 500).catch(() => []),
        base44.entities.BudgetProjet.list('-created_date', 200).catch(() => []),
      ]);
      setDossiers(Array.isArray(d) ? d : []);
      setActivities(Array.isArray(a) ? a : []);
      setReports(Array.isArray(r) ? r : []);
      setProjets(Array.isArray(ps) ? ps : []);
      setOdcps(Array.isArray(os) ? os : []);
      setBts(Array.isArray(bs) ? bs : []);
      setBudgets(Array.isArray(bgs) ? bgs : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const activeDossiers = dossiers.filter(d => d.statut === 'actif');
  const totalHeuresUtilisees = activities.reduce((s, a) => s + (a.heures_utilisees_cache || 0), 0);
  const totalHeuresBudgetees = activities.reduce((s, a) => s + (a.max_heures || 0), 0);
  const depassees = activities.filter(a => (a.heures_utilisees_cache || 0) > (a.max_heures || 0)).length;

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Analytics Finance</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeDossiers.length} dossier{activeDossiers.length !== 1 ? 's' : ''} actif{activeDossiers.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={load} disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border hover:bg-muted transition-colors text-sm font-medium disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Rafraîchir
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Chargement…</div>
      ) : activeTab === 'heures' ? (
        <div className="space-y-6">
          {/* KPIs heures */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatusKPI label="Dossiers actifs" value={activeDossiers.length} icon={DollarSign} color="text-blue-600" />
            <StatusKPI label="Heures budgétées" value={totalHeuresBudgetees.toFixed(0)} icon={Clock} color="text-cyan-600" />
            <StatusKPI label="Heures utilisées" value={totalHeuresUtilisees.toFixed(0)} icon={TrendingUp} color="text-orange-500"
              subtext={totalHeuresBudgetees > 0 ? `${((totalHeuresUtilisees / totalHeuresBudgetees) * 100).toFixed(1)}% du budget` : ''} />
            <StatusKPI label="Heures restantes" value={Math.max(0, totalHeuresBudgetees - totalHeuresUtilisees).toFixed(0)} icon={Gauge} color="text-green-600" />
            <StatusKPI label="Activités dépassées" value={depassees} icon={AlertTriangle} color="text-red-600" />
          </div>

          {activeDossiers.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-semibold text-foreground">Analyse Prédictive</h2>
              <PredictiveAlert dossier={activeDossiers[0]} activities={activities.filter(a => a.dossier_id === activeDossiers[0].id)} reports={reports.filter(r => r.dossier_id === activeDossiers[0].id)} />
            </div>
          )}

          <div className="space-y-3">
            <h2 className="font-semibold text-foreground">État des projets</h2>
            <ProjectStatusGrid dossiers={activeDossiers} allActivities={activities} allReports={reports} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {activities.length > 0 && (
              <>
                <ConsumptionChart activities={activities} />
                <BudgetDistributionChart activities={activities} />
              </>
            )}
          </div>

          {reports.length > 0 && <ProgressionChart reports={reports} />}
        </div>
      ) : activeTab === 'budget' ? (
        <BudgetTab projets={projets} odcps={odcps} bts={bts} budgets={budgets} loading={loading} />
      ) : (
        <ProjetAnalyticsTab projets={projets} />
      )}
    </div>
  );
}