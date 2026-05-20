// v2026-05-06 — responsive mobile 320-480px: sidebar drawer, items stack vertical, overflow fix
import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Settings, MapPin, Wrench, Package, Users, FolderKanban, Bell, HardHat, ClipboardCheck, Eye, AlertTriangle, FileSignature, RefreshCw, DollarSign, Clock, Trash2, TrendingUp } from 'lucide-react';
import FinanceParametresTab from './FinanceParametresTab';
import { notify } from '../../lib/useNotifications';
import { FINANCE_DBLOCALE_TYPES } from '../../lib/financeConstants';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

const TABS = [
  { id: 'compte',       label: 'Mon compte',     icon: Users },
  { id: 'lieux',        label: 'Lieux',          icon: MapPin },
  { id: 'materiaux',   label: 'Matériaux',       icon: Package },
  { id: 'equipements', label: 'Équipements',     icon: Wrench },
  { id: 'metiers',     label: 'Métiers',         icon: HardHat },
  { id: 'primes',      label: 'Primes',          icon: DollarSign },
  { id: 'types_temps', label: 'Types de temps',  icon: Clock },
  { id: 'type_inspection',  label: 'Types inspection',  icon: ClipboardCheck },
  { id: 'type_observation', label: 'Types observation',  icon: Eye },
  { id: 'type_incident',    label: 'Types incident',     icon: AlertTriangle },
  { id: 'type_odcp',        label: 'Types ODCP',         icon: FileSignature },
  { id: 'finance',          label: 'Phases projet',       icon: TrendingUp },
  { id: 'utilisateurs', label: 'Utilisateurs',   icon: Users },
  { id: 'projets',      label: 'Projets',        icon: FolderKanban },
  { id: 'notifications',label: 'Notifications',  icon: Bell },
];

function SimpleEntityManager({ entityName, fields, labelField = 'nom', renderSub }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const loadingRef = useRef(false);

  const load = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const data = await base44.entities[entityName].list('nom', 200);
      setItems(data || []);
    } catch {
      // silently ignore errors to avoid cascading retries
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  useEffect(() => {
    loadingRef.current = false;
    load();
  }, [entityName]);

  const handleSave = async () => {
    if (!form[labelField]?.trim()) return;
    // Convertir les champs numériques
    const toSave = { ...form };
    fields.forEach(f => {
      if (f.type === 'number') toSave[f.key] = parseFloat(toSave[f.key]) || 0;
    });
    if (editingId) {
      await base44.entities[entityName].update(editingId, toSave);
      notify('Mis à jour.', 'success');
    } else {
      await base44.entities[entityName].create({ ...toSave, actif: true });
      notify('Créé.', 'success');
    }
    setForm({});
    setEditingId(null);
    setShowForm(false);
    load();
  };

  const handleToggle = async (item) => {
    await base44.entities[entityName].update(item.id, { actif: !item.actif });
    load();
  };

  const handleEdit = (item) => {
    setForm(item);
    setEditingId(item.id);
    setShowForm(true);
  };

  const renderField = (f) => {
    if (f.type === 'number') {
      return (
        <input
          type="number"
          step="0.01"
          min="0"
          value={form[f.key] ?? ''}
          onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
          className={inputCls}
          placeholder={f.placeholder || '0.00'}
        />
      );
    }
    if (f.type === 'select') {
      return (
        <select
          value={form[f.key] || ''}
          onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
          className={inputCls}
        >
          <option value="">— Sélectionner —</option>
          {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    }
    return (
      <input
        value={form[f.key] || ''}
        onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
        className={inputCls}
        placeholder={f.placeholder || ''}
      />
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end flex-wrap gap-2">
        <button
          onClick={() => { setForm({}); setEditingId(null); setShowForm(true); }}
          className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium whitespace-nowrap"
        >
          + Ajouter
        </button>
      </div>

      {showForm && (
        <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3">
          {fields.map(f => (
            <div key={f.key}>
              <label className={labelCls}>{f.label}</label>
              {renderField(f)}
            </div>
          ))}
          <div className="flex gap-2 justify-end">
            <button onClick={() => { setShowForm(false); setForm({}); setEditingId(null); }} className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted">Annuler</button>
            <button onClick={handleSave} className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90">Enregistrer</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-sm text-muted-foreground">Chargement…</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-muted-foreground text-center py-8">Aucun élément.</div>
      ) : (
        <div className="space-y-2 min-w-0 overflow-hidden">
          {items.map(item => (
            <div key={item.id} className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 sm:px-4 py-3 rounded-xl border min-w-0 overflow-hidden ${item.actif === false ? 'border-border opacity-50' : 'border-border bg-card'}`}>
              {/* Bloc info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground break-words overflow-wrap-anywhere">{item[labelField]}</p>
                {renderSub ? (
                  <p className="text-xs text-muted-foreground mt-0.5 break-words">{renderSub(item)}</p>
                ) : (
                  <>
                    {item.categorie && <span className="text-xs text-muted-foreground break-words">{item.categorie}</span>}
                  </>
                )}
              </div>
              {/* Bloc actions — wrap sur mobile */}
              <div className="flex flex-wrap gap-2 sm:flex-nowrap sm:flex-shrink-0">
                <button onClick={() => handleEdit(item)} className="text-xs px-2.5 py-1.5 border border-border rounded-lg hover:bg-muted whitespace-nowrap">Modifier</button>
                <button onClick={() => handleToggle(item)} className={`text-xs px-2.5 py-1.5 rounded-lg whitespace-nowrap ${item.actif === false ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                  {item.actif === false ? 'Activer' : 'Désactiver'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CompteTab() {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const user = await base44.auth.me();
      if (user) await base44.entities.User.delete(user.id);
      notify('Compte supprimé.', 'success');
      base44.auth.logout();
    } catch {
      notify('Erreur lors de la suppression.', 'error');
      setDeleting(false);
      setConfirm(false);
    }
  };

  return (
    <div className="space-y-6 max-w-md">
      <div>
        <h3 className="font-semibold text-foreground mb-1">Zone de danger</h3>
        <p className="text-sm text-muted-foreground mb-4">La suppression de votre compte est irréversible.</p>
        <button
          onClick={() => setConfirm(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors font-medium"
        >
          <Trash2 className="w-4 h-4" /> Supprimer mon compte
        </button>
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer votre compte ?</h3>
            <p className="text-sm text-muted-foreground mb-4">Cette action est irréversible. Toutes vos données seront perdues.</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(false)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleDelete} disabled={deleting}
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors font-medium disabled:opacity-50">
                {deleting ? 'Suppression…' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationsTab() {
  const [push, setPush] = useState(true);
  const [alertes, setAlertes] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('notif_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      setPush(parsed.push ?? true);
      setAlertes(parsed.alertes ?? true);
    }
  }, []);

  const handleSave = () => {
    setSaving(true);
    localStorage.setItem('notif_settings', JSON.stringify({ push, alertes }));
    setTimeout(() => { setSaving(false); notify('Préférences sauvegardées.', 'success'); }, 400);
  };

  return (
    <div className="space-y-4 max-w-md">
      <div className="flex items-center justify-between p-4 bg-card border border-border rounded-xl">
        <div>
          <p className="text-sm font-medium text-foreground">Notifications push</p>
          <p className="text-xs text-muted-foreground">Recevoir des notifications en temps réel</p>
        </div>
        <button onClick={() => setPush(v => !v)} className={`w-11 h-6 rounded-full transition-colors ${push ? 'bg-primary' : 'bg-muted'}`}>
          <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform mx-0.5 ${push ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
      <div className="flex items-center justify-between p-4 bg-card border border-border rounded-xl">
        <div>
          <p className="text-sm font-medium text-foreground">Alertes</p>
          <p className="text-xs text-muted-foreground">Recevoir des alertes pour les incidents critiques</p>
        </div>
        <button onClick={() => setAlertes(v => !v)} className={`w-11 h-6 rounded-full transition-colors ${alertes ? 'bg-primary' : 'bg-muted'}`}>
          <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform mx-0.5 ${alertes ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
      <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 font-medium disabled:opacity-50">
        {saving ? 'Sauvegarde…' : 'Enregistrer'}
      </button>
    </div>
  );
}

function UsersTab() {
  const [users, setUsers]             = useState([]);
  const [professions, setProfessions] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [syncing, setSyncing]         = useState(false);
  const [result, setResult]           = useState(null);
  const [savingId, setSavingId]       = useState(null);

  const load = async () => {
    setLoading(true);
    const [list, profs] = await Promise.all([
      base44.entities.AzureUser.list('full_name', 500).catch(() => []),
      base44.entities.DbLocale.filter({ type: FINANCE_DBLOCALE_TYPES.PROFESSION }).catch(() => []),
    ]);
    setUsers((list || []).filter(u => u.email));
    setProfessions((profs || []).filter(p => p.actif !== false).sort((a, b) => (a.valeur || '').localeCompare(b.valeur || '')));
    setLoading(false);
  };

  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await base44.functions.invoke('syncAzureUsersToEntity', {});
      setResult(res.data);
      await load();
      notify('Synchronisation terminée.', 'success');
    } catch {
      notify('Erreur lors de la synchronisation.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const setProfession = async (userId, professionId) => {
    setSavingId(userId);
    await base44.entities.AzureUser.update(userId, { profession_id: professionId || null }).catch(() => {});
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, profession_id: professionId } : u));
    setSavingId(null);
    notify('Profession mise à jour', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={handleSync} disabled={syncing}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-60 transition-colors">
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation…' : 'Synchroniser Azure AD'}
        </button>
        {result && (
          <span className="text-xs text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200">
            {result.created} créés · {result.updated} mis à jour
          </span>
        )}
      </div>
      {loading ? (
        <div className="text-sm text-muted-foreground py-4 text-center">Chargement…</div>
      ) : (
        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {users.map(u => (
            <div key={u.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-card border border-border hover:border-primary/30 transition-colors">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-bold text-blue-700">
                  {(u.full_name || u.email || '?')[0].toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{u.full_name}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {u.email}{u.job_title ? ` · ${u.job_title}` : ''}
                </p>
              </div>
              <div className="flex-shrink-0 w-44">
                <select
                  value={u.profession_id || ''}
                  onChange={e => setProfession(u.id, e.target.value)}
                  disabled={savingId === u.id}
                  className="w-full px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:opacity-60 transition-colors">
                  <option value="">— Profession —</option>
                  {professions.map(p => (
                    <option key={p.id} value={p.id}>{p.valeur}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjetsTab() {
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    setLoading(true);
    const list = await base44.entities.Projet.list('-created_date', 500);
    setProjets(list || []);
    setLoading(false);
  };

  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await base44.functions.invoke('syncProjects', {});
      await load();
      notify(`Sync terminé : ${res.data?.results?.created || 0} créés.`, 'success');
    } catch {
      notify('Erreur lors de la synchronisation.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={handleSync} disabled={syncing} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation…' : 'Synchroniser Azure AD'}
        </button>
      </div>
      {loading ? <div className="text-sm text-muted-foreground">Chargement…</div> : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {projets.map(p => (
            <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-card border border-border">
              <FolderKanban className="w-4 h-4 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{p.display_name || p.nom}</p>
                {p.numero && <p className="text-xs text-muted-foreground">N° {p.numero}</p>}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${p.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{p.statut}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjetParametres() {
  const { id: projetId } = useParams();
  const [activeTab, setActiveTab] = useState('lieux');

  const renderContent = () => {
    switch (activeTab) {
      case 'lieux':
        return <SimpleEntityManager entityName="Lieu" fields={[{ key: 'nom', label: 'Nom', placeholder: 'Ex: Zone A' }]} />;
      case 'materiaux':
        return <SimpleEntityManager entityName="Materiau" fields={[
          { key: 'nom', label: 'Nom', placeholder: 'Ex: Béton' },
          { key: 'categorie', label: 'Catégorie', placeholder: 'Ex: Structure' },
          { key: 'unite', label: 'Unité', placeholder: 'Ex: m³' },
          { key: 'prix_unitaire', label: 'Prix unitaire ($/u)', type: 'number', placeholder: '0.00' },
        ]} renderSub={item => [
          item.categorie,
          item.unite ? `Unité: ${item.unite}` : null,
          item.prix_unitaire > 0 ? `Prix: ${parseFloat(item.prix_unitaire).toFixed(2)} $/${item.unite || 'u'}` : null,
        ].filter(Boolean).join(' · ')} />;
      case 'equipements':
        return <SimpleEntityManager entityName="Equipement" fields={[
          { key: 'nom', label: 'Nom', placeholder: 'Ex: Excavatrice' },
          { key: 'categorie', label: 'Catégorie', placeholder: 'Ex: Machinerie lourde' },
          { key: 'numero_serie', label: 'N° série', placeholder: 'Optionnel' },
          { key: 'unite', label: 'Unité', placeholder: 'Ex: Heure, Jour, Forfait, km' },
          { key: 'taux', label: 'Taux ($/unité)', type: 'number', placeholder: '0.00' },
        ]} renderSub={item => [
          item.categorie,
          item.unite ? `Unité: ${item.unite}` : null,
          item.taux > 0 ? `Taux: ${parseFloat(item.taux).toFixed(2)} $` : null,
        ].filter(Boolean).join(' · ')} />;
      case 'metiers':
        return <SimpleEntityManager entityName="Metier" fields={[
          { key: 'nom', label: 'Nom', placeholder: 'Ex: Électricien' },
          { key: 'taux_hr', label: 'Taux horaire ($/hr)', type: 'number', placeholder: '0.00' },
          { key: 'prime_defaut', label: 'Prime par défaut ($)', type: 'number', placeholder: '0.00' },
          { key: 'type_temps_defaut', label: 'Type de temps par défaut', type: 'select', options: ['Régulier', 'Overtime', 'Double'] },
        ]} renderSub={item => [
          item.taux_hr > 0 ? `Taux: ${parseFloat(item.taux_hr).toFixed(2)} $/hr` : null,
          item.prime_defaut > 0 ? `Prime: ${parseFloat(item.prime_defaut).toFixed(2)} $` : null,
          item.type_temps_defaut ? item.type_temps_defaut : null,
        ].filter(Boolean).join(' · ')} />;
      case 'primes':
        return <SimpleEntityManager entityName="Prime" fields={[
          { key: 'nom', label: 'Nom', placeholder: 'Ex: Prime de nuit' },
          { key: 'montant', label: 'Montant ($)', type: 'number', placeholder: '0.00' },
        ]} renderSub={item => item.montant > 0 ? `${parseFloat(item.montant).toFixed(2)} $` : null} />;
      case 'types_temps':
        return <SimpleEntityManager entityName="TypeTemps" fields={[
          { key: 'nom', label: 'Nom', placeholder: 'Ex: Régulier' },
          { key: 'multiplicateur', label: 'Multiplicateur', type: 'number', placeholder: '1.0' },
        ]} renderSub={item => item.multiplicateur ? `× ${item.multiplicateur}` : null} />;
      case 'type_inspection':
        return <SimpleEntityManager entityName="TypeInspection" fields={[{ key: 'nom', label: 'Nom', placeholder: 'Ex: Sécurité' }]} />;
      case 'type_observation':
        return <SimpleEntityManager entityName="TypeObservation" fields={[{ key: 'nom', label: 'Nom', placeholder: 'Ex: Comportement sécuritaire' }]} />;
      case 'type_incident':
        return <SimpleEntityManager entityName="TypeIncident" fields={[{ key: 'nom', label: 'Nom', placeholder: 'Ex: Accident' }]} />;
      case 'type_odcp':
        return <SimpleEntityManager entityName="TypeODCP" fields={[{ key: 'nom', label: 'Nom', placeholder: 'Ex: Travaux supplémentaires' }]} />;
      case 'finance':
        return <FinanceParametresTab />;
      case 'utilisateurs':
        return <UsersTab />;
      case 'projets':
        return <ProjetsTab />;
      case 'notifications':
        return <NotificationsTab />;
      case 'compte':
        return <CompteTab />;
      default:
        return null;
    }
  };

  const activeTabObj = TABS.find(t => t.id === activeTab);

  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8 max-w-6xl mx-auto overflow-x-hidden">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Paramètres</h1>
          <p className="text-sm text-muted-foreground">Configuration de l'application</p>
        </div>
      </div>

      {/* ── MOBILE: sélecteur onglet horizontal scrollable ── */}
      <div className="sm:hidden mb-4 -mx-1 px-1 overflow-x-auto">
        <div className="flex gap-1.5 min-w-max pb-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0
                  ${activeTab === tab.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── DESKTOP: layout sidebar + contenu ── */}
      <div className="flex gap-6">
        {/* Sidebar — masquée sur mobile, visible md+ */}
        <div className="hidden sm:block w-52 flex-shrink-0">
          <nav className="space-y-0.5">
            {TABS.map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${activeTab === tab.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content — 100% largeur mobile, flex-1 desktop */}
        <div className="flex-1 min-w-0 w-full overflow-hidden">
          <div className="bg-card border border-border rounded-xl p-3 sm:p-6 overflow-hidden">
            <div className="flex items-center gap-2 mb-4 sm:mb-5 pb-4 border-b border-border min-w-0">
              {activeTabObj && <activeTabObj.icon className="w-5 h-5 text-primary flex-shrink-0" />}
              <h2 className="font-semibold text-foreground truncate">{activeTabObj?.label}</h2>
            </div>
            {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
}