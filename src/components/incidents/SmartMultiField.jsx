import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, ChevronRight } from 'lucide-react';
import RichTextEditor from '../shared/RichTextEditor';

/**
 * SmartMultiField — searchable multi-select dropdown + RichTextEditor
 * Props: label, options (array or {groupName: [items]}), selected, onSelect,
 *        richValue, onRichChange, placeholder, grouped
 */
export default function SmartMultiField({
  label,
  options = [],
  selected = [],
  onSelect,
  richValue = '',
  onRichChange,
  placeholder = 'Rechercher et sélectionner...',
  grouped = false,
  rtePlaceholder = 'Notes libres...',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({});
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggle = (item) => {
    const next = selected.includes(item)
      ? selected.filter(s => s !== item)
      : [...selected, item];
    onSelect(next);
  };

  const toggleGroup = (group) => {
    setExpandedGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  const flatOptions = grouped
    ? Object.values(options).flat()
    : options;

  const filterItem = (item) => !search || item.toLowerCase().includes(search.toLowerCase());

  const renderFlat = () =>
    flatOptions.filter(filterItem).map(item => (
      <button key={item} type="button"
        onClick={() => toggle(item)}
        className={`w-full text-left px-3 py-1.5 text-sm transition-colors hover:bg-accent ${selected.includes(item) ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'}`}>
        <span className="flex items-center gap-2">
          <span className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center text-xs ${selected.includes(item) ? 'bg-primary border-primary text-white' : 'border-input'}`}>
            {selected.includes(item) && '✓'}
          </span>
          {item}
        </span>
      </button>
    ));

  const renderGrouped = () =>
    Object.entries(options).map(([group, items]) => {
      const filtered = items.filter(filterItem);
      if (filtered.length === 0) return null;
      const isOpen = expandedGroups[group] !== false; // default open
      return (
        <div key={group}>
          <button type="button"
            onClick={() => toggleGroup(group)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide hover:bg-muted/50 transition-colors">
            <span>{group}</span>
            <ChevronRight className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
          </button>
          {isOpen && filtered.map(item => (
            <button key={item} type="button"
              onClick={() => toggle(item)}
              className={`w-full text-left px-4 py-1.5 text-sm transition-colors hover:bg-accent ${selected.includes(item) ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'}`}>
              <span className="flex items-center gap-2">
                <span className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center text-xs ${selected.includes(item) ? 'bg-primary border-primary text-white' : 'border-input'}`}>
                  {selected.includes(item) && '✓'}
                </span>
                {item}
              </span>
            </button>
          ))}
        </div>
      );
    });

  return (
    <div className="space-y-2">
      {label && <label className="block text-xs font-medium text-muted-foreground">{label}</label>}

      {/* Dropdown trigger */}
      <div ref={ref} className="relative">
        <button type="button"
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-input bg-background hover:border-ring focus:outline-none transition-colors text-left">
          <Search className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          <span className="flex-1 text-muted-foreground truncate">{placeholder}</span>
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        </button>

        {open && (
          <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
            <div className="p-2 border-b border-border">
              <input
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher..."
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="max-h-52 overflow-y-auto">
              {grouped ? renderGrouped() : renderFlat()}
            </div>
          </div>
        )}
      </div>

      {/* Selected chips */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map(s => (
            <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
              {s}
              <button type="button" onClick={() => toggle(s)} className="hover:text-destructive ml-0.5">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* RichTextEditor */}
      <RichTextEditor
        value={richValue}
        onChange={onRichChange}
        rows={3}
        placeholder={rtePlaceholder}
      />
    </div>
  );
}