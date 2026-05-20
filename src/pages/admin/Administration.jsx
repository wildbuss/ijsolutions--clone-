import { useState } from 'react';
import { Settings, Users, Shield, Database, Lock, FolderKanban, RefreshCw } from 'lucide-react';
import AdminAzureAd from '../../components/admin/AdminAzureAd';
import AdminUsers from './AdminUsers';
import AdminGroups from './AdminGroups';
import AdminSettings from '../../components/admin/AdminSettings';
import { base44 } from '@/api/base44Client';
import { useApp } from '@/lib/AppContext';
import { notify } from '../../lib/useNotifications';

const TABS = [
  { id: 'azure', label: 'Azure AD', icon: Shield },
  { id: 'users_sync', label: 'Sync Utilisateurs', icon: Users },
  { id: 'users', label: 'Utilisateurs', icon: Users },
  { id: 'groups', label: 'Groupes Azure', icon: Database },
  { id: 'projets', label: 'Projets Azure', icon: FolderKanban },
  { id: 'settings', label: 'Paramètres', icon: Lock },
];

function SyncUsersPanel() {
  const [users, setUsers] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null);

  const loadUsers = async () => {
    const list = await base44.entities.AzureUser.list('full_name', 500);
    setUsers(list || []);
  };

  useState(() => { loadUsers(); }, []);

  const handleSync = async () => {
    setSyncing(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('syncAzureUsersToEntity', {});
      setResult(res.data);
      await loadUsers();
      notify(`Sync terminé : ${res.data?.results?.created || 0} créés, ${res.data?.results?.updated || 0} mis à jour`, 'success');
    } catch (e) {
      notify('Erreur lors de la synchronisation des utilisateurs', 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-xl p-6">
        <h2 className="font-semibold text-foreground mb-2">Synchronisation des utilisateurs Azure AD</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Importe tous les utilisateurs Azure AD actifs dans l'application. Ces utilisateurs apparaissent dans tous les menus déroulants (créé par, fermé par, assigné à…).
        </p>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation…' : '🔄 Synchroniser les utilisateurs Azure AD'}
        </button>
        {result && (
          <div className="mt-3 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
            ✅ {result.results?.created || 0} créés · {result.results?.updated || 0} mis à jour · {result.results?.skipped || 0} ignorés · Total Azure : {result.total_fetched || 0}
          </div>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl p-6">
        <h3 className="font-semibold text-foreground mb-3">Utilisateurs synchronisés ({users.length})</h3>
        {users.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun utilisateur. Lancez la synchronisation.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {users.map(u => (
              <div key={u.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-muted/30 border border-border">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-blue-700">
                    {(u.full_name || u.email || '?')[0].toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{u.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{u.email}{u.job_title ? ` · ${u.job_title}` : ''}</p>
                </div>
                {u.department && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 flex-shrink-0">{u.department}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SyncProjectsPanel() {
  const { projects, refreshProjects } = useApp();
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null);

  const handleSync = async () => {
    setSyncing(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('syncProjects', {});
      setResult(res.data);
      await refreshProjects();
      notify(`Sync terminé : ${res.data?.results?.created || 0} créés, ${res.data?.results?.updated || 0} mis à jour`, 'success');
    } catch (e) {
      notify('Erreur lors de la synchronisation', 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-xl p-6">
        <h2 className="font-semibold text-foreground mb-2">Synchronisation des projets Azure AD</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Importe les groupes Azure AD comme projets dans l'application.
          Le nom affiché est le displayName du groupe (ex: "20-5829_MTQ_2503-19-0210").
        </p>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation…' : '🔄 Synchroniser les projets Azure AD'}
        </button>
        {result && (
          <div className="mt-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2">
            ✅ {result.results?.created || 0} créés · {result.results?.updated || 0} mis à jour · Total Azure : {result.total || 0}
          </div>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl p-6">
        <h3 className="font-semibold text-foreground mb-3">Projets synchronisés ({projects.length})</h3>
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun projet. Lancez la synchronisation.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {projects.map(p => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-muted/30 border border-border">
                <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FolderKanban className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{p.display_name}</p>
                  {p.numero && <p className="text-xs text-muted-foreground">N° {p.numero}</p>}
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {p.statut}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Administration() {
  const [activeTab, setActiveTab] = useState('azure');

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Administration</h1>
          <p className="text-sm text-muted-foreground">Gérez les utilisateurs, groupes et paramètres</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border mb-6 overflow-x-auto">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div>
        {activeTab === 'azure' && <AdminAzureAd />}
        {activeTab === 'users_sync' && <SyncUsersPanel />}
        {activeTab === 'users' && <AdminUsers />}
        {activeTab === 'groups' && <AdminGroups />}
        {activeTab === 'projets' && <SyncProjectsPanel />}
        {activeTab === 'settings' && <AdminSettings />}
      </div>
    </div>
  );
}