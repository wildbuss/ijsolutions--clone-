import React from 'react';
import { Trash2 } from 'lucide-react';

export default function LinkedPlansInput({ value = [], onChange }) {
  const updateItem = (index, next) => {
    const copy = [...value];
    copy[index] = next;
    onChange(copy);
  };

  const addItem = () => onChange([...(value || []), '']);
  const removeItem = (index) => onChange(value.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      {value.map((item, index) => (
        <div key={index} className="flex gap-2">
          <input
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            value={item}
            onChange={e => updateItem(index, e.target.value)}
            placeholder="https://..."
          />
          <button
            type="button"
            onClick={() => removeItem(index)}
            className="rounded-lg border border-input px-3 py-2 text-sm hover:bg-muted"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="rounded-lg border border-input px-3 py-2 text-sm hover:bg-muted"
      >
        + Ajouter un lien
      </button>
    </div>
  );
}
