import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { BarChart2, Clock, TrendingUp, AlertTriangle, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FinanceActivityService } from '@/lib/financeService';

export default function BudgetConsolide() {
  const [dossiers, setDossiers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProjet, setFilterProjet] = useState('');
  const [filterPeriode, setFilterPeriode] = useState('');

  useEffect(() => {
    Promise.all([
      base44.entities.FinanceDossier.list('-created_date', 200).catch(() => []),
      FinanceActivityService.listAll().catch(() => []),
    ]).then(([dos, acts]) => {
      setDossiers(Array.isArray(dos) ? dos : []);
      setActivities(Array.isArray(acts) ? acts : []);
      setLoading(false);
    });
  }, []);

  // Actifs seulement
  const dossiersActifs = dossiers.filter(d => d.statut === 'actif' || !d.statut);

  // Filtre projet (recherche texte)
  const dossiersFiltered = dossiersActifs.filter(d => {
    if (!filterProjet) return true;
    const q = filterProjet.toLowerCase();
    return (
      (d.titre || '').toLowerCase().includes(q) ||
      (d.projet_nom || '').toLowerCase().includes(q) ||
      (d.numero_projet || '').toLowerCase().includes(q)
    );
  });

  // Filtre période : créé dans le mois/trimestre/année sélectionné
  const dossiersFiltrePeriode = dossiersFiltered.filter(d => {
    if (!filterPeriode) return true;
    const created = d.created_date ? new Date(d.created_date) : null;
    if (!created) return false;
    const now = new Date();
    if (filterPeriode === 'mois') {
      return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
    }
    if (filterPeriode === 'trimestre') {
      const q = Math.floor(now.getMonth() / 3);
      const dq = Math.floor(created.getMonth() / 3);
      return dq === q && created.getFullYear() === now.getFullYear();
    }
    if (filterPeriode === 'annee') {
      return created.getFullYear() === now.getFullYear();
    }
    return true;
  });

  // Agréger heures par dossier
  const actsByDossier = activities.reduce((m, a) => {
    if (!m[a.dossier_id]) m[a.dossier_id] = { used: 0, max: 0 };
    m[a.dossier_id].used += (a.heures_utilisees_cache || 0);
    m[a.dossier_id].max  += (a.max_heures || 0);
    return m;
  }, {});

  // Totaux sur les dossiers filtrés
  const totalMax  = dossiersFiltrePeriode.reduce((s, d) => s + (actsByDossier[d.id]?.max  || 0), 0);
  const totalUsed = dossiersFiltrePeriode.reduce((s, d) => s + (actsByDossier[d.id]?.used || 0), 0);
  const pctGlobal = totalMax > 0 ? Math.round((totalUsed / totalMax) * 100) : 0;
  const nbDepassees = dossiersFiltrePeriode.filter(d => {
    const h = actsByDossier[d.id];
    return h && h.max > 0 && h.used > h.max;
  }).length;

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-xl p-5 space-y-3">
        <div className="h-5 w-48 bg-muted rounded animate-pulse" />
        <div className="h-24 bg-muted rounded-lg animate-pulse" />
      </div>
    );
  }

  if (dossiersActifs.length === 0) return null;

  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-primary" />
          <h2 className="font-semibold text-foreground text-sm">Budget consolidé — Dossiers actifs</h2>
        </div>
        <Link to="/finance" className="text-xs text-primary hover:underline flex items-center gap-1">
          Voir tous <ChevronRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 px-5 py-3 border-b border-border bg-muted/20">
        <input
          type="text"
          value={filterProjet}
          onChange={e => setFilterProjet(e.target.value)}
          placeholder="Filtrer par projet…"
          className="px-3 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-48"
        />
        <select
          value={filterPeriode}
          onChange={e => setFilterPeriode(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Toutes les périodes</option>
          <option value="mois">Ce mois-ci</option>
          <option value="trimestre">Ce trimestre</option>
          <option value="annee">Cette année</option>
        </select>
        {(filterProjet || filterPeriode) && (
          <button
            onClick={() => { setFilterProjet(''); setFilterPeriode(''); }}
            className="px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* KPIs globaux */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 divide-x divide-y sm:divide-y-0 divide-border border-b border-border">
        {[
          { label: 'Dossiers', value: dossiersFiltrePeriode.length, icon: BarChart2, color: 'text-primary' },
          { label: 'H allouées', value: totalMax + 'h', icon: Clock, color: 'text-blue-600' },
          { label: 'H consommées', value: totalUsed + 'h', icon: TrendingUp, color: pctGlobal > 90 ? 'text-red-500' : pctGlobal > 70 ? 'text-orange-500' : 'text-green-600' },
          { label: 'Dépassements', value: nbDepassees, icon: AlertTriangle, color: nbDepassees > 0 ? 'text-red-500' : 'text-gray-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 px-4 py-3">
            <Icon className={`w-4 h-4 flex-shrink-0 ${color}`} />
            <div>
              <p className={`text-lg font-bold ${color}`}>{value}</p>
              <p className="text-[10px] text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Barre globale */}
      {totalMax > 0 && (
        <div className="px-5 py-3 border-b border-border">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-muted-foreground">Consommation globale</span>
            <span className={`text-xs font-semibold ${pctGlobal > 100 ? 'text-red-500' : pctGlobal > 80 ? 'text-orange-500' : 'text-green-600'}`}>
              {pctGlobal}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${pctGlobal > 100 ? 'bg-red-500' : pctGlobal > 80 ? 'bg-orange-400' : 'bg-green-500'}`}
              style={{ width: Math.min(pctGlobal, 100) + '%' }}
            />
          </div>
        </div>
      )}

      {/* Liste dossiers */}
      {dossiersFiltrePeriode.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-muted-foreground">Aucun dossier correspondant</div>
      ) : (
        <div className="divide-y divide-border max-h-64 overflow-y-auto">
          {dossiersFiltrePeriode.map(d => {
            const h = actsByDossier[d.id];
            const used = h?.used || 0;
            const max  = h?.max  || 0;
            const pct  = max > 0 ? Math.round((used / max) * 100) : 0;
            const over = used > max && max > 0;
            return (
              <Link
                key={d.id}
                to={`/finance/${d.id}`}
                className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40 transition-colors group"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {d.titre || d.projet_nom || '—'}
                  </p>
                  {d.numero_projet && (
                    <p className="text-xs text-muted-foreground">{d.numero_projet}</p>
                  )}
                </div>
                {max > 0 ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden hidden sm:block">
                      <div
                        className={`h-full rounded-full ${over ? 'bg-red-500' : pct > 80 ? 'bg-orange-400' : 'bg-green-500'}`}
                        style={{ width: Math.min(pct, 100) + '%' }}
                      />
                    </div>
                    <span className={`text-xs font-semibold ${over ? 'text-red-500' : 'text-muted-foreground'}`}>
                      {used}h / {max}h
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground flex-shrink-0">—</span>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}