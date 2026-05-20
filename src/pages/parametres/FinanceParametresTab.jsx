import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';
import { FINANCE_DBLOCALE_TYPES } from '../../lib/financeConstants';
import { Plus, Trash2, Pencil, Check, X, Briefcase, Activity, MapPin, Cloud, RefreshCw, Lock, ShieldCheck } from 'lucide-react';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

// Charge TOUS les DbLocale une fois, filtre côté client — évite les problèmes de filter() sur mot-clé 'type'
async function loadAllDbLocale() {
  const all = await base44.entities.DbLocale.list('valeur', 2000).catch((e) => {
    console.error('[DbLocale list]', e);
    return [];
  });
  return Array.isArray(all) ? all : [];
}

function DbLocaleList({ type, label, icon: Icon, placeholder, allItems, onRefresh, refreshing }) {
  const items = (allItems || [])
    .filter(i => i.type === type)
    .sort((a, b) => (a.valeur || '').localeCompare(b.valeur || ''));

  const [newVal, setNewVal]   = useState('');
  const [editId, setEditId]   = useState(null);
  const [editVal, setEditVal] = useState('');
  const [loading, setLoading] = useState(false);

  const add = async () => {
    const v = newVal.trim();
    if (!v) return;
    setLoading(true);
    try {
      await base44.entities.DbLocale.create({
        type,
        valeur: v,
        actif: true,
        description: '',
        projet_id: '',
        projet_nom: '',
      });
      setNewVal('');
      await onRefresh();
      notify('"' + v + '" ajouté', 'success');
    } catch (e) {
      console.error('[DbLocaleList add]', e);
      notify('Erreur: ' + (e?.message || String(e)), 'error');
    } finally {
      setLoading(false);
    }
  };

  const saveEdit = async (id) => {
    const v = editVal.trim();
    if (!v) return;
    await base44.entities.DbLocale.update(id, { valeur: v }).catch(() => {});
    setEditId(null);
    await onRefresh();
    notify('Modifié', 'success');
  };

  const remove = async (id, val) => {
    if (!window.confirm('Supprimer "' + val + '" ?')) return;
    await base44.entities.DbLocale.delete(id).catch(() => {});
    await onRefresh();
    notify('"' + val + '" supprimé', 'success');
  };

  const toggleActif = async (item) => {
    await base44.entities.DbLocale.update(item.id, { actif: !item.actif }).catch(() => {});
    await onRefresh();
  };

  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        {Icon && <Icon className="w-4 h-4 text-primary" />}
        <h3 className="font-semibold text-sm text-foreground">{label}</h3>
        <span className="ml-auto text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          {items.length} entrée{items.length > 1 ? 's' : ''}
        </span>
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={newVal}
          onChange={e => setNewVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && add()}
          placeholder={placeholder || 'Ajouter…'}
          className={inputCls + " flex-1"}
          disabled={loading || refreshing}
        />
        <button
          type="button"
          onClick={add}
          disabled={!newVal.trim() || loading || refreshing}
          className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm hover:bg-primary/90 disabled:opacity-40 flex items-center gap-1 transition-colors">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="space-y-1.5 max-h-56 overflow-y-auto">
        {refreshing && items.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4 italic">Chargement…</p>
        )}
        {!refreshing && items.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4 italic">Aucune entrée</p>
        )}
        {items.map(item => (
          <div key={item.id} className="group flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/30 border-border">
            {editId === item.id ? (
              <>
                <input
                  type="text"
                  value={editVal}
                  onChange={e => setEditVal(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveEdit(item.id); if (e.key === 'Escape') setEditId(null); }}
                  className="flex-1 px-2 py-0.5 text-sm rounded border border-primary/50 bg-background focus:outline-none"
                  autoFocus />
                <button type="button" onClick={() => saveEdit(item.id)} className="p-1 text-green-600 hover:bg-green-50 rounded">
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => setEditId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded">
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm text-foreground">{item.valeur}</span>
                <span
                  className={'px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ' +
                    (item.actif !== false ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500')}
                  onClick={() => toggleActif(item)}>
                  {item.actif !== false ? 'Actif' : 'Inactif'}
                </span>
                <button type="button"
                  onClick={() => { setEditId(item.id); setEditVal(item.valeur); }}
                  className="p-1 text-muted-foreground hover:text-primary hover:bg-muted rounded opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Modifier">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button type="button"
                  onClick={() => remove(item.id, item.valeur)}
                  className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
                  title="Supprimer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Section suppression dossiers ─────────────────────────────
const SUPPRESS_KEY = 'finance_allow_delete_dossier';

function SuppressionSection() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [allowed, setAllowed] = useState(() => {
    try { return localStorage.getItem(SUPPRESS_KEY) === 'true'; } catch { return false; }
  });

  const toggle = () => {
    if (!isAdmin) return;
    const next = !allowed;
    try { localStorage.setItem(SUPPRESS_KEY, String(next)); } catch {}
    setAllowed(next);
    window.dispatchEvent(new Event('finance_delete_changed'));
    notify(next ? 'Suppression de dossiers activée' : 'Suppression de dossiers désactivée', next ? 'success' : 'info');
  };

  return (
    <div className={`bg-card rounded-xl border p-5 space-y-4 ${allowed ? 'border-destructive/40' : 'border-border'}`}>
      <div className="flex items-center gap-2 mb-1">
        <Trash2 className="w-4 h-4 text-destructive" />
        <h3 className="text-sm font-semibold text-foreground">Suppression de dossiers</h3>
        {!isAdmin && (
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            <Lock className="w-3 h-3" /> Réservé aux admins
          </span>
        )}
        {isAdmin && (
          <span className="ml-auto flex items-center gap-1 text-xs text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
            <ShieldCheck className="w-3 h-3" /> Admin
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Affiche le bouton de suppression sur chaque dossier dans le tableau de bord Finance.
        La suppression est irréversible et efface toutes les activités et rapports associés.
      </p>

      {!isAdmin ? (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-border">
          <Lock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <span className="text-xs text-muted-foreground">Réservé aux administrateurs</span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {allowed
              ? <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-destructive/10 text-destructive text-xs font-medium border border-destructive/20"><span>⚠</span> Suppression activée</span>
              : <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted text-muted-foreground text-xs font-medium border border-border"><Lock className="w-3 h-3" /> Suppression verrouillée</span>
            }
          </div>
          <button
            type="button"
            onClick={toggle}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              allowed
                ? 'bg-muted border border-border text-foreground hover:bg-muted/80'
                : 'bg-destructive text-white hover:bg-destructive/90'
            }`}>
            {allowed ? '🔒 Verrouiller' : '🔓 Déverrouiller la suppression'}
          </button>
        </div>
      )}
      {isAdmin && allowed && (
        <p className="text-xs text-destructive">Les icônes de suppression sont maintenant visibles dans le tableau de bord Finance.</p>
      )}
    </div>
  );
}

export default function FinanceParametresTab() {
  const [allItems, setAllItems]   = useState([]);
  const [refreshing, setRefreshing] = useState(true);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const data = await loadAllDbLocale();
    setAllItems(data);
    setRefreshing(false);
  }, []);

  useEffect(() => { refresh(); }, []);

  const sharedProps = { allItems, onRefresh: refresh, refreshing };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <h2 className="text-base font-semibold text-foreground mb-0.5">Paramètres Finance</h2>
          <p className="text-xs text-muted-foreground">Gérez les référentiels utilisés dans la section Finance.</p>
        </div>
        <button type="button" onClick={refresh} disabled={refreshing}
          className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors disabled:opacity-40"
          title="Rafraîchir">
          <RefreshCw className={'w-4 h-4 ' + (refreshing ? 'animate-spin' : '')} />
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DbLocaleList type={FINANCE_DBLOCALE_TYPES.PROFESSION}       label="Professions"             icon={Briefcase} placeholder="Ex: Ingénieur, Contremaître…" {...sharedProps} />
        <DbLocaleList type={FINANCE_DBLOCALE_TYPES.ACTIVITY_CATALOG} label="Activités Main d'oeuvre" icon={Activity}  placeholder="Ex: Bétonnage, Coffrage…"    {...sharedProps} />
        <DbLocaleList type={FINANCE_DBLOCALE_TYPES.PHASE_CATALOG}    label="Phases de chantier"      icon={MapPin}    placeholder="Ex: Zone A, Tablier Nord…"    {...sharedProps} />
        <DbLocaleList type={FINANCE_DBLOCALE_TYPES.WEATHER_CATALOG}  label="Conditions météo"        icon={Cloud}     placeholder="Ex: Ensoleillé, Brumeux…"     {...sharedProps} />
      </div>
      <SuppressionSection />
    </div>
  );
}