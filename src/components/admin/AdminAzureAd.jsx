import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useApp } from '@/lib/AppContext';

export default function AdminAzureAd() {
  const { users, syncing, syncResult, syncFromAzure } = useApp();

  return (
    <div className="space-y-6">
      {/* Synchronisation Azure AD */}
      <div className="flex items-center justify-between p-4 border border-border rounded-xl bg-card">
        <div>
          <p className="font-semibold text-foreground">Azure Active Directory</p>
          <p className="text-sm text-muted-foreground">{users.length} utilisateur(s) synchronisé(s)</p>
        </div>
        <button
          onClick={syncFromAzure}
          disabled={syncing}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 font-medium flex items-center gap-2"
        >
          {syncing && <Loader2 className="w-4 h-4 animate-spin" />}
          {syncing ? '⏳ Sync en cours...' : '🔄 Synchroniser Azure AD'}
        </button>
      </div>

      {syncResult && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          ✅ {syncResult.created} créé(s) · {syncResult.updated} mis à jour · {syncResult.errors} erreur(s)
        </div>
      )}

      {/* Utilisateurs */}
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-muted/50 border-b border-border">
          <p className="font-medium text-sm text-foreground">Utilisateurs ({users.length})</p>
        </div>
        <div className="divide-y divide-border max-h-80 overflow-y-auto">
          {users.map((u) => (
            <div key={u.id} className="flex items-center gap-3 px-4 py-2">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">
                  {(u.full_name || u.email).charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{u.full_name || '—'}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {u.email}{u.job_title ? ` · ${u.job_title}` : ''}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  u.role === 'admin'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {u.role || 'user'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}