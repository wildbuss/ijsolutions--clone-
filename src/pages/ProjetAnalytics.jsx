import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  ChevronLeft, RefreshCw, AlertTriangle, TrendingUp, Clock,
  DollarSign, Activity, Target, Gauge, Package, Truck,
  ShoppingCart, BarChart2, PieChart as PieIcon, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';

const COLORS = ['#f97316', '#06b6d4', '#10b981', '#8b5cf6', '#ec4899', '#eab308', '#3b82f6', '#ef4444'];

const STATUT_LIVRAISON_COLORS = {
  commandée: '#3b82f6',
  en_transit: '#f97316',
  reçue: '#10b981',
  partielle: '#eab308',
  retardée: '#ef4444',
  annulée: '#6b7280',
};

function KPICard({ label, value, icon: Icon, color = 'text-primary', subtext = '', trend = null }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-2">
      <div className="flex items-start justify-between">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center bg-muted/40 ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
        {trend !== null && (
          <span className={`text-xs font-semibold flex items-center gap-0.5 ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
            {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
        {subtext && <p className="text-xs text-muted-foreground/70 mt-0.5">{subtext}</p>}
      </div>
    </div>
  );
}

function GaugeBar({ label, used, total, color = 'bg-primary' }) {
  const pct = total > 0 ? Math.min((used / total) * 100, 100) : 0;
  const over = used > total && total > 0;
  const barColor = over ? 'bg-red-500' : pct > 80 ? 'bg-orange-400' : color;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-medium truncate max-w-[60%]">{label}</span>
        <span className={`font-semibold ${over ? 'text-red-500' : 'text-foreground'}`}>
          {used.toFixed(0)} / {total.toFixed(0)}h ({pct.toFixed(0)}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: pct + '%' }} />
      </div>
    </div>
  );
}

function SectionTitle({ icon: Icon, title, color = 'text-primary' }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon className={`w-5 h-5 ${color}`} />
      <h2 className="text-base font-bold text-foreground">{title}</h2>
    </div>
  );
}

const tooltipStyle = {
  contentStyle: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '12px',
  }
};

export default function ProjetAnalytics() {
  const { id } = useParams();
  const [projet, setProjet] = useState(null);
  const [dossiers, setDossiers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [reports, setReports] = useState([]);
  const [livraisons, setLivraisons] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('all');

  const load = async () => {
    setLoading(true);
    const [projets, dos, livs, stk] = await Promise.all([
      base44.entities.Projet.filter({ id }).catch(() => []),
      base44.entities.FinanceDossier.filter({ projet_id: id }).catch(() => []),
      base44.entities.Livraison.filter({ projet_id: id }).catch(() => []),
      base44.entities.StockChantier.filter({ projet_id: id }).catch(() => []),
    ]);

    setProjet(projets[0] || null);
    setDossiers(dos);
    setLivraisons(livs);
    setStocks(stk);

    if (dos.length > 0) {
      const [allActs, allReps] = await Promise.all([
        Promise.all(dos.map(d => base44.entities.FinanceActivity.filter({ dossier_id: d.id }).catch(() => []))),
        Promise.all(dos.map(d => base44.entities.DailyReport.filter({ dossier_id: d.id }).catch(() => []))),
      ]);
      setActivities(allActs.flat());
      setReports(allReps.flat().sort((a, b) => (a.date_rapport || '').localeCompare(b.date_rapport || '')));
    }

    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const totalHeuresBudgetees = activities.reduce((s, a) => s + (a.max_heures || 0), 0);
  const totalHeuresUtilisees = activities.reduce((s, a) => s + (a.heures_utilisees_cache || 0), 0);
  const depassees = activities.filter(a => (a.heures_utilisees_cache || 0) > (a.max_heures || 0)).length;
  const pctUtilise = totalHeuresBudgetees > 0 ? ((totalHeuresUtilisees / totalHeuresBudgetees) * 100).toFixed(1) : '0.0';

  const montantTotalCmd = livraisons.reduce((s, l) => s + (l.montant || 0), 0);
  const livraisonsRecues = livraisons.filter(l => l.statut === 'reçue').length;
  const livraisonsRetardees = livraisons.filter(l => l.statut === 'retardée').length;
  const livraisonsEnTransit = livraisons.filter(l => l.statut === 'en_transit').length;

  const valeurStock = stocks.reduce((s, st) => s + ((st.quantite_stock || 0) * (st.prix_unitaire || 0)), 0);
  const stockCritiques = stocks.filter(st => (st.quantite_stock || 0) <= (st.quantite_min || 0) && st.quantite_min > 0).length;

  const activitiesBarData = activities
    .filter(a => a.max_heures > 0)
    .sort((a, b) => (b.heures_utilisees_cache || 0) - (a.heures_utilisees_cache || 0))
    .slice(0, 8)
    .map(a => ({
      name: (a.titre || a.numero || 'N/A').substring(0, 14),
      Utilisé: +(a.heures_utilisees_cache || 0).toFixed(1),
      Restant: +Math.max(0, (a.max_heures || 0) - (a.heures_utilisees_cache || 0)).toFixed(1),
    }));

  const progressionData = reports
    .slice(-30)
    .map((r, i) => ({
      date: r.date_rapport
        ? new Date(r.date_rapport).toLocaleDateString('fr-CA', { month: 'short', day: 'numeric' })
        : `J${i}`,
      heures: r.heures_total || 0,
    }))
    .reduce((acc, d) => {
      const cumul = (acc[acc.length - 1]?.cumul || 0) + d.heures;
      return [...acc, { ...d, cumul }];
    }, []);

  const budgetPieData = activities
    .filter(a => a.max_heures > 0)
    .map(a => ({ name: (a.titre || a.numero || 'N/A').substring(0, 12), value: a.max_heures || 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const livraisonStatutData = Object.entries(
    livraisons.reduce((acc, l) => {
      const s = l.statut || 'commandée';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const livraisonMontantData = livraisons
    .filter(l => l.montant > 0)
    .sort((a, b) => b.montant - a.montant)
    .slice(0, 8)
    .map(l => ({
      name: (l.titre || l.numero_bon || 'N/A').substring(0, 14),
      montant: l.montant || 0,
      statut: l.statut,
    }));

  const stockCatData = Object.entries(
    stocks.reduce((acc, s) => {
      const cat = s.categorie || 'autre';
      acc[cat] = (acc[cat] || 0) + ((s.quantite_stock || 0) * (s.prix_unitaire || 0));
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value: +value.toFixed(0) }));

  const sections = [
    { id: 'all', label: 'Tout' },
    { id: 'heures', label: "Main d'œuvre" },
    { id: 'livraisons', label: 'Livraisons' },
    { id: 'stock', label: 'Stock' },
  ];

  const show = (s) => activeSection === 'all' || activeSection === s;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0 flex-wrap">
        <div className="flex items-center gap-3">
          <Link to={`/projets/${id}/detail`}
            className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground">
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-foreground">Analytics Projet</h1>
            {projet && <p className="text-xs text-muted-foreground">{projet.nom || projet.display_name}</p>}
          </div>
        </div>
        <button onClick={load} disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:bg-muted transition-colors text-sm font-medium disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Rafraîchir
        </button>
      </div>

      <div className="flex gap-2 px-6 py-3 border-b border-border bg-background/60 overflow-x-auto flex-shrink-0">
        {sections.map(s => (
          <button key={s.id} onClick={() => setActiveSection(s.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              activeSection === s.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {show('heures') && (
              <section className="space-y-4">
                <SectionTitle icon={Clock} title="Main d'œuvre & Budget heures" color="text-cyan-600" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <KPICard label="Dossiers finance" value={dossiers.length} icon={DollarSign} color="text-blue-600" />
                  <KPICard label="Heures budgétées" value={totalHeuresBudgetees.toFixed(0) + 'h'} icon={Clock} color="text-cyan-600" />
                  <KPICard label="Heures utilisées" value={totalHeuresUtilisees.toFixed(0) + 'h'} icon={TrendingUp}
                    color={parseFloat(pctUtilise) > 90 ? 'text-red-500' : 'text-orange-500'}
                    subtext={`${pctUtilise}% du budget`} />
                  <KPICard label="Activités dépassées" value={depassees} icon={AlertTriangle}
                    color={depassees > 0 ? 'text-red-600' : 'text-green-600'} />
                </div>

                {depassees > 0 && (
                  <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-red-900 dark:text-red-300">{depassees} activité{depassees > 1 ? 's' : ''} en dépassement de budget</p>
                      <p className="text-xs text-red-700 dark:text-red-400 mt-0.5">Vérifiez les activités concernées dans le dossier Finance.</p>
                    </div>
                  </div>
                )}

                {activities.filter(a => a.max_heures > 0).length > 0 && (
                  <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-foreground">Consommation par activité</h3>
                    <div className="space-y-3">
                      {activities.filter(a => a.max_heures > 0)
                        .sort((a, b) => (b.heures_utilisees_cache || 0) - (a.heures_utilisees_cache || 0))
                        .slice(0, 10)
                        .map((a, i) => (
                          <GaugeBar key={a.id || i}
                            label={a.titre || a.numero || `Activité ${i + 1}`}
                            used={a.heures_utilisees_cache || 0}
                            total={a.max_heures || 0} />
                        ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {activitiesBarData.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Activity className="w-4 h-4 text-primary" />
                        Consommation par activité (Top 8)
                      </h3>
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={activitiesBarData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                          <XAxis type="number" stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" width={90} stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                          <Tooltip {...tooltipStyle} formatter={(v) => `${v}h`} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="Utilisé" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                          <Bar dataKey="Restant" fill="hsl(var(--muted))" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {budgetPieData.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Target className="w-4 h-4 text-cyan-500" />
                        Répartition budget (Top 5)
                      </h3>
                      <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                          <Pie data={budgetPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                            dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                            {budgetPieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip {...tooltipStyle} formatter={(v) => `${v.toFixed(0)}h`} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {progressionData.length > 0 && (
                  <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-orange-500" />
                      Progression cumulée des heures (30 derniers jours)
                    </h3>
                    <ResponsiveContainer width="100%" height={240}>
                      <AreaChart data={progressionData}>
                        <defs>
                          <linearGradient id="gradHeures" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="date" stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                        <YAxis stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                        <Tooltip {...tooltipStyle} formatter={(v) => `${v}h`} />
                        <Area type="monotone" dataKey="cumul" stroke="hsl(var(--primary))"
                          fill="url(#gradHeures)" name="Heures cumulées" strokeWidth={2} dot={{ r: 3 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            )}

            {show('livraisons') && (
              <section className="space-y-4">
                <SectionTitle icon={Truck} title="Livraisons & Bons de commande" color="text-orange-500" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <KPICard label="Total commandes" value={livraisons.length} icon={ShoppingCart} color="text-blue-600"
                    subtext={montantTotalCmd.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })} />
                  <KPICard label="Reçues" value={livraisonsRecues} icon={Package} color="text-green-600"
                    subtext={`${livraisons.length ? ((livraisonsRecues / livraisons.length) * 100).toFixed(0) : 0}% complétées`} />
                  <KPICard label="En transit" value={livraisonsEnTransit} icon={Truck} color="text-orange-500" />
                  <KPICard label="Retardées" value={livraisonsRetardees} icon={AlertTriangle}
                    color={livraisonsRetardees > 0 ? 'text-red-600' : 'text-green-600'} />
                </div>

                {livraisonsRetardees > 0 && (
                  <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-orange-800 dark:text-orange-300 font-medium">
                      {livraisonsRetardees} livraison{livraisonsRetardees > 1 ? 's' : ''} en retard — vérifiez les bons de commande concernés.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {livraisonStatutData.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <PieIcon className="w-4 h-4 text-orange-500" />
                        Répartition par statut
                      </h3>
                      <ResponsiveContainer width="100%" height={240}>
                        <PieChart>
                          <Pie data={livraisonStatutData} cx="50%" cy="50%" outerRadius={85}
                            dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                            {livraisonStatutData.map((entry, i) => (
                              <Cell key={i} fill={STATUT_LIVRAISON_COLORS[entry.name] || COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip {...tooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {livraisonMontantData.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <BarChart2 className="w-4 h-4 text-blue-500" />
                        Montant par bon de commande (Top 8)
                      </h3>
                      <ResponsiveContainer width="100%" height={240}>
                        <BarChart data={livraisonMontantData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                          <XAxis type="number" stroke="var(--muted-foreground)" style={{ fontSize: 10 }}
                            tickFormatter={v => v.toLocaleString('fr-CA', { maximumFractionDigits: 0 })} />
                          <YAxis type="category" dataKey="name" width={90} stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                          <Tooltip {...tooltipStyle}
                            formatter={(v) => v.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })} />
                          <Bar dataKey="montant" radius={[0, 4, 4, 0]}>
                            {livraisonMontantData.map((entry, i) => (
                              <Cell key={i} fill={STATUT_LIVRAISON_COLORS[entry.statut] || COLORS[i % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {livraisons.length > 0 && (
                  <div className="bg-card rounded-xl border border-border overflow-hidden">
                    <div className="px-4 py-3 border-b border-border">
                      <h3 className="text-sm font-semibold text-foreground">Détail des bons de commande</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/30">
                          <tr>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">N° Bon</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Description</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Fournisseur</th>
                            <th className="text-right px-4 py-2 font-semibold text-muted-foreground">Montant</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Statut</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Livraison prévue</th>
                          </tr>
                        </thead>
                        <tbody>
                          {livraisons.sort((a, b) => (b.montant || 0) - (a.montant || 0)).map((l, i) => (
                            <tr key={l.id || i} className="border-t border-border/50 hover:bg-muted/20 transition-colors">
                              <td className="px-4 py-2 font-mono font-medium text-foreground">{l.numero_bon || '—'}</td>
                              <td className="px-4 py-2 text-foreground truncate max-w-[180px]">{l.titre || '—'}</td>
                              <td className="px-4 py-2 text-muted-foreground">{l.fournisseur || '—'}</td>
                              <td className="px-4 py-2 text-right font-semibold text-foreground">
                                {l.montant ? l.montant.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }) : '—'}
                              </td>
                              <td className="px-4 py-2">
                                <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                                  style={{ background: (STATUT_LIVRAISON_COLORS[l.statut] || '#6b7280') + '22', color: STATUT_LIVRAISON_COLORS[l.statut] || '#6b7280' }}>
                                  {l.statut || '—'}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-muted-foreground">
                                {l.date_livraison_prevue ? new Date(l.date_livraison_prevue + 'T12:00:00').toLocaleDateString('fr-CA') : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-muted/20 border-t border-border">
                          <tr>
                            <td colSpan={3} className="px-4 py-2 text-xs font-bold text-muted-foreground">TOTAL</td>
                            <td className="px-4 py-2 text-right text-xs font-bold text-foreground">
                              {montantTotalCmd.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })}
                            </td>
                            <td colSpan={2} />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {livraisons.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground text-sm bg-muted/20 rounded-xl">
                    Aucun bon de commande enregistré pour ce projet.
                  </div>
                )}
              </section>
            )}

            {show('stock') && (
              <section className="space-y-4">
                <SectionTitle icon={Package} title="Stock chantier" color="text-blue-600" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <KPICard label="Articles en stock" value={stocks.length} icon={Package} color="text-blue-600" />
                  <KPICard label="Valeur totale"
                    value={valeurStock.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })}
                    icon={DollarSign} color="text-green-600" />
                  <KPICard label="Articles critiques" value={stockCritiques} icon={AlertTriangle}
                    color={stockCritiques > 0 ? 'text-red-600' : 'text-green-600'} subtext="sous le seuil min" />
                  <KPICard label="Catégories" value={[...new Set(stocks.map(s => s.categorie).filter(Boolean))].length}
                    icon={BarChart2} color="text-purple-600" />
                </div>

                {stockCritiques > 0 && (
                  <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-red-900 dark:text-red-300">{stockCritiques} article{stockCritiques > 1 ? 's' : ''} sous le seuil minimum</p>
                      <p className="text-xs text-red-700 dark:text-red-400 mt-0.5">Réapprovisionnement recommandé.</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {stockCatData.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <PieIcon className="w-4 h-4 text-blue-500" />
                        Valeur par catégorie
                      </h3>
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie data={stockCatData} cx="50%" cy="50%" outerRadius={80}
                            dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                            {stockCatData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip {...tooltipStyle}
                            formatter={(v) => v.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {stocks.length > 0 && (
                    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Gauge className="w-4 h-4 text-purple-500" />
                        Niveaux de stock (Top 8)
                      </h3>
                      <div className="space-y-2.5">
                        {stocks.filter(s => s.quantite_min > 0)
                          .sort((a, b) => {
                            const ratioA = a.quantite_min > 0 ? (a.quantite_stock || 0) / a.quantite_min : 99;
                            const ratioB = b.quantite_min > 0 ? (b.quantite_stock || 0) / b.quantite_min : 99;
                            return ratioA - ratioB;
                          })
                          .slice(0, 8)
                          .map((s, i) => {
                            const pct = s.quantite_min > 0 ? Math.min(((s.quantite_stock || 0) / s.quantite_min) * 100, 100) : 100;
                            const critical = (s.quantite_stock || 0) <= (s.quantite_min || 0);
                            return (
                              <div key={s.id || i} className="space-y-0.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className={`font-medium truncate max-w-[55%] ${critical ? 'text-red-500' : 'text-foreground'}`}>{s.nom}</span>
                                  <span className="text-muted-foreground">
                                    {s.quantite_stock}{s.unite ? ` ${s.unite}` : ''} / min {s.quantite_min}{s.unite ? ` ${s.unite}` : ''}
                                  </span>
                                </div>
                                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                  <div className={`h-full rounded-full ${critical ? 'bg-red-500' : pct < 50 ? 'bg-orange-400' : 'bg-green-500'}`}
                                    style={{ width: pct + '%' }} />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {stocks.length > 0 && (
                  <div className="bg-card rounded-xl border border-border overflow-hidden">
                    <div className="px-4 py-3 border-b border-border">
                      <h3 className="text-sm font-semibold text-foreground">Inventaire complet</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/30">
                          <tr>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Article</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Catégorie</th>
                            <th className="text-right px-4 py-2 font-semibold text-muted-foreground">Qté stock</th>
                            <th className="text-right px-4 py-2 font-semibold text-muted-foreground">Qté min</th>
                            <th className="text-right px-4 py-2 font-semibold text-muted-foreground">Prix unit.</th>
                            <th className="text-right px-4 py-2 font-semibold text-muted-foreground">Valeur</th>
                            <th className="text-left px-4 py-2 font-semibold text-muted-foreground">Statut</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stocks.sort((a, b) => (b.quantite_stock * b.prix_unitaire || 0) - (a.quantite_stock * a.prix_unitaire || 0)).map((s, i) => {
                            const critical = (s.quantite_stock || 0) <= (s.quantite_min || 0) && s.quantite_min > 0;
                            const valeur = (s.quantite_stock || 0) * (s.prix_unitaire || 0);
                            return (
                              <tr key={s.id || i} className="border-t border-border/50 hover:bg-muted/20 transition-colors">
                                <td className="px-4 py-2 font-medium text-foreground">{s.nom}</td>
                                <td className="px-4 py-2 text-muted-foreground capitalize">{s.categorie || '—'}</td>
                                <td className={`px-4 py-2 text-right font-semibold ${critical ? 'text-red-500' : 'text-foreground'}`}>
                                  {s.quantite_stock || 0} {s.unite || ''}
                                </td>
                                <td className="px-4 py-2 text-right text-muted-foreground">{s.quantite_min || 0} {s.unite || ''}</td>
                                <td className="px-4 py-2 text-right text-muted-foreground">
                                  {s.prix_unitaire ? s.prix_unitaire.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD' }) : '—'}
                                </td>
                                <td className="px-4 py-2 text-right font-semibold text-foreground">
                                  {valeur > 0 ? valeur.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }) : '—'}
                                </td>
                                <td className="px-4 py-2">
                                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${critical ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                    {critical ? '⚠ Critique' : 'OK'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="bg-muted/20 border-t border-border">
                          <tr>
                            <td colSpan={5} className="px-4 py-2 text-xs font-bold text-muted-foreground">VALEUR TOTALE STOCK</td>
                            <td className="px-4 py-2 text-right text-xs font-bold text-foreground">
                              {valeurStock.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })}
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {stocks.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground text-sm bg-muted/20 rounded-xl">
                    Aucun article de stock enregistré pour ce projet.
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}