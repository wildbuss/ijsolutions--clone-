import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { ChevronDown, Plus, Check } from 'lucide-react';

/**
 * ContratDropdown — comme LieuDropdown mais pour les contrats ODCP
 * Sauvegarde les nouvelles valeurs dans DbLocale.contrats
 */
export default function ContratDropdown({ value, onChange, projet_id, placeholder = 'Sélectionner ou ajouter un contrat…' }) {
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const load = async () => {
    if (!projet_id) return;
    const dbs = await base44.entities.DbLocale.filter({ projet_id }).catch(() => []);
    setOptions(dbs[0]?.contrats || []);
  };

  useEffect(() => { load(); }, [projet_id]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));

  const select = (val) => {
    onChange(val);
    setSearch('');
    setOpen(false);
  };

  const addNew = async () => {
    const val = search.trim();
    if (!val || !projet_id) return;
    if (!options.includes(val)) {
      const dbs = await base44.entities.DbLocale.filter({ projet_id }).catch(() => []);
      if (dbs[0]) {
        await base44.entities.DbLocale.update(dbs[0].id, { contrats: [...options, val] });
      } else {
        await base44.entities.DbLocale.create({ projet_id, contrats: [val] });
      }
      setOptions(prev => [...prev, val]);
    }
    select(val);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg border border-input bg-background hover:bg-muted/30 transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <span className={value ? 'text-foreground' : 'text-muted-foreground'}>
          {value || placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), filtered.length === 0 ? addNew() : select(filtered[0]))}
              placeholder="Rechercher ou ajouter…"
              className="w-full px-2 py-1.5 text-sm rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.map(opt => (
              <button
                key={opt}
                type="button"
                onClick={() => select(opt)}
                className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted/50 transition-colors text-left"
              >
                <span>{opt}</span>
                {value === opt && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
              </button>
            ))}
            {search.trim() && !options.includes(search.trim()) && (
              <button
                type="button"
                onClick={addNew}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-primary/5 transition-colors border-t border-border"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter « {search.trim()} »
              </button>
            )}
            {filtered.length === 0 && !search.trim() && (
              <p className="px-3 py-4 text-xs text-muted-foreground text-center">Aucun contrat enregistré.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}