import { useState, useEffect, useRef } from 'react';
import { MapPin, Plus, ChevronDown, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';

/**
 * Smart dropdown pour le champ "Lieu".
 * - Charge depuis base44.entities.Lieu (actif = true)
 * - Paramètres d'abord, puis par nb_usages
 * - Permet d'ajouter un nouveau lieu à la volée
 * - Props: value, onChange, projet_id, placeholder
 */
export default function LieuDropdown({ value, onChange, projet_id = null, placeholder = 'Sélectionner ou ajouter un lieu…' }) {
  const [lieux, setLieux] = useState([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);

  const load = async () => {
    try {
      const all = await base44.entities.Lieu.list('nom', 500);
      let active = all.filter(l => l.actif !== false);
      if (projet_id) active = active.filter(l => !l.projet_id || l.projet_id === projet_id);
      active.sort((a, b) => {
        if (a.source === 'parametres' && b.source !== 'parametres') return -1;
        if (b.source === 'parametres' && a.source !== 'parametres') return 1;
        return (b.nb_usages || 0) - (a.nb_usages || 0);
      });
      setLieux(active);
    } catch {}
  };

  useEffect(() => { load(); }, [projet_id]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  const filtered = lieux.filter(l =>
    !search || l.nom.toLowerCase().includes(search.toLowerCase())
  );

  const showAdd = search.trim().length > 0 &&
    !lieux.find(l => l.nom.toLowerCase() === search.trim().toLowerCase());

  const handleSelect = async (lieu) => {
    onChange(lieu.nom);
    setSearch('');
    setOpen(false);
    // Increment nb_usages
    try {
      await base44.entities.Lieu.update(lieu.id, { nb_usages: (lieu.nb_usages || 0) + 1 });
    } catch {}
  };

  const handleAdd = async () => {
    const nom = search.trim();
    if (!nom || adding) return;
    setAdding(true);
    try {
      await base44.entities.Lieu.create({
        nom,
        source: 'formulaire',
        actif: true,
        nb_usages: 1,
        ...(projet_id ? { projet_id } : {}),
      });
      onChange(nom);
      setSearch('');
      setOpen(false);
      await load();
    } catch {}
    setAdding(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('');
    setSearch('');
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-input bg-background hover:border-ring focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
      >
        <MapPin className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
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
              onKeyDown={e => { if (e.key === 'Enter' && showAdd) { e.preventDefault(); handleAdd(); } }}
              placeholder="Rechercher ou taper un nouveau lieu…"
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 && !showAdd && (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">Aucun lieu trouvé</p>
            )}
            {filtered.map(l => (
              <button
                key={l.id}
                type="button"
                onClick={() => handleSelect(l)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent transition-colors ${value === l.nom ? 'bg-accent text-accent-foreground font-medium' : 'text-foreground'}`}
              >
                <MapPin className="w-3 h-3 text-red-400 flex-shrink-0" />
                <span className="flex-1 truncate">{l.nom}</span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {l.source === 'parametres'
                    ? <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">Paramètres</span>
                    : l.nb_usages > 0
                    ? <span className="text-[10px] text-muted-foreground">{l.nb_usages}×</span>
                    : null
                  }
                </div>
              </button>
            ))}
            {showAdd && (
              <button
                type="button"
                onClick={handleAdd}
                disabled={adding}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-primary hover:bg-primary/5 border-t border-border transition-colors font-medium"
              >
                <Plus className="w-4 h-4" />
                {adding ? 'Ajout…' : `Ajouter "${search.trim()}"`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}