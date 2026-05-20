import { useState } from 'react';
import { X, PenLine } from 'lucide-react';
import SignatureCanvas from './SignatureCanvas';

/**
 * Modal de signature générique
 * Props: open, title, signataires [{key, label}], onSave({key, dataURL}), onClose
 */
export default function SignatureModal({ open, title, signataires = [], onSave, onClose }) {
  const [activeSignataire, setActiveSignataire] = useState(signataires[0]?.key || '');

  if (!open) return null;

  const current = signataires.find(s => s.key === activeSignataire) || signataires[0];

  const handleSave = (dataURL) => {
    onSave({ key: current.key, dataURL });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-lg">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PenLine className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground text-sm">{title || 'Signature électronique'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Onglets signataires si plusieurs */}
        {signataires.length > 1 && (
          <div className="flex gap-1 p-3 pb-0">
            {signataires.map(s => (
              <button key={s.key} onClick={() => setActiveSignataire(s.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${activeSignataire === s.key ? 'bg-primary text-primary-foreground' : 'border border-border text-muted-foreground hover:bg-muted'}`}>
                {s.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-5">
          <SignatureCanvas
            signataire={current?.label || ''}
            onSave={handleSave}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
}