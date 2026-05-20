import { Minus, Plus } from 'lucide-react';

/**
 * RevisionField — Champ unifié de révision avec boutons [−] [+]
 * Identique au système Livrable.
 * Props:
 *   value: string (ex: "ODCP-001")
 *   prefix: string (ex: "ODCP")
 *   onChange: fn(newValue: string)
 *   error: string (optionnel)
 */
export default function RevisionField({ value, prefix, onChange, error, label }) {
  const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

  const parseNum = (val) => {
    if (!val) return 0;
    const m = val.match(/^[^-]+-(\d+)$/);
    return m ? parseInt(m[1]) : 0;
  };

  const changeBy = (delta) => {
    const current = parseNum(value);
    const next = Math.max(1, current + delta);
    onChange(`${prefix}-${next.toString().padStart(3, '0')}`);
  };

  const handleManual = (e) => {
    onChange(e.target.value);
  };

  return (
    <div>
      {(label !== '' && label !== undefined) || label === undefined ? (
        <label className="block text-xs font-medium text-muted-foreground mb-1">{label || 'Numéro'}</label>
      ) : null}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => changeBy(-1)}
          className="w-8 h-9 flex items-center justify-center rounded-lg border border-border hover:bg-muted text-muted-foreground flex-shrink-0"
        >
          <Minus className="w-3 h-3" />
        </button>
        <input
          value={value || ''}
          onChange={handleManual}
          placeholder={`${prefix}-001`}
          className={`${inputCls} text-center font-mono ${error ? 'border-destructive' : ''}`}
        />
        <button
          type="button"
          onClick={() => changeBy(1)}
          className="w-8 h-9 flex items-center justify-center rounded-lg border border-border hover:bg-muted text-muted-foreground flex-shrink-0"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
      {error && <p className="text-xs text-destructive mt-1">{error}</p>}
    </div>
  );
}