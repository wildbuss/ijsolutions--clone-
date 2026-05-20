import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Section collapsible réutilisable — modèle Incident form
 * Props: title, defaultOpen, children, icon (Lucide component)
 */
export default function CollapsibleSection({ title, defaultOpen = false, children, icon: Icon, iconColor = 'text-muted-foreground' }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          {Icon && <Icon className={`w-4 h-4 ${iconColor}`} />}
          <span className="font-semibold text-sm text-foreground">{title}</span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}
        />
      </button>
      {open && (
        <div className="px-5 pb-5 pt-3 border-t border-border">
          {children}
        </div>
      )}
    </div>
  );
}