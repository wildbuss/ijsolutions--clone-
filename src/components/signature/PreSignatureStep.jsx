import { useState } from 'react';
import { PenLine, ShieldCheck, AlertTriangle, ChevronRight, Trash2 } from 'lucide-react';
import SignatureCanvas from './SignatureCanvas';

/**
 * Étape de signature AVANT l'enregistrement du formulaire.
 * 
 * Props:
 *   signataires: [{key, label}]  — définition des signataires
 *   signatures: {key: dataURL}   — signatures déjà capturées dans ce session
 *   onChange: (key, dataURL|null) => void
 *   required: bool — si true, au moins une signature est obligatoire avant de soumettre
 */
export default function PreSignatureStep({ signataires = [], signatures = {}, onChange, required = false }) {
  const [activeKey, setActiveKey] = useState(null);

  const handleSave = (dataURL) => {
    onChange(activeKey, dataURL);
    setActiveKey(null);
  };

  const handleClear = (key) => {
    onChange(key, null);
  };

  const signedCount = signataires.filter(s => !!signatures[s.key]).length;

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* En-tête */}
      <div className="flex items-center gap-2.5 px-4 py-3 bg-muted/40 border-b border-border">
        <PenLine className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">Signatures électroniques</span>
        {required && signedCount === 0 && (
          <span className="ml-auto flex items-center gap-1 text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
            <AlertTriangle className="w-3 h-3" /> Requise avant enregistrement
          </span>
        )}
        {signedCount > 0 && (
          <span className="ml-auto flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" /> {signedCount}/{signataires.length} signée(s)
          </span>
        )}
      </div>

      <div className="p-4 space-y-3">
        {signataires.map(s => {
          const isSigned = !!signatures[s.key];
          const isCapturing = activeKey === s.key;

          return (
            <div key={s.key} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
                {isSigned && !isCapturing && (
                  <button
                    type="button"
                    onClick={() => handleClear(s.key)}
                    className="flex items-center gap-1 text-xs text-destructive hover:underline"
                  >
                    <Trash2 className="w-3 h-3" /> Effacer
                  </button>
                )}
              </div>

              {isSigned && !isCapturing ? (
                /* Signature capturée — affichage */
                <div
                  className="flex items-center gap-3 p-2 bg-green-50 border border-green-200 rounded-lg cursor-pointer hover:bg-green-100 transition-colors"
                  onClick={() => setActiveKey(s.key)}
                  title="Cliquer pour modifier la signature"
                >
                  <ShieldCheck className="w-4 h-4 text-green-600 flex-shrink-0" />
                  <img src={signatures[s.key]} alt={s.label} className="h-10 max-w-[200px] object-contain" />
                  <ChevronRight className="w-3.5 h-3.5 text-green-500 ml-auto" />
                </div>
              ) : isCapturing ? (
                /* Canvas actif */
                <div className="border border-primary/30 rounded-xl p-3 bg-background">
                  <SignatureCanvas
                    signataire={s.label}
                    onSave={handleSave}
                    onCancel={() => setActiveKey(null)}
                  />
                </div>
              ) : (
                /* Bouton pour ouvrir le canvas */
                <button
                  type="button"
                  onClick={() => setActiveKey(s.key)}
                  className="w-full flex items-center justify-between px-3 py-2.5 border-2 border-dashed border-border rounded-lg text-sm text-muted-foreground hover:border-primary/40 hover:bg-muted/50 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <PenLine className="w-4 h-4" /> Signer ici — {s.label}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}