import { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { ChevronDown, Plus, Check, X } from 'lucide-react';

/**
 * DbLocaleDropdown — Dropdown connecté à l'entité DbLocale
 * Valeurs persistées en DB par type. Position fixed pour éviter le clipping dans modals.
 * onChange appelé de manière stable via setTimeout pour éviter les conflits de rendu React.
 */
export default function DbLocaleDropdown({
  type,
  value = '',
  onChange,
  projet_id,
  placeholder,
  allowCreate = true,
}) {
  const [options, setOptions]   = useState([]);
  const [search,  setSearch]    = useState('');
  const [open,    setOpen]      = useState(false);
  const [adding,  setAdding]    = useState(false);
  const [pos,     setPos]       = useState({ top: 0, left: 0, width: 200 });
  const triggerRef  = useRef(null);
  const listRef     = useRef(null);
  // Ref stable pour onChange — évite les closures stales
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const loadOptions = useCallback(async () => {
    if (!type) return;
    try {
      const rows = await base44.entities.DbLocale.filter({ type }).catch(() => []);
      const seen = new Set();
      const unique = [];
      for (const r of rows) {
        const key = (r.valeur || '').toLowerCase().trim();
        if (key && !seen.has(key)) { seen.add(key); unique.push(r); }
      }
      unique.sort((a, b) => (a.valeur || '').localeCompare(b.valeur || '', 'fr'));
      setOptions(unique);
    } catch { setOptions([]); }
  }, [type]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  const openDropdown = () => {
    if (!triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const above = spaceBelow < 260 && r.top > 260;
    setPos({
      left: r.left, width: r.width,
      top:    above ? undefined : r.bottom + 2,
      bottom: above ? window.innerHeight - r.top + 2 : undefined,
    });
    setOpen(true);
    setSearch('');
  };

  // Fermer au clic extérieur
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!triggerRef.current?.contains(e.target) && !listRef.current?.contains(e.target))
        setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  // select() : appelle onChange via ref stable + setTimeout pour éviter conflits React
  const select = useCallback((val) => {
    setOpen(false);
    setSearch('');
    // setTimeout(0) garantit que le dropdown est fermé AVANT que le parent re-rende
    setTimeout(() => { onChangeRef.current?.(val); }, 0);
  }, []);

  const createNew = async () => {
    const val = search.trim();
    if (!val || adding) return;
    setAdding(true);
    try {
      const payload = { type, valeur: val, actif: true };
      if (projet_id) payload.projet_id = projet_id;
      await base44.entities.DbLocale.create(payload);
      await loadOptions();
      select(val);
    } catch (err) {
      console.error('[DbLocaleDropdown] create error:', err);
    } finally {
      setAdding(false);
    }
  };

  const filtered = options.filter(o =>
    (o.valeur || '').toLowerCase().includes(search.toLowerCase())
  );
  const showCreate = allowCreate && search.trim() &&
    !options.find(o => (o.valeur || '').toLowerCase() === search.trim().toLowerCase());

  const ph = placeholder || (allowCreate ? 'Sélectionner ou ajouter…' : 'Sélectionner…');

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={open ? () => setOpen(false) : openDropdown}
        className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg border border-input bg-background hover:bg-muted/30 transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <span className={value ? 'text-foreground truncate' : 'text-muted-foreground'}>
          {value || ph}
        </span>
        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
          {value && (
            <span
              role="button"
              tabIndex={-1}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setTimeout(() => onChangeRef.current?.(''), 0); }}
              className="p-0.5 rounded hover:bg-muted"
            >
              <X className="w-3 h-3 text-muted-foreground" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {open && (
        <div
          ref={listRef}
          style={{ position: 'fixed', zIndex: 99999, left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
          className="bg-popover border border-border rounded-lg shadow-2xl overflow-hidden"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="p-2 border-b border-border">
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filtered.length > 0) select(filtered[0].valeur);
                  else if (showCreate) createNew();
                }
                if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
              }}
              placeholder="Rechercher…"
              className="w-full px-2 py-1.5 text-sm rounded border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.map(opt => (
              <button
                key={opt.id}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); select(opt.valeur); }}
                className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted/50 transition-colors text-left"
              >
                <span>{opt.valeur}</span>
                {value === opt.valeur && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
              </button>
            ))}
            {showCreate && (
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); createNew(); }}
                disabled={adding}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-primary/5 border-t border-border disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {adding ? 'Ajout en cours…' : `Ajouter « ${search.trim()} »`}
              </button>
            )}
            {filtered.length === 0 && !search.trim() && (
              <p className="px-3 py-4 text-xs text-muted-foreground text-center italic">
                {allowCreate ? 'Tapez pour rechercher ou créer une valeur' : 'Aucune valeur disponible'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
