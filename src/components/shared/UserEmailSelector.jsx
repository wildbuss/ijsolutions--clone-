import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Plus } from 'lucide-react';

/**
 * Sélecteur réutilisable : utilisateurs Azure AD + emails externes
 * Props:
 *   value: array d'objets { type: 'azure'|'external', email, name }
 *   onChange: callback(array)
 *   label: texte du label
 *   placeholder: texte placeholder
 */
export default function UserEmailSelector({
  value = [],
  onChange,
  label = 'Destinataires',
  placeholder = 'Rechercher ou ajouter...',
}) {
  const [allUsers, setAllUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');

  useEffect(() => {
    base44.entities.AzureUser.list()
      .then(users => setAllUsers((users||[]).filter(u => u.email && u.email.includes('@'))))
      .catch(console.error);
  }, []);

  const removeRecipient = (index) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const addAzureUser = (user) => {
    const newValue = [...value, {
      type: 'azure',
      email: user.email,
      name: user.full_name || user.email,
    }];
    onChange(newValue);
    setSearch('');
    setShowDropdown(false);
  };

  const addExternalEmail = () => {
    if (!manualEmail || !manualEmail.includes('@')) {
      alert('Email invalide');
      return;
    }
    const newValue = [...value, {
      type: 'external',
      email: manualEmail,
      name: manualName || manualEmail,
    }];
    onChange(newValue);
    setManualEmail('');
    setManualName('');
  };

  // Utilisateurs Azure non encore ajoutés
  const availableUsers = allUsers.filter(u =>
    !value.some(v => v.type === 'azure' && v.email === u.email) &&
    (u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-foreground">{label}</label>

      {/* Destinataires sélectionnés */}
      <div className="flex flex-wrap gap-1.5 p-2 border border-input rounded-lg min-h-[40px] bg-background">
        {value.map((recipient, i) => (
          <span
            key={i}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              recipient.type === 'azure'
                ? 'bg-blue-100 text-blue-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {recipient.type === 'azure' ? '👤' : '✉️'} {recipient.name}
            <button
              type="button"
              onClick={() => removeRecipient(i)}
              className="hover:opacity-70 ml-1"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      {/* Recherche Azure AD */}
      <div className="space-y-2">
        <input
          type="text"
          placeholder="Rechercher utilisateurs Azure..."
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          className="w-full px-3 py-2 text-sm border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        />

        {/* Dropdown utilisateurs Azure */}
        {showDropdown && availableUsers.length > 0 && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowDropdown(false)} />
            <div className="relative border border-input rounded-lg shadow-lg bg-card max-h-48 overflow-y-auto z-50">
              {availableUsers.map(user => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => addAzureUser(user)}
                  className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted text-left transition-colors border-b border-border last:border-b-0"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0 text-xs font-bold text-blue-600">
                    {(user.full_name || user.email).charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{user.full_name || '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  {user.role === 'admin' && (
                    <span className="text-xs bg-purple-100 text-purple-700 px-1.5 rounded shrink-0">
                      Admin
                    </span>
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowDropdown(false)}
                className="w-full text-xs text-muted-foreground py-1.5 hover:bg-muted border-t border-border"
              >
                Fermer ✕
              </button>
            </div>
          </>
        )}
      </div>

      {/* Email externe */}
      <div className="space-y-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
        <p className="text-xs font-medium text-amber-900">Ajouter un email externe</p>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Nom ou organisation"
            value={manualName}
            onChange={e => setManualName(e.target.value)}
            className="flex-1 px-2 py-1.5 text-sm border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <input
            type="email"
            placeholder="email@exemple.com"
            value={manualEmail}
            onChange={e => setManualEmail(e.target.value)}
            className="flex-1 px-2 py-1.5 text-sm border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="button"
            onClick={addExternalEmail}
            className="px-3 py-1.5 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 font-medium flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}