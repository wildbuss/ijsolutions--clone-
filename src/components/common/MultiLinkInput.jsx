import { useState } from 'react';
import { Plus, X } from 'lucide-react';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

/**
 * MultiLinkInput — liste de liens (label + url) éditables
 * Props: value ([{label, url}]), onChange(newValue)
 */
export default function MultiLinkInput({ value = [], onChange }) {
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const add = () => {
    if (!newUrl.trim()) return;
    onChange([...value, { label: newLabel.trim() || newUrl.trim(), url: newUrl.trim() }]);
    setNewLabel('');
    setNewUrl('');
  };

  const remove = (i) => onChange(value.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      {value.map((link, i) => (
        <div key={i} className="flex items-center gap-2">
          <a href={link.url} target="_blank" rel="noopener noreferrer"
            className="flex-1 text-sm text-primary hover:underline truncate">
            {link.label || link.url}
          </a>
          <button type="button" onClick={() => remove(i)}
            className="p-1 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <input
          value={newLabel}
          onChange={e => setNewLabel(e.target.value)}
          placeholder="Label (optionnel)"
          className={`${inputCls} flex-1`}
        />
        <input
          value={newUrl}
          onChange={e => setNewUrl(e.target.value)}
          placeholder="URL du plan…"
          className={`${inputCls} flex-1`}
          onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), add())}
        />
        <button type="button" onClick={add}
          className="px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0">
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}