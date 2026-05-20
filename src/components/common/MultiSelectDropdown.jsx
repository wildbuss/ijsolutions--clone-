import { useState, useEffect, useRef } from 'react';
import { ChevronDown, X, Search, ChevronRight } from 'lucide-react';

/**
 * Dropdown multi-select générique avec groupes par catégorie.
 * Props:
 *   value: string[]     — noms sélectionnés
 *   onChange: fn        — callback(newArray)
 *   items: [{nom, categorie, unite?}]
 *   placeholder: string
 *   loading: boolean
 *   emptyText: string
 */
export default function MultiSelectDropdown({ value = [], onChange, items = [], placeholder = 'Sélectionner…', loading = false, emptyText = 'Aucun élément disponible' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const ref = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  const toggle = (nom) => {
    if (value.includes(nom)) onChange(value.filter(v => v !== nom));
    else onChange([...value, nom]);
  };

  const remove = (nom, e) => {
    e.stopPropagation();
    onChange(value.filter(v => v !== nom));
  };

  const filtered = items.filter(i =>
    !search || i.nom.toLowerCase().includes(search.toLowerCase()) || (i.categorie || '').toLowerCase().includes(search.toLowerCase())
  );

  const grouped = filtered.reduce((acc, item) => {
    const cat = item.categorie || 'Autre';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  const toggleCollapse = (cat) => setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full min-h-[38px] flex items-start gap-2 px-3 py-2 text-sm rounded-lg border border-input bg-background hover:border-ring focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
      >
        <div className="flex-1 flex flex-wrap gap-1 text-left">
          {value.length === 0
            ? <span className="text-muted-foreground self-center">{loading ? 'Chargement…' : placeholder}</span>
            : value.map(nom => (
              <span key={nom} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                {nom}
                <X className="w-2.5 h-2.5 cursor-pointer hover:text-destructive" onClick={e => remove(nom, e)} />
              </span>
            ))
          }
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                ref={inputRef}
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher…"
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {Object.keys(grouped).length === 0 && (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">{loading ? 'Chargement…' : emptyText}</p>
            )}
            {Object.entries(grouped).map(([cat, catItems]) => (
              <div key={cat}>
                <button
                  type="button"
                  onClick={() => toggleCollapse(cat)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-muted/40 hover:bg-muted/60 transition-colors"
                >
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{cat}</span>
                  <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${collapsed[cat] ? '' : 'rotate-90'}`} />
                </button>
                {!collapsed[cat] && catItems.map(item => (
                  <button
                    key={item.id || item.nom}
                    type="button"
                    onClick={() => toggle(item.nom)}
                    className={`w-full flex items-center gap-3 px-4 py-2 text-sm text-left hover:bg-accent transition-colors ${value.includes(item.nom) ? 'bg-primary/5' : ''}`}
                  >
                    <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${value.includes(item.nom) ? 'bg-primary border-primary' : 'border-input'}`}>
                      {value.includes(item.nom) && <div className="w-2 h-2 rounded-sm bg-white" />}
                    </div>
                    <span className="flex-1 text-foreground">{item.nom}</span>
                    {item.unite && <span className="text-xs text-muted-foreground">{item.unite}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {value.length > 0 && (
            <div className="px-3 py-2 border-t border-border">
              <button type="button" onClick={() => onChange([])} className="text-xs text-muted-foreground hover:text-destructive transition-colors">
                Tout désélectionner ({value.length})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}