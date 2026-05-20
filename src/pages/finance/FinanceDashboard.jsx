import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate, useParams } from 'react-router-dom';
import { FinanceDossierService, FinanceRefService, FinanceActivityService, DailyReportService } from '../../lib/financeService';
import { notify } from '../../lib/useNotifications';
import { FINANCE_DOSSIER_STATUTS } from '../../lib/financeConstants';
import { Plus, Folder, Users, Clock, AlertTriangle, ChevronRight, X, BarChart2, TrendingUp, Trash2, RefreshCw, FolderKanban, Settings, Calendar } from 'lucide-react';
import FinanceSearchBar from '../../components/finance/FinanceSearchBar';

// ── Helpers ──────────────────────────────────────────────
function StatutBadge({ statut }) {
  const s = FINANCE_DOSSIER_STATUTS.find((x) => x.value === statut) || FINANCE_DOSSIER_STATUTS[0];
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.color}`}>{s.label}</span>);

}

function KpiCard({ label, value, icon: Icon, color = 'text-primary' }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-muted/40 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>);

}

// ── Modal création dossier ──────────────────────────────────────────────
function CreateDossierModal({ onClose, onCreated }) {
  const [projets, setProjets] = useState([]);
  const [selectedProjet, setSelectedProjet] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingProjets, setLoadingProjets] = useState(true);

  useEffect(() => {
    base44.entities.Projet.list('-created_date', 500).
    then((list) => {
      const actifs = (list || []).
      filter((p) => p.statut !== 'inactif' && p.statut !== 'terminé').
      sort((a, b) => (a.display_name || a.nom || '').localeCompare(b.display_name || b.nom || '', 'fr'));
      setProjets(actifs);
      setLoadingProjets(false);
    }).
    catch(() => setLoadingProjets(false));
  }, []);

  const handleCreate = async () => {
    if (!selectedProjet) return;
    const projet = projets.find((p) => p.id === selectedProjet);
    if (!projet) return;
    setLoading(true);
    try {
      // Générer un numéro séquentiel DOS-YYYY-NNN
      const existingList = await base44.entities.FinanceDossier.list('-created_date', 500).catch(() => []);
      const year = new Date().getFullYear();
      const thisYear = (existingList || []).filter((d) => d.numero && d.numero.startsWith('DOS-' + year));
      const nextSeq = String(thisYear.length + 1).padStart(3, '0');
      const numero = 'DOS-' + year + '-' + nextSeq;
      const dossier = await base44.entities.FinanceDossier.create({
        numero,
        projet_id: projet.id,
        projet_nom: projet.display_name || projet.nom || '',
        numero_projet: projet.numero || '',
        titre: projet.display_name || projet.nom || '',
        statut: 'actif'
      });
      if (!dossier || !dossier.id) {
        notify('Erreur lors de la création du dossier', 'error');
        return;
      }
      notify(`Dossier "${projet.display_name || projet.nom}" créé`, 'success');
      onCreated(dossier);
    } catch (e) {
      console.error('[CreateDossier]', e);
      notify('Erreur lors de la création : ' + (e?.message || String(e)), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Nouveau dossier Finance</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Projet *</label>
          {loadingProjets ?
          <p className="text-sm text-muted-foreground py-2">Chargement des projets…</p> :
          projets.length === 0 ?
          <p className="text-sm text-amber-500 py-2">Aucun projet actif trouvé. Créez d’abord un projet dans Paramètres.</p> :

          <select value={selectedProjet} onChange={(e) => setSelectedProjet(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30">
            
              <option value="">— Sélectionner un projet —</option>
              {projets.map((p) =>
            <option key={p.id} value={p.id}>
                  {p.numero ? `${p.numero} — ${p.display_name || p.nom}` : p.display_name || p.nom}
                </option>
            )}
            </select>
          }
          <p className="text-xs text-muted-foreground mt-1">Le nom et le numéro du projet seront figés à la création.</p>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose}
          className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleCreate} disabled={!selectedProjet || loading}
          className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            {loading ? 'Création…' : 'Créer le dossier'}
          </button>
        </div>
      </div>
    </div>);

}

// ── Page principale ───────────────────────────────────────
export default function FinanceDashboard() {
  const navigate = useNavigate();
  const { dossierId } = useParams(); // Récupérer le dossier si on vient d'une URL avec contexte
  const [dossiers, setDossiers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ statut: '', dateFrom: '', dateTo: '', dossier: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [allActivities, setAllActivities] = useState([]);
  const [allReports, setAllReports] = useState([]);
  const [allowDelete, setAllowDelete] = useState(() => {
    try {return localStorage.getItem('finance_allow_delete_dossier') === 'true';} catch {return false;}
  });

  useEffect(() => {
    const handler = () => setAllowDelete(localStorage.getItem('finance_allow_delete_dossier') === 'true');
    window.addEventListener('finance_delete_changed', handler);
    return () => window.removeEventListener('finance_delete_changed', handler);
  }, []);

  const [confirmDelete, setConfirmDelete] = useState(null); // dossier à supprimer
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [list, acts, rpts] = await Promise.all([
      base44.entities.FinanceDossier.list('-created_date', 200).catch((err) => {console.error('[load dossiers]', err);return [];}),
      FinanceActivityService.listAll().catch(() => []),
      DailyReportService.listAll().catch(() => [])]
      );
      setDossiers(Array.isArray(list) ? list : []);
      setAllActivities(Array.isArray(acts) ? acts : []);
      setAllReports(Array.isArray(rpts) ? rpts : []);
    } catch (err) {
      console.error('[FinanceDashboard load]', err);
      setDossiers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {load();}, []);

  const filtered = dossiers.filter((d) => {
    // Filtre recherche
    if (search) {
      const q = search.toLowerCase();
      const nom = (d.titre || d.projet_nom || d.azure_project_name || '').toLowerCase();
      const num = (d.numero || d.numero_projet || '').toLowerCase();
      if (!nom.includes(q) && !num.includes(q)) return false;
    }

    // Filtre statut
    if (filters.statut && d.statut !== filters.statut) return false;

    // Filtre dossier
    if (filters.dossier && d.id !== filters.dossier) return false;

    // Filtre dates
    if (filters.dateFrom || filters.dateTo) {
      const created = d.created_date ? new Date(d.created_date).toISOString().split('T')[0] : '';
      if (filters.dateFrom && created < filters.dateFrom) return false;
      if (filters.dateTo && created > filters.dateTo) return false;
    }

    return true;
  });

  // KPIs
  const nbActifs = dossiers.filter((d) => d.statut === 'actif').length;
  const nbArchives = dossiers.filter((d) => d.statut === 'archive').length;
  const nbSuspendus = dossiers.filter((d) => d.statut === 'suspendu').length;
  const totalMaxH = allActivities.reduce((s, a) => s + (a.max_heures || 0), 0);
  const totalUsedH = allActivities.reduce((s, a) => s + (a.heures_utilisees_cache || 0), 0);
  const nbDepassees = allActivities.filter((a) => (a.heures_utilisees_cache || 0) > (a.max_heures || 0)).length;
  // Mini-jauge par dossier : heures utilisées / max
  const actsByDossier = allActivities.reduce((m, a) => {
    if (!m[a.dossier_id]) m[a.dossier_id] = { used: 0, max: 0 };
    m[a.dossier_id].used += a.heures_utilisees_cache || 0;
    m[a.dossier_id].max += a.max_heures || 0;
    return m;
  }, {});

  const handleCreated = (dossier) => {
    setShowCreate(false);
    load();
    if (dossier?.id) {
      navigate('/finance/' + dossier.id);
    }
  };

  const handleDelete = async (dossier) => {
    setDeleting(true);
    try {
      // Suppression cascade: activités + rapports journaliers
      const [acts, rpts] = await Promise.all([
      FinanceActivityService.listByDossier(dossier.id).catch(() => []),
      DailyReportService.listByDossier(dossier.id).catch(() => [])]
      );
      await Promise.all([
      ...(acts || []).map((a) => base44.entities.FinanceActivity.delete(a.id).catch(() => {})),
      ...(rpts || []).map((r) => base44.entities.DailyReport.delete(r.id).catch(() => {}))]
      );
      await base44.entities.FinanceDossier.delete(dossier.id);
      notify('Dossier "' + (dossier.titre || dossier.projet_nom || dossier.numero) + '" supprimé', 'success');
      setConfirmDelete(null);
      load();
    } catch (e) {
      console.error('[handleDelete]', e);
      notify('Erreur lors de la suppression', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0 gap-3">
        <h1 className="text-lg font-semibold text-foreground">Tableau de bord Projet</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={load} disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors text-muted-foreground disabled:opacity-50"
          title="Rafraîchir la liste">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          



          
          <button type="button" onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm">
            <Plus className="w-4 h-4" />
            Dossier projet
          </button>
          {dossiers.length > 0 && (
            <button type="button" onClick={() => {
              if (dossiers.length === 1) {
                const proj = dossiers[0];
                navigate(`/projets/${proj.projet_id}/calendrier`);
              } else {
                // Si plusieurs dossiers, aller au calendrier SSTE
                navigate('/sste/calendrier');
              }
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-100 border border-orange-300 text-sm font-medium hover:bg-orange-200 transition-colors text-orange-700">
              <Calendar className="w-4 h-4" />
              Calendrier
            </button>
          )}
          <button type="button" onClick={() => navigate('/projets?new=1')}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">
            <Settings className="w-4 h-4" />
            Paramètres du projet
          </button>

          
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard label="Dossiers actifs" value={nbActifs} icon={Folder} color="text-green-600" />
          <KpiCard label="Suspendus" value={nbSuspendus} icon={AlertTriangle} color="text-orange-500" />
          <KpiCard label="Archivés" value={nbArchives} icon={Clock} color="text-gray-400" />
        </div>

        {/* Barre recherche et filtres */}
        <FinanceSearchBar
          onSearchChange={setSearch}
          onFiltersChange={setFilters}
          dossiers={dossiers}
          showDossierFilter={true} />
        

        {/* Tableau */}
        {loading ?
        <div className="text-sm text-muted-foreground text-center py-12">Chargement…</div> :
        filtered.length === 0 ?
        <div className="text-center py-16 space-y-3">
            <Folder className="w-12 h-12 text-muted-foreground/30 mx-auto" />
            <p className="text-sm text-muted-foreground">
              {search ? 'Aucun résultat' : 'Aucun dossier — créez-en un avec le bouton ci-dessus'}
            </p>
          </div> :

        <div className="bg-card rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Projet</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground hidden sm:table-cell">Code</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground hidden md:table-cell">Créé le</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground hidden sm:table-cell">Heures</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Statut</th>
                  <th className="px-4 py-3 w-12 text-right text-xs font-semibold text-muted-foreground">{allowDelete ? "Suppr." : ""}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((d) =>
              <tr key={d.id}
              onClick={() => navigate(`/finance/${d.id}`)}
              className="hover:bg-muted/30 cursor-pointer transition-colors group">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {d.titre || d.projet_nom || d.azure_project_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell font-mono text-xs">
                      {d.numero_projet || d.azure_project_code || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {d.created_date ? new Date(d.created_date).toLocaleDateString('fr-CA') : '—'}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {(() => {
                    const h = actsByDossier[d.id];
                    if (!h || h.max === 0) return <span className="text-xs text-muted-foreground">—</span>;
                    const pct = Math.round(h.used / h.max * 100);
                    const over = h.used > h.max;
                    return (
                      <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                                <div className={"h-full rounded-full " + (over ? "bg-red-500" : pct > 80 ? "bg-orange-400" : "bg-green-500")}
                            style={{ width: Math.min(pct, 100) + "%" }} />
                              </div>
                              <span className={"text-xs font-medium " + (over ? "text-red-500" : "text-muted-foreground")}>{pct}%</span>
                            </div>
                            <p className="text-xs text-muted-foreground">{h.used}h / {h.max}h</p>
                          </div>);

                  })()}
                    </td>
                    <td className="px-4 py-3">
                      <StatutBadge statut={d.statut} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {allowDelete &&
                  <button type="button"
                  onClick={() => setConfirmDelete(d)}
                  className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                  title="Supprimer ce dossier">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                  }
                    </td>
                  </tr>
              )}
              </tbody>
            </table>
          </div>
        }
      </div>

      {/* Modal confirmation suppression */}
      {confirmDelete &&
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-6 w-full max-w-sm space-y-4">
            <div className="flex items-center gap-2 text-destructive">
              <Trash2 className="w-5 h-5" />
              <h3 className="font-semibold text-base">Supprimer le dossier</h3>
            </div>
            <p className="text-sm text-foreground">
              Supprimer <span className="font-bold">{confirmDelete.titre || confirmDelete.projet_nom || confirmDelete.numero}</span> ?
            </p>
            <p className="text-xs text-muted-foreground">
              Toutes les activités et rapports journaliers associés seront aussi supprimés. Cette action est irréversible.
            </p>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setConfirmDelete(null)} disabled={deleting}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={() => handleDelete(confirmDelete)} disabled={deleting}
            className="flex-1 px-4 py-2 rounded-lg bg-destructive text-white text-sm font-medium hover:bg-destructive/90 transition-colors disabled:opacity-60">
                {deleting ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      }

      {showCreate &&
      <CreateDossierModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      }
    </div>);

}