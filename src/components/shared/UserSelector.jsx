import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Plus } from 'lucide-react';

/**
 * Sélecteur réutilisable d'utilisateurs Azure AD
 * Props:
 *   value: array d'emails sélectionnés
 *   onChange: callback(emails)
 *   label: texte du label (défaut: "Destinataires")
 *   placeholder: texte placeholder (défaut: "Rechercher...")
 *   maxHeight: hauteur max liste (défaut: "max-h-48")
 */
export default function UserSelector({
  value = [],
  onChange,
  label = 'Destinataires',
  placeholder = 'Rechercher un utilisateur...',
  maxHeight = 'max-h-48',
}) {
  const [allUsers, setAllUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    base44.entities.AzureUser.list()
      .then(users => setAllUsers((users||[]).filter(u => u.email && u.email.includes('@'))))
      .catch(console.error);
  }, []);

  const selectedUsers = allUsers.filter(u => value.includes(u.email));
  
  const filteredUsers = allUsers.filter(u => {
    if (value.includes(u.email)) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.job_title?.toLowerCase().includes(q)
    );
  });

  const toggleUser = (email) => {
    onChange(value.includes(email) ? value.filter(e => e !== email) : [...value, email]);
  };

  const addManualEmail = () => {
    if (search && search.includes('@') && !value.includes(search)) {
      onChange([...value, search]);
      setSearch('');
      setShowDropdown(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-foreground">{label}</label>
      
      <div className="flex flex-wrap gap-1 p-2 border border-input rounded-lg min-h-[40px] bg-background cursor-text"
        onClick={() => setShowDropdown(true)}>
        {selectedUsers.map(u => (
          <span key={u.email}
            className="flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded-full text-xs">
            {u.full_name || u.email}
            <button type="button" onClick={(e) => {
              e.stopPropagation();
              toggleUser(u.email);
            }} className="hover:text-destructive ml-1">×</button>
          </span>
        ))}
        
        <input
          type="text"
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          placeholder={selectedUsers.length === 0 ? placeholder : ''}
          className="flex-1 min-w-[150px] outline-none text-sm py-0.5 bg-transparent"
        />
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowDropdown(false)} />
          <div className={`relative border border-input rounded-lg shadow-lg bg-card ${maxHeight} overflow-y-auto z-50`}>
            {filteredUsers.length > 0 ? (
              filteredUsers.map(u => (
                <button
                  key={u.email}
                  type="button"
                  onClick={() => {
                    toggleUser(u.email);
                    setSearch('');
                    setShowDropdown(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted text-left transition-colors border-b border-border last:border-b-0">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-xs font-semibold text-primary">
                      {(u.full_name || u.email).charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{u.full_name || '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  {u.role === 'admin' && <span className="text-xs bg-purple-100 text-purple-700 px-1.5 rounded shrink-0">Admin</span>}
                </button>
              ))
            ) : (
              <div className="px-3 py-2 text-xs text-muted-foreground">Aucun utilisateur trouvé</div>
            )}

            {/* Option email manuel */}
            {search && search.includes('@') && !value.includes(search) && (
              <button
                type="button"
                onClick={addManualEmail}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted text-left border-t border-input transition-colors">
                <Plus size={14} className="text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Ajouter "{search}"</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDropdown(false)}
              className="w-full text-xs text-muted-foreground py-1.5 hover:bg-muted border-t border-input">
              Fermer ✕
            </button>
          </div>
        </>
      )}
    </div>
  );
}