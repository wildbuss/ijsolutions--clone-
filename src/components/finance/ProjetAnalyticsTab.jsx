import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import {
  Search, Clock, TrendingUp, AlertTriangle, Activity, Target,
  DollarSign, Gauge, BarChart2, Package, Truck, ShoppingCart,
  X, ChevronDown, Loader2, PieChart as PieIcon
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';

const COLORS = ['#f97316', '#06b6d4', '#10b981', '#8b5cf6', '#ec4899', '#eab308', '#3b82f6', '#ef4444'];
const STATUT_LIVRAISON_COLORS = {
  commandée: '#3b82f6', en_transit: '#f97316', reçue: '#10b981',
  partielle: '#eab308', retardée: '#ef4444', annulée: '#6b7280',
};
const fmt = (n) => n?.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }) ?? '$0';
const tooltipStyle = {
  contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '12px' }
};

function KPICard({ label, value, icon: Icon, color = 'text-primary', subtext = '' }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-2">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center bg-muted/40 ${color}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
        {subtext && <p className="text-xs text-muted-foreground/70 mt-0.5">{subtext}</p>}
      </div>
    </div>
  );
}

function GaugeBar({ label, used, total }) {
  const pct = total > 0 ? Math.min((used / total) * 100, 100) : 0;
  const over = used > total && total > 0;
  const barColor = over ? 'bg-red-500' : pct > 80 ? 'bg-orange-400' : 'bg-primary';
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
    <div className="flex items-center gap-2 mb-3">
      <Icon className={`w-5 h-5 ${color}`} />
      <h2 className="text-base font-bold text-foreground">{title}</h2>
    </div>
  );
}

// ─── Sections analytics ───────────────────────────────────────────────────────

function HeuresSection({ activities, dossiers, reports }) {
  const totalHeuresBudgetees = activities.reduce((s, a) => s + (a.max_heures || 0), 0);
  const totalHeuresUtilisees = activities.reduce((s, a) => s + (a.heures_utilisees_cache || 0), 0);
  const depassees = activities.filter(a => (a.heures_utilisees_cache || 0) > (a.max_heures || 0)).length;
  const pctUtilise = totalHeuresBudgetees > 0 ? ((totalHeuresUtilisees / totalHeuresBudgetees) * 100).toFixed(1) : '0.0';

  const activitiesBarData = activities.filter(a => a.max_heures > 0)
    .sort((a, b) => (b.heures_utilisees_cache || 0) - (a.heures_utilisees_cache || 0))
    .slice(0, 8)
    .map(a => ({
      name: (a.titre || a.numero || 'N/A').substring(0, 14),
      Utilisé: +(a.heures_utilisees_cache || 0).toFixed(1),
      Restant: +Math.max(0, (a.max_heures || 0) - (a.heures_utilisees_cache || 0)).toFixed(1),
    }));

  const budgetPieData = activities.filter(a => a.max_heures > 0)
    .map(a => ({ name: (a.titre || a.numero || 'N/A').substring(0, 12), value: a.max_heures || 0 }))
    .sort((a, b) => b.value - a.value).slice(0, 5);

  const progressionData = reports.slice(-30).map((r, i) => ({
    date: r.date_rapport ? new Date(r.date_rapport).toLocaleDateString('fr-CA', { month: 'short', day: 'numeric' }) : `J${i}`,
    heures: r.heures_total || 0,
  })).reduce((acc, d) => {
    const cumul = (acc[acc.length - 1]?.cumul || 0) + d.heures;
    return [...acc, { ...d, cumul }];
  }, []);

  return (
    <section className="space-y-4">
      <SectionTitle icon={Clock} title="Main d'œuvre & Budget heures" color="text-cyan-600" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard label="Dossiers finance" value={dossiers.length} icon={DollarSign} color="text-blue-600" />
        <KPICard label="Heures budgétées" value={totalHeuresBudgetees.toFixed(0) + 'h'} icon={Clock} color="text-cyan-600" />
        <KPICard label="Heures utilisées" value={totalHeuresUtilisees.toFixed(0) + 'h'} icon={TrendingUp}
          color={parseFloat(pctUtilise) > 90 ? 'text-red-500' : 'text-orange-500'} subtext={`${pctUtilise}% du budget`} />
        <KPICard label="Activités dépassées" value={depassees} icon={AlertTriangle}
          color={depassees > 0 ? 'text-red-600' : 'text-green-600'} />
      </div>

      {depassees > 0 && (
        <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm font-semibold text-red-900 dark:text-red-300">{depassees} activité{depassees > 1 ? 's' : ''} en dépassement de budget</p>
        </div>
      )}

      {activities.filter(a => a.max_heures > 0).length > 0 && (
        <div className="bg-card rounded-xl border border-border p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Consommation par activité</h3>
          <div className="space-y-3">
            {activities.filter(a => a.max_heures > 0)
              .sort((a, b) => (b.heures_utilisees_cache || 0) - (a.heures_utilisees_cache || 0))
              .slice(0, 10)
              .map((a, i) => <GaugeBar key={a.id || i} label={a.titre || a.numero || `Activité ${i + 1}`} used={a.heures_utilisees_cache || 0} total={a.max_heures || 0} />)}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {activitiesBarData.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" /> Consommation (Top 8)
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
              <Target className="w-4 h-4 text-cyan-500" /> Répartition budget (Top 5)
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
            <TrendingUp className="w-4 h-4 text-orange-500" /> Progression cumulée (30 derniers jours)
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={progressionData}>
              <defs>
                <linearGradient id="gradH2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
              <YAxis stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
              <Tooltip {...tooltipStyle} formatter={(v) => `${v}h`} />
              <Area type="monotone" dataKey="cumul" stroke="hsl(var(--primary))" fill="url(#gradH2)" name="Heures cumulées" strokeWidth={2} dot={{ r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function LivraisonsSection({ livraisons }) {
  const montantTotalCmd = livraisons.reduce((s, l) => s + (l.montant || 0), 0);
  const livraisonsRecues = livraisons.filter(l => l.statut === 'reçue').length;
  const livraisonsRetardees = livraisons.filter(l => l.statut === 'retardée').length;
  const livraisonsEnTransit = livraisons.filter(l => l.statut === 'en_transit').length;

  const livraisonStatutData = Object.entries(
    livraisons.reduce((acc, l) => { const s = l.statut || 'commandée'; acc[s] = (acc[s] || 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name, value }));

  const livraisonMontantData = livraisons.filter(l => l.montant > 0)
    .sort((a, b) => b.montant - a.montant).slice(0, 8)
    .map(l => ({ name: (l.titre || l.numero_bon || 'N/A').substring(0, 14), montant: l.montant || 0, statut: l.statut }));

  return (
    <section className="space-y-4">
      <SectionTitle icon={Truck} title="Livraisons & Bons de commande" color="text-orange-500" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard label="Total commandes" value={livraisons.length} icon={ShoppingCart} color="text-blue-600" subtext={fmt(montantTotalCmd)} />
        <KPICard label="Reçues" value={livraisonsRecues} icon={Package} color="text-green-600"
          subtext={`${livraisons.length ? ((livraisonsRecues / livraisons.length) * 100).toFixed(0) : 0}% complétées`} />
        <KPICard label="En transit" value={livraisonsEnTransit} icon={Truck} color="text-orange-500" />
        <KPICard label="Retardées" value={livraisonsRetardees} icon={AlertTriangle}
          color={livraisonsRetardees > 0 ? 'text-red-600' : 'text-green-600'} />
      </div>

      {livraisonsRetardees > 0 && (
        <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-orange-800 dark:text-orange-300 font-medium">
            {livraisonsRetardees} livraison{livraisonsRetardees > 1 ? 's' : ''} en retard.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {livraisonStatutData.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-orange-500" /> Répartition par statut
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={livraisonStatutData} cx="50%" cy="50%" outerRadius={85}
                  dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                  {livraisonStatutData.map((entry, i) => <Cell key={i} fill={STATUT_LIVRAISON_COLORS[entry.name] || COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
        {livraisonMontantData.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-500" /> Montant par bon (Top 8)
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={livraisonMontantData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" stroke="var(--muted-foreground)" style={{ fontSize: 10 }}
                  tickFormatter={v => v.toLocaleString('fr-CA', { maximumFractionDigits: 0 })} />
                <YAxis type="category" dataKey="name" width={90} stroke="var(--muted-foreground)" style={{ fontSize: 10 }} />
                <Tooltip {...tooltipStyle} formatter={(v) => fmt(v)} />
                <Bar dataKey="montant" radius={[0, 4, 4, 0]}>
                  {livraisonMontantData.map((entry, i) => <Cell key={i} fill={STATUT_LIVRAISON_COLORS[entry.statut] || COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {livraisons.length > 0 ? (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">Détail des bons de commande</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/30">
                <tr>
                  {['N° Bon', 'Description', 'Fournisseur', 'Montant', 'Statut', 'Livraison prévue'].map(h => (
                    <th key={h} className="text-left px-4 py-2 font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {livraisons.sort((a, b) => (b.montant || 0) - (a.montant || 0)).map((l, i) => (
                  <tr key={l.id || i} className="border-t border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2 font-mono font-medium text-foreground">{l.numero_bon || '—'}</td>
                    <td className="px-4 py-2 text-foreground truncate max-w-[160px]">{l.titre || '—'}</td>
                    <td className="px-4 py-2 text-muted-foreground">{l.fournisseur || '—'}</td>
                    <td className="px-4 py-2 font-semibold text-foreground">{l.montant ? fmt(l.montant) : '—'}</td>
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
                  <td className="px-4 py-2 text-xs font-bold text-foreground">{fmt(montantTotalCmd)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-center py-10 text-muted-foreground text-sm bg-muted/20 rounded-xl">Aucun bon de commande enregistré.</div>
      )}
    </section>
  );
}

function StockSection({ stocks }) {
  const valeurStock = stocks.reduce((s, st) => s + ((st.quantite_stock || 0) * (st.prix_unitaire || 0)), 0);
  const stockCritiques = stocks.filter(st => (st.quantite_stock || 0) <= (st.quantite_min || 0) && st.quantite_min > 0).length;

  const stockCatData = Object.entries(
    stocks.reduce((acc, s) => {
      const cat = s.categorie || 'autre';
      acc[cat] = (acc[cat] || 0) + ((s.quantite_stock || 0) * (s.prix_unitaire || 0));
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value: +value.toFixed(0) }));

  return (
    <section className="space-y-4">
      <SectionTitle icon={Package} title="Stock chantier" color="text-blue-600" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard label="Articles en stock" value={stocks.length} icon={Package} color="text-blue-600" />
        <KPICard label="Valeur totale" value={fmt(valeurStock)} icon={DollarSign} color="text-green-600" />
        <KPICard label="Articles critiques" value={stockCritiques} icon={AlertTriangle}
          color={stockCritiques > 0 ? 'text-red-600' : 'text-green-600'} subtext="sous le seuil min" />
        <KPICard label="Catégories" value={[...new Set(stocks.map(s => s.categorie).filter(Boolean))].length} icon={BarChart2} color="text-purple-600" />
      </div>

      {stockCritiques > 0 && (
        <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm font-semibold text-red-900 dark:text-red-300">{stockCritiques} article{stockCritiques > 1 ? 's' : ''} sous le seuil minimum — réapprovisionnement recommandé.</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {stockCatData.length > 0 && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-blue-500" /> Valeur par catégorie
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={stockCatData} cx="50%" cy="50%" outerRadius={80}
                  dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {stockCatData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip {...tooltipStyle} formatter={(v) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
        {stocks.filter(s => s.quantite_min > 0).length > 0 && (
          <div className="bg-card rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Gauge className="w-4 h-4 text-purple-500" /> Niveaux de stock (Top 8)
            </h3>
            <div className="space-y-2.5">
              {stocks.filter(s => s.quantite_min > 0)
                .sort((a, b) => {
                  const ra = a.quantite_min > 0 ? (a.quantite_stock || 0) / a.quantite_min : 99;
                  const rb = b.quantite_min > 0 ? (b.quantite_stock || 0) / b.quantite_min : 99;
                  return ra - rb;
                }).slice(0, 8).map((s, i) => {
                  const pct = s.quantite_min > 0 ? Math.min(((s.quantite_stock || 0) / s.quantite_min) * 100, 100) : 100;
                  const critical = (s.quantite_stock || 0) <= (s.quantite_min || 0);
                  return (
                    <div key={s.id || i} className="space-y-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-medium truncate max-w-[55%] ${critical ? 'text-red-500' : 'text-foreground'}`}>{s.nom}</span>
                        <span className="text-muted-foreground">{s.quantite_stock}{s.unite ? ` ${s.unite}` : ''} / min {s.quantite_min}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className={`h-full rounded-full ${critical ? 'bg-red-500' : pct < 50 ? 'bg-orange-400' : 'bg-green-500'}`} style={{ width: pct + '%' }} />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {stocks.length > 0 ? (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">Inventaire complet</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/30">
                <tr>
                  {['Article', 'Catégorie', 'Qté stock', 'Qté min', 'Prix unit.', 'Valeur', 'Statut'].map(h => (
                    <th key={h} className={`${h === 'Qté stock' || h === 'Qté min' || h === 'Prix unit.' || h === 'Valeur' ? 'text-right' : 'text-left'} px-4 py-2 font-semibold text-muted-foreground`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stocks.sort((a, b) => ((b.quantite_stock * b.prix_unitaire) || 0) - ((a.quantite_stock * a.prix_unitaire) || 0)).map((s, i) => {
                  const critical = (s.quantite_stock || 0) <= (s.quantite_min || 0) && s.quantite_min > 0;
                  const valeur = (s.quantite_stock || 0) * (s.prix_unitaire || 0);
                  return (
                    <tr key={s.id || i} className="border-t border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2 font-medium text-foreground">{s.nom}</td>
                      <td className="px-4 py-2 text-muted-foreground capitalize">{s.categorie || '—'}</td>
                      <td className={`px-4 py-2 text-right font-semibold ${critical ? 'text-red-500' : 'text-foreground'}`}>{s.quantite_stock || 0} {s.unite || ''}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{s.quantite_min || 0}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{s.prix_unitaire ? s.prix_unitaire.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD' }) : '—'}</td>
                      <td className="px-4 py-2 text-right font-semibold text-foreground">{valeur > 0 ? fmt(valeur) : '—'}</td>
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
                  <td className="px-4 py-2 text-right text-xs font-bold text-foreground">{fmt(valeurStock)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-center py-10 text-muted-foreground text-sm bg-muted/20 rounded-xl">Aucun article de stock enregistré.</div>
      )}
    </section>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────

const SECTIONS = [
  { id: 'all', label: 'Tout' },
  { id: 'heures', label: "Main d'œuvre" },
  { id: 'livraisons', label: 'Livraisons' },
  { id: 'stock', label: 'Stock' },
];

export default function ProjetAnalyticsTab({ projets }) {
  const [search, setSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedProjet, setSelectedProjet] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeSection, setActiveSection] = useState('all');
  const [projetData, setProjetData] = useState(null);
  const dropdownRef = useRef(null);

  const filteredProjets = projets.filter(p => {
    const name = p.name || p.nom || p.display_name || '';
    const numero = p.numero || '';
    return name.toLowerCase().includes(search.toLowerCase()) || numero.toLowerCase().includes(search.toLowerCase());
  });

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectProjet = async (projet) => {
    setSelectedProjet(projet);
    setSearch(projet.name || projet.nom || projet.display_name || '');
    setShowDropdown(false);
    setProjetData(null);
    setActiveSection('all');
    setLoadingData(true);

    const id = projet.id;
    const [dossiers, livraisons, stocks] = await Promise.all([
      base44.entities.FinanceDossier.filter({ projet_id: id }).catch(() => []),
      base44.entities.Livraison.filter({ projet_id: id }).catch(() => []),
      base44.entities.StockChantier.filter({ projet_id: id }).catch(() => []),
    ]);

    let activities = [], reports = [];
    if (dossiers.length > 0) {
      const [allActs, allReps] = await Promise.all([
        Promise.all(dossiers.map(d => base44.entities.FinanceActivity.filter({ dossier_id: d.id }).catch(() => []))),
        Promise.all(dossiers.map(d => base44.entities.DailyReport.filter({ dossier_id: d.id }).catch(() => []))),
      ]);
      activities = allActs.flat();
      reports = allReps.flat().sort((a, b) => (a.date_rapport || '').localeCompare(b.date_rapport || ''));
    }

    setProjetData({ dossiers, livraisons, stocks, activities, reports });
    setLoadingData(false);
  };

  const clearSelection = () => {
    setSelectedProjet(null);
    setSearch('');
    setProjetData(null);
  };

  const show = (s) => activeSection === 'all' || activeSection === s;

  return (
    <div className="space-y-6">
      {/* Recherche projet */}
      <div className="relative" ref={dropdownRef}>
        <label className="text-sm font-medium text-foreground block mb-1.5">Sélectionner un projet</label>
        <div className="relative flex items-center">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setShowDropdown(true); if (!e.target.value) clearSelection(); }}
            onFocus={() => setShowDropdown(true)}
            placeholder="Rechercher par nom ou numéro de projet…"
            className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {selectedProjet ? (
            <button onClick={clearSelection} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          ) : (
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          )}
        </div>

        {showDropdown && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg z-20 max-h-60 overflow-y-auto">
            {filteredProjets.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted-foreground">Aucun projet trouvé</div>
            ) : filteredProjets.map(p => (
              <button key={p.id} onClick={() => selectProjet(p)}
                className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors text-sm ${selectedProjet?.id === p.id ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'}`}>
                <span className="font-medium">{p.name || p.nom || p.display_name}</span>
                {p.numero && <span className="ml-2 text-xs text-muted-foreground font-mono">{p.numero}</span>}
                <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${p.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {p.statut || 'actif'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading */}
      {loadingData && (
        <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Chargement des analytics…</span>
        </div>
      )}

      {/* Empty state */}
      {!selectedProjet && !loadingData && (
        <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-3">
          <Search className="w-10 h-10 opacity-30" />
          <p className="text-sm">Sélectionnez un projet pour afficher ses analytics complètes.</p>
        </div>
      )}

      {/* Résultats */}
      {projetData && !loadingData && (
        <>
          {/* Header projet */}
          <div className="flex items-center gap-3 p-4 bg-primary/5 border border-primary/20 rounded-xl">
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-foreground">{selectedProjet.name || selectedProjet.nom || selectedProjet.display_name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedProjet.numero && <span className="font-mono mr-2">{selectedProjet.numero}</span>}
                {projetData.dossiers.length} dossier{projetData.dossiers.length !== 1 ? 's' : ''} ·{' '}
                {projetData.livraisons.length} livraison{projetData.livraisons.length !== 1 ? 's' : ''} ·{' '}
                {projetData.stocks.length} article{projetData.stocks.length !== 1 ? 's' : ''} stock
              </p>
            </div>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold flex-shrink-0 ${selectedProjet.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
              {selectedProjet.statut || 'actif'}
            </span>
          </div>

          {/* Filtres de section */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {SECTIONS.map(s => (
              <button key={s.id} onClick={() => setActiveSection(s.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeSection === s.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}>
                {s.label}
              </button>
            ))}
          </div>

          {/* Sections */}
          <div className="space-y-8">
            {show('heures') && <HeuresSection activities={projetData.activities} dossiers={projetData.dossiers} reports={projetData.reports} />}
            {show('livraisons') && <LivraisonsSection livraisons={projetData.livraisons} />}
            {show('stock') && <StockSection stocks={projetData.stocks} />}
          </div>
        </>
      )}
    </div>
  );
}