import { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ShieldCheck, ShieldOff, Search, ChevronDown, Trash2, RefreshCw, Users, UserCheck, UserX } from 'lucide-react';

const ROLES = ['admin', 'gestionnaire', 'inspecteur', 'lecteur'];
const ROLE_COLORS = {
  admin:        { badge: 'bg-red-100 text-red-700 border-red-200',       dot: 'bg-red-500' },
  gestionnaire: { badge: 'bg-purple-100 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
  inspecteur:   { badge: 'bg-blue-100 text-blue-700 border-blue-200',     dot: 'bg-blue-500' },
  lecteur:      { badge: 'bg-gray-100 text-gray-600 border-gray-200',     dot: 'bg-gray-400' },
};
const STATUT_COLORS = {
  actif:    'bg-green-100 text-green-700',
  inactif:  'bg-gray-100 text-gray-500',
  suspendu: 'bg-red-100 text-red-700',
};

const inputCls = "px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

function Avatar({ user, size = 8 }) {
  const initials = (user.full_name || user.email || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const colors = ['bg-red-200 text-red-800', 'bg-purple-200 text-purple-800', 'bg-blue-200 text-blue-800', 'bg-teal-200 text-teal-800', 'bg-amber-200 text-amber-800'];
  const color = colors[(user.email?.charCodeAt(0) ?? 0) % colors.length];
  return (
    <div className={`w-${size} h-${size} rounded-full ${color} flex items-center justify-center text-xs font-bold flex-shrink-0`}>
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

export default function RolesUsers() {
  const { user } = useOutletContext();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [editingRole, setEditingRole] = useState({}); // { userId: role }
  const [confirm, setConfirm] = useState(null);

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

  const handleRoleChange = async (userId, newRole) => {
    await base44.entities.User.update(userId, { role: newRole });
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
  };

  const handleStatusToggle = async (u) => {
    const newStatut = (u.statut ?? 'actif') === 'actif' ? 'suspendu' : 'actif';
    await base44.entities.User.update(u.id, { statut: newStatut });
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, statut: newStatut } : x));
  };

  const handleDelete = async () => {
    await base44.entities.User.delete(confirm.id);
    setUsers(prev => prev.filter(u => u.id !== confirm.id));
    setConfirm(null);
  };

  const filtered = users.filter(u => {
    if (search && !u.full_name?.toLowerCase().includes(search.toLowerCase()) && !u.email?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterRole && u.role !== filterRole) return false;
    if (filterStatut && (u.statut ?? 'actif') !== filterStatut) return false;
    return true;
  });

  const kpis = {
    total:        users.length,
    admins:       users.filter(u => u.role === 'admin').length,
    gestionnaires:users.filter(u => u.role === 'gestionnaire').length,
    inactifs:     users.filter(u => (u.statut ?? 'actif') !== 'actif').length,
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Rôles & Utilisateurs</h1>
          <p className="text-xs text-muted-foreground">{filtered.length} sur {users.length} utilisateur(s)</p>
        </div>
        <button onClick={load} className="ml-auto p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <AdminNav />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total utilisateurs', value: kpis.total, icon: Users, bg: 'bg-purple-100', color: 'text-purple-600' },
          { label: 'Administrateurs', value: kpis.admins, icon: ShieldCheck, bg: 'bg-red-100', color: 'text-red-600' },
          { label: 'Gestionnaires', value: kpis.gestionnaires, icon: UserCheck, bg: 'bg-purple-100', color: 'text-purple-600' },
          { label: 'Inactifs / Suspendus', value: kpis.inactifs, icon: UserX, bg: 'bg-gray-100', color: 'text-gray-600' },
        ].map(({ label, value, icon: Icon, bg, color }) => (
          <div key={label} className="bg-card rounded-xl border border-border p-4">
            <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center mb-2`}>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div className="text-2xl font-bold text-foreground">{value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
            className={`${inputCls} pl-9 w-52`} />
        </div>
        <select value={filterRole} onChange={e => setFilterRole(e.target.value)} className={inputCls}>
          <option value="">Tous les rôles</option>
          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)} className={inputCls}>
          <option value="">Tous les statuts</option>
          <option value="actif">Actif</option>
          <option value="inactif">Inactif</option>
          <option value="suspendu">Suspendu</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Utilisateur</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Email</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rôle</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Statut</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Dernière connexion</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              : filtered.map(u => {
                  const rc = ROLE_COLORS[u.role] ?? ROLE_COLORS.lecteur;
                  const statut = u.statut ?? 'actif';
                  return (
                    <tr key={u.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar user={u} size={8} />
                          <span className="font-medium text-foreground">{u.full_name ?? '—'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{u.email}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role ?? 'lecteur'}
                          onChange={e => handleRoleChange(u.id, e.target.value)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${rc.badge} bg-transparent cursor-pointer focus:outline-none`}
                        >
                          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleStatusToggle(u)}
                          className={`text-xs px-2.5 py-1 rounded-full font-medium transition-opacity hover:opacity-75 ${STATUT_COLORS[statut] ?? STATUT_COLORS.actif}`}>
                          {statut}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                        {u.derniere_connexion ? new Date(u.derniere_connexion).toLocaleDateString('fr-CA') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setConfirm(u)}
                          className="p-1.5 rounded-lg hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
            }
          </tbody>
        </table>
        {!loading && filtered.length === 0 && (
          <div className="py-12 text-center text-muted-foreground text-sm">Aucun utilisateur trouvé.</div>
        )}
      </div>

      {/* Confirm delete */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer cet utilisateur ?</h3>
            <p className="text-sm text-muted-foreground mb-4">{confirm.full_name ?? confirm.email}</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(null)} className={`${inputCls} border border-border`}>Annuler</button>
              <button onClick={handleDelete} className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors">Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}