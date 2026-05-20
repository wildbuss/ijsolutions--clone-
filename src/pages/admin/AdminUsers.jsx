import { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Users, ShieldOff, Search, Plus, Edit2, Trash2, X, RefreshCw } from 'lucide-react';

const ROLES = ['admin', 'gestionnaire', 'inspecteur', 'lecteur'];
const ROLE_COLORS = {
  admin:        'bg-red-100 text-red-700',
  gestionnaire: 'bg-purple-100 text-purple-700',
  inspecteur:   'bg-blue-100 text-blue-700',
  lecteur:      'bg-gray-100 text-gray-600',
};
const STATUT_COLORS = {
  actif:    'bg-green-100 text-green-700',
  inactif:  'bg-gray-100 text-gray-500',
  suspendu: 'bg-red-100 text-red-700',
};
const AVATAR_COLORS = [
  'bg-red-200 text-red-800', 'bg-purple-200 text-purple-800',
  'bg-blue-200 text-blue-800', 'bg-teal-200 text-teal-800',
  'bg-amber-200 text-amber-800', 'bg-indigo-200 text-indigo-800',
];

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

function Avatar({ user }) {
  const initials = (user.full_name || user.email || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const color = AVATAR_COLORS[(user.email?.charCodeAt(0) ?? 0) % AVATAR_COLORS.length];
  return (
    <div className={`w-10 h-10 rounded-full ${color} flex items-center justify-center text-sm font-bold flex-shrink-0`}>
      {initials}
    </div>
  );
}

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

const emptyForm = { full_name: '', email: '', role: 'lecteur', statut: 'actif', groupes: [] };
const emptyInvite = { email: '', role: 'lecteur' };

export default function AdminUsers() {
  const { user } = useOutletContext();
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [editModal, setEditModal] = useState(null); // null | user object
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState(emptyInvite);
  const [form, setForm] = useState(emptyForm);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.User.list('-created_date', 200);
    setUsers(data);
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

  const openEdit = (u) => {
    setForm({
      full_name: u.full_name ?? '',
      email: u.email ?? '',
      role: u.role ?? 'lecteur',
      statut: u.statut ?? 'actif',
      groupes: u.groupes ?? [],
    });
    setEditModal(u);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updateData = { ...form };
      if (editModal.role !== form.role && editModal.id === user?.id) {
        alert('Vous ne pouvez pas modifier votre propre rôle.');
        setSaving(false);
        return;
      }
      await base44.entities.User.update(editModal.id, updateData);
      setUsers(prev => prev.map(u => u.id === editModal.id ? { ...u, ...updateData } : u));
      setEditModal(null);
    } catch (err) {
      if (err?.message?.includes('owner')) {
        alert('Vous ne pouvez pas modifier le rôle du propriétaire de l\'application.');
      } else {
        console.error('Erreur lors de la sauvegarde:', err);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await base44.entities.User.delete(confirm.id);
    setUsers(prev => prev.filter(u => u.id !== confirm.id));
    setConfirm(null);
  };

  const handleInvite = async () => {
    if (!inviteForm.email) return;
    setSaving(true);
    await base44.users.inviteUser(inviteForm.email, inviteForm.role);
    setInviteModal(false);
    setInviteForm(emptyInvite);
    setSaving(false);
    load();
  };

  const toggleGroupe = (g) => {
    setForm(f => ({
      ...f,
      groupes: (f.groupes ?? []).includes(g)
        ? (f.groupes ?? []).filter(x => x !== g)
        : [...(f.groupes ?? []), g],
    }));
  };

  const filtered = users.filter(u => {
    if (search && !u.full_name?.toLowerCase().includes(search.toLowerCase()) && !u.email?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterRole && u.role !== filterRole) return false;
    if (filterStatut && (u.statut ?? 'actif') !== filterStatut) return false;
    return true;
  });

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Gestion des utilisateurs</h1>
          <p className="text-xs text-muted-foreground">{filtered.length} sur {users.length}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={load} className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setInviteModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Inviter un utilisateur
          </button>
        </div>
      </div>

      <AdminNav />

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
            className="pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-52" />
        </div>
        <select value={filterRole} onChange={e => setFilterRole(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les rôles</option>
          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les statuts</option>
          <option value="actif">Actif</option>
          <option value="inactif">Inactif</option>
          <option value="suspendu">Suspendu</option>
        </select>
      </div>

      {/* Cards grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-4 animate-pulse h-32" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Aucun utilisateur trouvé.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(u => {
            const statut = u.statut ?? 'actif';
            return (
              <div key={u.id} className="bg-card rounded-xl border border-border p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  <Avatar user={u} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-foreground truncate">{u.full_name ?? '—'}</div>
                    <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[u.role] ?? ROLE_COLORS.lecteur}`}>
                        {u.role ?? 'lecteur'}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUT_COLORS[statut] ?? STATUT_COLORS.actif}`}>
                        {statut}
                      </span>
                    </div>
                    {u.created_date && (
                      <div className="text-xs text-muted-foreground mt-1.5">
                        Inscrit le {new Date(u.created_date).toLocaleDateString('fr-CA')}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end gap-1 mt-3 pt-3 border-t border-border">
                  <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setConfirm(u)} className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">Modifier l'utilisateur</h2>
              <button onClick={() => setEditModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Nom complet</label>
                  <input value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Rôle</label>
                  <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className={inputCls}>
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Statut</label>
                  <select value={form.statut} onChange={e => setForm(f => ({ ...f, statut: e.target.value }))} className={inputCls}>
                    <option value="actif">Actif</option>
                    <option value="inactif">Inactif</option>
                    <option value="suspendu">Suspendu</option>
                  </select>
                </div>
              </div>
              {groups.length > 0 && (
                <div>
                  <label className={labelCls}>Groupes</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    {groups.map(g => (
                      <label key={g.id} className="flex items-center gap-2 text-sm cursor-pointer p-2 rounded-lg hover:bg-muted transition-colors">
                        <input type="checkbox" checked={(form.groupes ?? []).includes(g.id)} onChange={() => toggleGroupe(g.id)} className="rounded" />
                        {g.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <button onClick={() => setEditModal(null)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-60">
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {inviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-foreground">Inviter un utilisateur</h2>
              <button onClick={() => setInviteModal(false)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Adresse email *</label>
                <input type="email" value={inviteForm.email} onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="utilisateur@exemple.com" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Rôle</label>
                <select value={inviteForm.role} onChange={e => setInviteForm(f => ({ ...f, role: e.target.value }))} className={inputCls}>
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="rounded-lg bg-muted/50 border border-border p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1">Permissions selon le rôle :</p>
                <ul className="space-y-0.5">
                  <li><span className="font-semibold text-red-700">admin</span> — Accès complet, gestion des utilisateurs</li>
                  <li><span className="font-semibold text-purple-700">gestionnaire</span> — Projets, ODCP, BT, approbations</li>
                  <li><span className="font-semibold text-blue-700">inspecteur</span> — SSTE, inspections, observations</li>
                  <li><span className="font-semibold text-gray-600">lecteur</span> — Lecture seule</li>
                </ul>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <button onClick={() => setInviteModal(false)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleInvite} disabled={saving || !inviteForm.email}
                className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-60">
                {saving ? 'Envoi…' : 'Envoyer l\'invitation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm delete */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer cet utilisateur ?</h3>
            <p className="text-sm text-muted-foreground mb-4">{confirm.full_name ?? confirm.email}</p>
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