import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

export default function MouvementModal({ item, defaultType, onSave, onCancel }) {
  const [type, setType] = useState(defaultType || 'entree');
  const [quantite, setQuantite] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    await onSave({ type, quantite: parseFloat(quantite) || 0, reference, note });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-sm">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-foreground">Mouvement de stock</h2>
          <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Article : <span className="text-foreground font-semibold">{item.nom}</span></p>
            <p className="text-xs text-muted-foreground">Stock actuel : <span className="font-semibold text-foreground">{item.quantite_stock || 0} {item.unite}</span></p>
          </div>

          {/* Type */}
          <div className="flex gap-2">
            <button type="button" onClick={() => setType('entree')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium border transition-colors ${type === 'entree' ? 'bg-green-100 text-green-700 border-green-300' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              <ArrowDown className="w-4 h-4" /> Entrée
            </button>
            <button type="button" onClick={() => setType('sortie')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium border transition-colors ${type === 'sortie' ? 'bg-orange-100 text-orange-700 border-orange-300' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              <ArrowUp className="w-4 h-4" /> Sortie
            </button>
          </div>

          <div>
            <label className={labelCls}>Quantité *</label>
            <input type="number" min={0.01} step="0.01" value={quantite} onChange={e => setQuantite(e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Référence (BT, ODCP…)</label>
            <input value={reference} onChange={e => setReference(e.target.value)} placeholder="Ex: BT-003" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Note</label>
            <input value={note} onChange={e => setNote(e.target.value)} className={inputCls} />
          </div>

          <div className="flex gap-2 pt-2 border-t border-border">
            <button type="button" onClick={onCancel} className="flex-1 px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
            <button type="submit" className={`flex-1 px-4 py-2 text-sm rounded-lg font-medium transition-colors ${type === 'entree' ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-orange-600 text-white hover:bg-orange-700'}`}>
              Confirmer {type === 'entree' ? 'l\'entrée' : 'la sortie'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}