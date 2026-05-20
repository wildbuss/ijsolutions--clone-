import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/lib/AppContext';
import { ChevronDown } from 'lucide-react';

/**
 * Sélecteur de projet avec recherche intégrée, connecté aux projets Azure AD (via AppContext).
 */
export default function ProjectSelect({
  value,
  onChange,
  placeholder = '— Sélectionner un projet —',
  className = '',
  disabled = false,
}) {
  const { projects, loadingProjects } = useApp();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = projects.find(p => p.id === value);

  const filtered = projects.filter(p =>
    !search ||
    (p.display_name || p.nom || '').toLowerCase().includes(search.toLowerCase()) ||
    (p.numero || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (p) => {
    onChange(p.id, p.display_name || p.nom || '', p.numero || '');
    setOpen(false);
    setSearch('');
  };

  const handleClear = () => {
    onChange('', '', '');
    setOpen(false);
    setSearch('');
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(o => !o)}
        disabled={disabled || loadingProjects}
        className={`w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-left flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-ring ${disabled || loadingProjects ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span className={selected ? 'text-foreground truncate flex items-center gap-2' : 'text-muted-foreground'}>
          {loadingProjects ? 'Chargement…' : selected ? (
            <>
              {selected.numero && (
                <span className="flex-shrink-0 text-xs font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                  {selected.numero}
                </span>
              )}
              <span className="truncate">{selected.display_name || selected.nom}</span>
            </>
          ) : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-2" />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher un projet…"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            <button
              type="button"
              onClick={handleClear}
              className="w-full px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted border-b border-border"
            >
              {placeholder}
            </button>
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">Aucun projet trouvé</p>
            ) : (
              filtered.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelect(p)}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground transition-colors ${value === p.id ? 'bg-accent text-accent-foreground font-medium' : 'text-foreground'}`}
                >
                  <div className="flex items-center gap-2">
                    {p.numero && (
                      <span className="flex-shrink-0 text-xs font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                        {p.numero}
                      </span>
                    )}
                    <span className="truncate">{p.display_name || p.nom}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}