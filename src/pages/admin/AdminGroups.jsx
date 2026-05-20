import { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { UsersRound, ShieldOff, Plus, Edit2, Trash2, X, RefreshCw, CheckCircle2, Loader2, FolderKanban, Filter } from 'lucide-react';

const PERMISSIONS = [
  { key: 'lecture',         label: 'Lecture',           color: 'bg-gray-100 text-gray-700' },
  { key: 'ecriture',        label: 'Écriture',          color: 'bg-blue-100 text-blue-700' },
  { key: 'admin_projets',   label: 'Admin Projets',     color: 'bg-teal-100 text-teal-700' },
  { key: 'admin_sste',      label: 'Admin SSTE',        color: 'bg-orange-100 text-orange-700' },
  { key: 'admin_financier', label: 'Admin Financier',   color: 'bg-green-100 text-green-700' },
  { key: 'super_admin',     label: 'Super Admin',       color: 'bg-red-100 text-red-700' },
];

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

function AdminNav() {
  return (
    <div className="flex gap-1 p-1 bg-muted/50 rounded-xl mb-6 w-fit">
      {[
        { to: '/admin/roles-users', label: 'Rôles & Utilisateurs' },
        { to: '/admin/users',       label: 'Utilisateurs' },
        { to: '/admin/groups',      label: 'Groupes Azure AD' },
      ].map(({ to, label }) => (
        <Link key={to} to={to}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
            ${window.location.pathname === to ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
          {label}
        </Link>
      ))}
    </div>
  );
}

const emptyForm = { name: '', description: '', permissions: [], projet_id: '', projet_nom: '' };

export default function AdminGroups() {
  const { user } = useOutletContext();
  const [groups, setGroups] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [modal, setModal] = useState(null); // null | 'create' | group object
  const [form, setForm] = useState(emptyForm);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filterProjetLie, setFilterProjetLie] = useState(false);

  const load = async () => {
    setLoading(true);
    const [data, ps] = await Promise.all([
      base44.entities.AzureGroup.list('-created_date'),
      base44.entities.Projet.list('-created_date'),
    ]);
    setGroups(data);
    setProjets(ps);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <ShieldOff className="w-12 h-12 text-muted-foreground" />
        <h2 className="text-lg font-semibold text-foreground">Accès refusé</h2>
        <p className="text-sm text-muted-foreground">Cette page est réservée aux administrateurs.</p>
      </div>
    );
  }

  // Sync Azure AD : après sync, tente de lier chaque groupe à un projet via le numéro
  const handleSync = async () => {
    setSyncing(true);
    // Simule la sync — en production, appeler POST /api/azure-groups/sync
    await new Promise(r => setTimeout(r, 1500));

    // Pour chaque groupe, vérifier si son nom correspond au numéro d'un projet
    const updatedGroups = await base44.entities.AzureGroup.list('-created_date');
    const allProjets = await base44.entities.Projet.list('-created_date');

    // Lier automatiquement par correspondance de numéro
    const updatePromises = updatedGroups.map(async (g) => {
      const matched = allProjets.find(p =>
        p.numero && g.name && (
          g.name.toLowerCase().includes(p.numero.toLowerCase()) ||
          p.numero.toLowerCase().includes(g.name.toLowerCase())
        )
      );
      if (matched && g.projet_id !== matched.id) {
        await base44.entities.AzureGroup.update(g.id, {
          projet_id: matched.id,
          projet_nom: matched.name,
          synced_at: new Date().toISOString(),
        });
      } else if (g.azure_id) {
        await base44.entities.AzureGroup.update(g.id, {
          synced_at: new Date().toISOString(),
        });
      }
    });

    await Promise.all(updatePromises);
    await load();
    setSyncing(false);
  };

  const openCreate = () => {
    setForm(emptyForm);
    setModal('create');
  };

  const openEdit = (g) => {
    setForm({
      name: g.name ?? '',
      description: g.description ?? '',
      permissions: g.permissions ?? [],
      projet_id: g.projet_id ?? '',
      projet_nom: g.projet_nom ?? '',
    });
    setModal(g);
  };

  const handleSave = async () => {
    setSaving(true);
    // Si un projet est sélectionné, stocker aussi le nom
    const selectedProjet = projets.find(p => p.id === form.projet_id);
    const dataToSave = {
      ...form,
      projet_nom: selectedProjet?.name ?? form.projet_nom,
    };
    if (modal === 'create') {
      await base44.entities.AzureGroup.create(dataToSave);
    } else {
      await base44.entities.AzureGroup.update(modal.id, dataToSave);
    }
    setModal(null);
    setSaving(false);
    load();
  };

  const handleDelete = async () => {
    await base44.entities.AzureGroup.delete(confirm.id);
    setGroups(prev => prev.filter(g => g.id !== confirm.id));
    setConfirm(null);
  };

  const togglePerm = (key) => {
    setForm(f => ({
      ...f,
      permissions: (f.permissions ?? []).includes(key)
        ? (f.permissions ?? []).filter(p => p !== key)
        : [...(f.permissions ?? []), key],
    }));
  };

  const getPermLabel = (key) => PERMISSIONS.find(p => p.key === key)?.label ?? key;
  const getPermColor = (key) => PERMISSIONS.find(p => p.key === key)?.color ?? 'bg-gray-100 text-gray-700';

  const filteredGroups = filterProjetLie
    ? groups.filter(g => g.projet_id)
    : groups;

  const liésCount = groups.filter(g => g.projet_id).length;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
          <UsersRound className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Groupes Azure AD</h1>
          <p className="text-xs text-muted-foreground">{groups.length} groupe(s) · {liésCount} lié(s) à un projet</p>
        </div>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {/* Filtre projets liés */}
          <button
            onClick={() => setFilterProjetLie(f => !f)}
            className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg border transition-colors ${
              filterProjetLie
                ? 'bg-green-100 text-green-700 border-green-300'
                : 'border-border hover:bg-muted text-muted-foreground'
            }`}
          >
            <Filter className="w-4 h-4" />
            Projets liés seulement
            {filterProjetLie && <span className="text-xs font-bold ml-1">({liésCount})</span>}
          </button>
          <button onClick={handleSync} disabled={syncing}
            className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground disabled:opacity-60">
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {syncing ? 'Synchronisation…' : 'Synchroniser Azure AD'}
          </button>
          <button onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouveau groupe
          </button>
        </div>
      </div>

      <AdminNav />

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-5 animate-pulse h-40" />
          ))}
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <UsersRound className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">
            {filterProjetLie ? 'Aucun groupe lié à un projet.' : 'Aucun groupe configuré.'}
          </p>
          {!filterProjetLie && (
            <button onClick={openCreate} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 mx-auto">
              <Plus className="w-4 h-4" /> Nouveau groupe
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGroups.map(g => (
            <div key={g.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
              <div className="p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
                      <UsersRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">{g.name}</div>
                      {g.azure_id && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          <span className="text-xs text-green-600 font-medium">Synchronisé Azure</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => openEdit(g)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setConfirm(g)} className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Projet lié */}
                {g.projet_id && g.projet_nom && (
                  <div className="flex items-center gap-2 mb-2 px-2.5 py-1.5 bg-green-50 border border-green-200 rounded-lg">
                    <span className="text-sm">🏗️</span>
                    <span className="text-xs font-semibold text-green-700 truncate">{g.projet_nom}</span>
                    <span className="ml-auto text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium flex-shrink-0">Projet lié</span>
                  </div>
                )}

                {g.description && <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{g.description}</p>}

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(g.permissions ?? []).map(p => (
                    <span key={p} className={`text-xs px-2 py-0.5 rounded-full font-medium ${getPermColor(p)}`}>
                      {getPermLabel(p)}
                    </span>
                  ))}
                  {(g.permissions ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">Aucune permission</span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t border-border">
                  <span>{(g.membres_count ?? 0)} membre(s)</span>
                  {g.synced_at && <span>Sync : {new Date(g.synced_at).toLocaleDateString('fr-CA')}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {modal !== null && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal === 'create' ? 'Nouveau groupe' : 'Modifier le groupe'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Nom du groupe *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Description</label>
                <textarea rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className={inputCls} />
              </div>

              {/* Liaison projet */}
              <div>
                <label className={labelCls}>
                  <span className="flex items-center gap-1">🏗️ Lier à un projet</span>
                </label>
                <select
                  value={form.projet_id}
                  onChange={e => {
                    const selected = projets.find(p => p.id === e.target.value);
                    setForm(f => ({
                      ...f,
                      projet_id: e.target.value,
                      projet_nom: selected?.name ?? '',
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">— Aucun projet —</option>
                  {projets.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.numero ? `${p.numero} — ` : ''}{p.name}
                    </option>
                  ))}
                </select>
                {form.projet_id && (
                  <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Projet lié : {form.projet_nom}
                  </p>
                )}
              </div>

              <div>
                <label className={labelCls}>Permissions</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {PERMISSIONS.map(p => (
                    <label key={p.key} className="flex items-center gap-2.5 text-sm cursor-pointer p-2.5 rounded-lg border border-border hover:bg-muted transition-colors">
                      <input type="checkbox" checked={(form.permissions ?? []).includes(p.key)} onChange={() => togglePerm(p.key)} className="rounded" />
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.color}`}>{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleSave} disabled={saving || !form.name}
                className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-60">
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm delete */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer ce groupe ?</h3>
            <p className="text-sm text-muted-foreground mb-4">{confirm.name}</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(null)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleDelete} className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors">Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}