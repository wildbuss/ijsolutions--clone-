import { useState, useEffect, useRef } from 'react';
import { User, ChevronDown, X, Plus } from 'lucide-react';
import { base44 } from '@/api/base44Client';

/**
 * Champ utilisateur intelligent.
 * - Dropdown Azure AD users
 * - Saisie libre avec option "+ Ajouter"
 * - autoFill: pré-remplit avec l'utilisateur connecté
 */
export default function SmartUserField({ label, value, onChange, placeholder = 'Sélectionner ou saisir…', autoFill = false, readOnly = false }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    base44.entities.AzureUser.list('full_name', 500)
      .then(list => setUsers((list || []).filter(u => u.email && u.email.includes('@'))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  const filtered = users.filter(u => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (u.full_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
  });

  const showAdd = search.trim().length > 1 &&
    !users.find(u => (u.full_name || '').toLowerCase() === search.trim().toLowerCase());

  const handleSelect = (u) => {
    onChange(u.full_name || u.email);
    setSearch('');
    setOpen(false);
  };

  const handleAddFree = () => {
    if (!search.trim()) return;
    onChange(search.trim());
    setSearch('');
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('');
    setSearch('');
  };

  const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

  if (readOnly) {
    return (
      <div>
        {label && <label className={labelCls}>{label}</label>}
        <input value={value || ''} readOnly className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground`} />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      {label && <label className={labelCls}>{label}</label>}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-input bg-background hover:border-ring focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
      >
        <User className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        <span className={`flex-1 text-left truncate ${value ? 'text-foreground' : 'text-muted-foreground'}`}>
          {value || placeholder}
        </span>
        {value
          ? <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground flex-shrink-0" onClick={handleClear} />
          : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        }
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              ref={inputRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && showAdd) { e.preventDefault(); handleAddFree(); } }}
              placeholder="Rechercher ou saisir un nom…"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 && !showAdd && (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">Aucun utilisateur trouvé</p>
            )}
            {filtered.map(u => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleSelect(u)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent transition-colors ${value === (u.full_name || u.email) ? 'bg-accent text-accent-foreground font-medium' : 'text-foreground'}`}
              >
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-[10px] font-bold text-primary">
                    {(u.full_name || u.email || '?')[0].toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium">{u.full_name || u.email}</div>
                  {u.job_title && <div className="text-xs text-muted-foreground truncate">{u.job_title}</div>}
                </div>
              </button>
            ))}
            {showAdd && (
              <button
                type="button"
                onClick={handleAddFree}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-primary hover:bg-primary/5 border-t border-border transition-colors font-medium"
              >
                <Plus className="w-4 h-4" />
                Ajouter "{search.trim()}" comme nouvel utilisateur
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}