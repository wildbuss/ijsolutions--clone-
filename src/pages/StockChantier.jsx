import { useState, useEffect } from 'react';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Trash2, Package, AlertTriangle, ArrowDown, ArrowUp, Edit2, ChevronLeft } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { notify } from '../lib/useNotifications';
import MouvementModal from '../components/stock/MouvementModal';
import StockItemForm from '../components/stock/StockItemForm';

const CAT_COLORS = {
  materiau: 'bg-blue-100 text-blue-700',
  equipement: 'bg-teal-100 text-teal-700',
  outil: 'bg-orange-100 text-orange-700',
  consommable: 'bg-gray-100 text-gray-600',
};

export default function StockChantier() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'create' | item
  const [mouvModal, setMouvModal] = useState(null); // null | {item, type}
  const [confirm, setConfirm] = useState(null);
  const [filterCat, setFilterCat] = useState('');
  const [filterProjet, setFilterProjet] = useState('');

  const load = async () => {
    setLoading(true);
    const query = projetIdParam ? { projet_id: projetIdParam } : {};
    const [data, ps] = await Promise.all([
      base44.entities.StockChantier.filter(query, '-created_date'),
      base44.entities.Projet.list('-created_date'),
    ]);
    setItems(data);
    setProjets(ps);
    setLoading(false);
  };

  useEffect(() => { load(); }, [projetIdParam]);

  const handleSave = async (form) => {
    if (modal?.id) {
      // Préserver les mouvements existants
      const existing = items.find(i => i.id === modal.id);
      await base44.entities.StockChantier.update(modal.id, { ...form, mouvements: existing?.mouvements || [] });
      notify('Article mis à jour.', 'success');
    } else {
      await base44.entities.StockChantier.create({ ...form, mouvements: [] });
      notify('Article ajouté au stock.', 'success');
    }
    setModal(null);
    load();
  };

  const handleDelete = async () => {
    await base44.entities.StockChantier.delete(confirm.id);
    notify(`"${confirm.nom}" supprimé du stock.`, 'warning');
    setConfirm(null);
    load();
  };

  const handleMouvement = async ({ type, quantite, reference, note }) => {
    const item = mouvModal.item;
    const delta = type === 'entree' ? quantite : -quantite;
    const newQty = Math.max(0, (item.quantite_stock || 0) + delta);
    const mouvement = {
      date: new Date().toISOString().slice(0, 10),
      type,
      quantite,
      reference: reference || '',
      note: note || '',
    };
    const mouvements = [...(item.mouvements || []), mouvement];
    await base44.entities.StockChantier.update(item.id, { quantite_stock: newQty, mouvements });
    notify(type === 'entree' ? `+${quantite} ${item.unite || 'u'} entré(s).` : `-${quantite} ${item.unite || 'u'} sorti(s).`, 'success');
    setMouvModal(null);
    load();
  };

  const filtered = items.filter(i => {
    if (filterCat && i.categorie !== filterCat) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });
  const alertes = items.filter(i => (i.quantite_min || 0) > 0 && (i.quantite_stock || 0) <= (i.quantite_min || 0));

  const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 });

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="flex items-center gap-3">
          {projetIdParam && (
            <button
              onClick={() => navigate(`/projets/${projetIdParam}/detail`)}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Stock Chantier</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} article{filtered.length !== 1 ? 's' : ''}{alertes.length > 0 ? ` · ${alertes.length} alerte${alertes.length > 1 ? 's' : ''}` : ''}</p>
          </div>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          {!projetIdParam && (
            <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">Tous les projets</option>
              {projets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Toutes catégories</option>
            <option value="materiau">Matériaux</option>
            <option value="equipement">Équipements</option>
            <option value="outil">Outils</option>
            <option value="consommable">Consommables</option>
          </select>
          <button onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Ajouter un article
          </button>
        </div>
      </div>

      {/* Alertes */}
      {alertes.length > 0 && (
        <div className="mb-4 flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Stock bas :</span>{' '}
            {alertes.map(a => a.nom).join(', ')}
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-36 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState message="Aucun article en stock. Ajoutez le premier."
          action={<button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2"><Plus className="w-4 h-4" /> Ajouter un article</button>} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(item => {
            const alerte = (item.quantite_min || 0) > 0 && (item.quantite_stock || 0) <= (item.quantite_min || 0);
            return (
              <div key={item.id} className={`bg-card rounded-xl border overflow-hidden hover:shadow-md transition-shadow ${alerte ? 'border-red-300' : 'border-border'}`}>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-foreground truncate">{item.nom}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${CAT_COLORS[item.categorie] || 'bg-gray-100 text-gray-600'}`}>
                          {item.categorie}
                        </span>
                        {item.fournisseur && <span className="text-xs text-muted-foreground truncate">{item.fournisseur}</span>}
                      </div>
                    </div>
                    {alerte && <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />}
                  </div>

                  {/* Quantité */}
                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <div className={`text-2xl font-bold ${alerte ? 'text-red-600' : 'text-foreground'}`}>
                        {item.quantite_stock || 0}
                        <span className="text-sm font-normal text-muted-foreground ml-1">{item.unite}</span>
                      </div>
                      {item.quantite_min > 0 && (
                        <div className="text-xs text-muted-foreground">Min : {item.quantite_min} {item.unite}</div>
                      )}
                    </div>
                    {item.prix_unitaire > 0 && (
                      <div className="text-sm font-medium text-primary">{fmt((item.quantite_stock || 0) * item.prix_unitaire)}</div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="px-4 py-2.5 bg-muted/30 border-t border-border flex items-center gap-1 justify-between">
                  <div className="flex gap-1">
                    <button onClick={() => setMouvModal({ item, type: 'entree' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-100 text-green-700 text-xs font-medium hover:bg-green-200 transition-colors">
                      <ArrowDown className="w-3 h-3" /> Entrée
                    </button>
                    <button onClick={() => setMouvModal({ item, type: 'sortie' })}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-100 text-orange-700 text-xs font-medium hover:bg-orange-200 transition-colors">
                      <ArrowUp className="w-3 h-3" /> Sortie
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setModal(item)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => setConfirm(item)} className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier article' : 'Ajouter un article'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <StockItemForm
                item={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                onSave={handleSave}
                onCancel={() => setModal(null)}
              />
            </div>
          </div>
        </div>
      )}

      {mouvModal && (
        <MouvementModal
          item={mouvModal.item}
          defaultType={mouvModal.type}
          onSave={handleMouvement}
          onCancel={() => setMouvModal(null)}
        />
      )}

      <ConfirmDialog open={!!confirm} title="Supprimer cet article ?" message={confirm?.nom}
        onConfirm={handleDelete} onCancel={() => setConfirm(null)} t={t} />
    </div>
  );
}