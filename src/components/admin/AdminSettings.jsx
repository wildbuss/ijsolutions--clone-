import { useState, useEffect } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { notify } from '../../lib/useNotifications';

/**
 * Paramètres d'administration pour contrôler les comportements de suppression
 */
export default function AdminSettings() {
  const [settings, setSettings] = useState({
    allow_delete_signed_documents: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = localStorage.getItem('adminSettings');
      if (stored) {
        setSettings(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Erreur chargement paramètres:', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleSetting = (key) => {
    const updated = { ...settings, [key]: !settings[key] };
    setSettings(updated);
    localStorage.setItem('adminSettings', JSON.stringify(updated));
    notify(
      updated[key]
        ? `${key === 'allow_delete_signed_documents' ? 'Suppression de documents signés' : 'Paramètre'} activé`
        : `${key === 'allow_delete_signed_documents' ? 'Suppression de documents signés' : 'Paramètre'} désactivé`,
      'success'
    );
  };

  if (loading) {
    return <div className="text-muted-foreground">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
        <p className="text-sm text-amber-700">
          ⚠️ <strong>Paramètres sensibles.</strong> Ces options activent des fonctionnalités qui contournent les verrous de sécurité.
        </p>
      </div>

      {/* Option suppression documents signés */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h3 className="font-semibold text-foreground">Autoriser la suppression de documents signés</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Si activé, les administrateurs peuvent supprimer des documents verrouillés par signature.
            </p>
          </div>
          <button
            onClick={() => toggleSetting('allow_delete_signed_documents')}
            className={`flex-shrink-0 relative inline-flex h-8 w-14 rounded-full transition-colors ${
              settings.allow_delete_signed_documents
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            <span
              className={`inline-block h-7 w-7 rounded-full bg-white shadow-md transition-transform flex items-center justify-center ${
                settings.allow_delete_signed_documents ? 'translate-x-6.5' : 'translate-x-0.5'
              }`}
            >
              {settings.allow_delete_signed_documents ? (
                <Unlock className="w-4 h-4 text-red-500" />
              ) : (
                <Lock className="w-4 h-4 text-muted-foreground" />
              )}
            </span>
          </button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-700">
          💡 <strong>Note:</strong> Les changements sont appliqués immédiatement et n'affectent que les administrateurs.
        </p>
      </div>
    </div>
  );
}