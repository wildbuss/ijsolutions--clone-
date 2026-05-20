import { useState } from 'react';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

export default function StockItemForm({ item, projets, projetIdFixed, onSave, onCancel }) {
  const [form, setForm] = useState({
    projet_id: item?.projet_id || projetIdFixed || '',
    nom: item?.nom || '',
    categorie: item?.categorie || 'materiau',
    unite: item?.unite || '',
    quantite_stock: item?.quantite_stock ?? 0,
    quantite_min: item?.quantite_min ?? 0,
    prix_unitaire: item?.prix_unitaire ?? 0,
    fournisseur: item?.fournisseur || '',
    notes: item?.notes || '',
    // mouvements exclus : gérés séparément via MouvementModal, ne pas écraser
  });

  const handle = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    await onSave(form);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!projetIdFixed && (
        <div>
          <label className={labelCls}>Projet (optionnel)</label>
          <select value={form.projet_id} onChange={e => handle('projet_id', e.target.value)} className={inputCls}>
            <option value="">Aucun projet (stock général)</option>
            {projets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className={labelCls}>Nom de l'article *</label>
          <input value={form.nom} onChange={e => handle('nom', e.target.value)} required className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Catégorie</label>
          <select value={form.categorie} onChange={e => handle('categorie', e.target.value)} className={inputCls}>
            <option value="materiau">Matériau</option>
            <option value="equipement">Équipement</option>
            <option value="outil">Outil</option>
            <option value="consommable">Consommable</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>Unité</label>
          <input value={form.unite} onChange={e => handle('unite', e.target.value)} placeholder="m², kg, u…" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Quantité en stock</label>
          <input type="number" min={0} value={form.quantite_stock} onChange={e => handle('quantite_stock', parseFloat(e.target.value) || 0)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Seuil minimum (alerte)</label>
          <input type="number" min={0} value={form.quantite_min} onChange={e => handle('quantite_min', parseFloat(e.target.value) || 0)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Prix unitaire ($)</label>
          <input type="number" min={0} step="0.01" value={form.prix_unitaire} onChange={e => handle('prix_unitaire', parseFloat(e.target.value) || 0)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Fournisseur</label>
          <input value={form.fournisseur} onChange={e => handle('fournisseur', e.target.value)} className={inputCls} />
        </div>
        <div className="col-span-2">
          <label className={labelCls}>Notes</label>
          <textarea value={form.notes} onChange={e => handle('notes', e.target.value)} rows={2} className={inputCls} />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
        <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">Enregistrer</button>
      </div>
    </form>
  );
}