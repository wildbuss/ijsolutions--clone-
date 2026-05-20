import { useState } from 'react';
import { stripHtml } from '@/lib/utils';
import { Plus, X, Wrench, FileText } from 'lucide-react';

const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 });
const clean = (v) => typeof v === 'string' ? stripHtml(v) : (v?.titre ? stripHtml(v.titre) : (v?.nom ? v.nom : String(v || '')));

/**
 * ODCPBTLinker — Liaison BT/Livrable avec sommaire
 * Props: btLies, allBTs, allLivrables, onChange, montantBase
 */
export default function ODCPBTLinker({ btLies = [], allBTs = [], allLivrables = [], onChange, montantBase = 0 }) {
  const [showModal, setShowModal] = useState(false);
  const [typeForm, setTypeForm] = useState('BT');

  const btLiesIds = btLies.map(b => b.bt_id);
  const totalBT = btLies.reduce((s, b) => s + (b.montant || 0), 0);
  const totalFinal = montantBase + totalBT;

  const toggleBT = (bt) => {
    const exists = btLiesIds.includes(bt.id);
    if (exists) {
      onChange(btLies.filter(b => b.bt_id !== bt.id));
    } else {
      onChange([...btLies, {
        bt_id:   bt.id,
        numero:  bt.numero || '',
        titre:   clean(bt.titre),
        montant: bt.montant_total || 0,
        statut:  bt.statut || '',
        type:    'BT',
      }]);
    }
  };

  const toggleLivrable = (lv) => {
    const exists = btLiesIds.includes(lv.id);
    if (exists) {
      onChange(btLies.filter(b => b.bt_id !== lv.id));
    } else {
      onChange([...btLies, {
        bt_id:   lv.id,
        numero:  lv.numero || '',
        titre:   clean(lv.titre),
        montant: lv.montant || 0,
        statut:  lv.statut || '',
        type:    'Livrable',
        type_livrable: lv.type_livrable || lv.submittal_type || '',
      }]);
    }
  };

  const removeItem = (bt_id) => onChange(btLies.filter(b => b.bt_id !== bt_id));

  return (
    <div className="space-y-3">
      {/* Sommaire */}
      <div className="border border-border rounded-xl overflow-hidden bg-card">
        <div className="px-4 py-3 bg-muted/30 border-b border-border">
          <span className="text-sm font-semibold text-foreground">SOMMAIRE DES COÛTS</span>
        </div>
        <div className="p-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Montant de base ODCP :</span>
            <span className="font-medium text-foreground">{fmt(montantBase)}</span>
          </div>
          {btLies.length > 0 && (
            <div className="space-y-1 pt-1">
              <p className="text-xs font-medium text-muted-foreground mb-1">Formulaires liés :</p>
              {btLies.map(b => (
                <div key={b.bt_id} className="flex items-center justify-between gap-2 py-1 px-2 rounded-lg bg-muted/20">
                  <div className="flex items-center gap-2 min-w-0">
                    {b.type === 'Livrable'
                      ? <FileText className="w-3 h-3 text-indigo-500 flex-shrink-0" />
                      : <Wrench className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                    <div className="min-w-0">
                      {b.numero && (
                        <span className="font-mono text-xs font-semibold text-primary mr-1.5">{b.numero}</span>
                      )}
                      <span className="text-foreground text-xs truncate">{b.titre || '—'}</span>
                      {b.type && <span className="ml-1.5 text-[10px] text-muted-foreground">({b.type})</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="font-medium text-primary text-xs">{fmt(b.montant)}</span>
                    <button type="button" onClick={() => removeItem(b.bt_id)}
                      className="p-0.5 rounded hover:bg-red-50 text-red-400 hover:text-red-600">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="pt-2 border-t border-border flex justify-between font-bold text-base text-primary">
            <span>TOTAL :</span>
            <span>{fmt(totalFinal)}</span>
          </div>
        </div>
      </div>

      <button type="button" onClick={() => setShowModal(true)}
        className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
        <Plus className="w-4 h-4" /> Ajouter un formulaire lié
      </button>

      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowModal(false)}>
          <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold text-foreground">Lier des formulaires</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded hover:bg-muted text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 pt-4 pb-2">
              <div className="flex gap-2">
                {['BT', 'Livrable'].map(t => (
                  <button key={t} type="button" onClick={() => setTypeForm(t)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors
                      ${typeForm === t ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 pb-4">
              {typeForm === 'BT' && (
                <div className="space-y-2 mt-3">
                  {allBTs.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Aucun BT pour ce projet.</p>
                  ) : allBTs.map(bt => {
                    const isLinked = btLiesIds.includes(bt.id);
                    const titreBT = clean(bt.titre);
                    return (
                      <label key={bt.id}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors
                          ${isLinked ? 'bg-primary/5 border-primary/30' : 'border-border hover:bg-muted/40'}`}>
                        <input type="checkbox" checked={isLinked} onChange={() => toggleBT(bt)} className="rounded accent-primary" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {bt.numero && <span className="font-mono text-xs font-semibold text-primary">{bt.numero}</span>}
                            <span className="font-medium text-sm text-foreground">{titreBT || '—'}</span>
                          </div>
                          {bt.statut && <span className="text-xs text-muted-foreground">{bt.statut}</span>}
                        </div>
                        <span className="text-sm font-semibold text-primary flex-shrink-0">{fmt(bt.montant_total)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {typeForm === 'Livrable' && (
                <div className="space-y-2 mt-3">
                  {allLivrables.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Aucun livrable pour ce projet.</p>
                  ) : allLivrables.map(lv => {
                    const isLinked = btLiesIds.includes(lv.id);
                    const titreLV = clean(lv.titre);
                    return (
                      <label key={lv.id}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors
                          ${isLinked ? 'bg-indigo-50 border-indigo-200' : 'border-border hover:bg-muted/40'}`}>
                        <input type="checkbox" checked={isLinked} onChange={() => toggleLivrable(lv)} className="rounded accent-indigo-600" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {lv.numero && <span className="font-mono text-xs font-semibold text-indigo-600">{lv.numero}</span>}
                            {lv.type_livrable && <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">{lv.type_livrable}</span>}
                            <span className="font-medium text-sm text-foreground">{titreLV || '—'}</span>
                          </div>
                          {lv.statut && <span className="text-xs text-muted-foreground">{lv.statut}</span>}
                        </div>
                        <span className="text-sm font-semibold text-indigo-600 flex-shrink-0">{fmt(lv.montant || 0)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-border flex justify-end">
              <button type="button" onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
