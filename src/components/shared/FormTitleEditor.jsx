import { useState, useRef, useEffect } from 'react';
import { Bold, Italic, Underline, Type } from 'lucide-react';

/**
 * Éditeur de titre avec formatage basic (gras, italique, souligné)
 * Retourne du HTML formaté
 */
export default function FormTitleEditor({ value, onChange, placeholder = 'Titre' }) {
  const ref = useRef(null);
  const [init, setInit] = useState(false);

  useEffect(() => {
    if (ref.current && !init) {
      ref.current.innerHTML = value || '';
      setInit(true);
    }
  }, []);

  const exec = (cmd) => {
    document.execCommand(cmd, false, null);
    ref.current?.focus();
    onChange(ref.current?.innerHTML || '');
  };

  return (
    <div className="border border-input rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-ring">
      <div className="flex items-center gap-1 px-2 py-1.5 bg-muted/30 border-b border-border">
        <button
          type="button"
          title="Gras"
          onMouseDown={e => { e.preventDefault(); exec('bold'); }}
          className="p-1.5 rounded text-xs hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Italique"
          onMouseDown={e => { e.preventDefault(); exec('italic'); }}
          className="p-1.5 rounded text-xs hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Souligné"
          onMouseDown={e => { e.preventDefault(); exec('underline'); }}
          className="p-1.5 rounded text-xs hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-border mx-1" />
        <button
          type="button"
          title="Effacer formatage"
          onMouseDown={e => { e.preventDefault(); exec('removeFormat'); }}
          className="p-1.5 rounded text-xs hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <Type className="w-3.5 h-3.5" />
        </button>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange(ref.current?.innerHTML || '')}
        data-placeholder={placeholder}
        className="px-3 py-2.5 text-sm bg-background focus:outline-none min-h-12 empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground/50"
      />
    </div>
  );
}