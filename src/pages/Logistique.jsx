import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Truck, Plus, AlertTriangle, CheckCircle2, Clock, Package, ChevronLeft, RefreshCw, Filter, X } from 'lucide-react';
import { notify } from '../lib/useNotifications';

const STATUT_STYLES = {
  commandée: 'bg-blue-100 text-blue-700',
  en_transit: 'bg-amber-100 text-amber-700',
  reçue: 'bg-green-100 text-green-700',
  partielle: 'bg-orange-100 text-orange-700',
  retardée: 'bg-red-100 text-red-700',
  annulée: 'bg-gray-100 text-gray-500',
};

const STATUT_ICONS = {
  commandée: Clock,
  en_transit: Truck,
  reçue: CheckCircle2,
  partielle: Package,
  retardée: AlertTriangle,
  annulée: X,
};

function StatutBadge({ statut }) {
  const Icon = STATUT_ICONS[statut] || Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${STATUT_STYLES[statut] || 'bg-gray-100 text-gray-500'}`}>
      <Icon className="w-3 h-3" />
      {statut.charAt(0).toUpperCase() + statut.slice(1).replace('_', ' ')}
    </span>
  );
}

function ReceptionModal({ livraison, onClose, onConfirm }) {
  const [quantiteReçue, setQuantiteReçue] = useState(livraison?.quantite_reçue || 0);
  const [notesReception, setNotesReception] = useState(livraison?.notes_reception || '');
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const newStatut = quantiteReçue >= livraison.quantite_prevue ? 'reçue' : 'partielle';
      await base44.entities.Livraison.update(livraison.id, {
        quantite_reçue: quantiteReçue,
        notes_reception: notesReception,
        statut: newStatut,
        date_livraison_reelle: new Date().toISOString().split('T')[0],
        responsable_reception: (await base44.auth.me())?.email || 'Inconnu',
      });
      notify(`Livraison confirmée — ${quantiteReçue}/${livraison.quantite_prevue} reçue`, 'success');
      onConfirm();
      onClose();
    } catch (e) {
      notify('Erreur lors de la confirmation', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-card rounded-xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Confirmer la réception</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Bon de commande</label>
            <p className="text-sm font-medium text-foreground">{livraison.numero_bon} — {livraison.titre}</p>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Quantité prévue</label>
            <p className="text-sm text-foreground">{livraison.quantite_prevue} {livraison.unite}</p>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Quantité reçue *</label>
            <input
              type="number"
              value={quantiteReçue}
              onChange={(e) => setQuantiteReçue(Number(e.target.value))}
              min="0"
              max={livraison.quantite_prevue}
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes (optionnel)</label>
            <textarea
              value={notesReception}
              onChange={(e) => setNotesReception(e.target.value)}
              placeholder="Dégâts, manquants, etc."
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 h-20 resize-none"
            />
          </div>
        </div>

        <div className="flex gap-3 pt-2 border-t border-border">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Confirmation…' : 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

function LivraisonForm({ projetId, onClose, onCreated }) {
  const [form, setForm] = useState({
    numero_bon: '',
    titre: '',
    fournisseur: '',
    contact_fournisseur: '',
    date_commande: new Date().toISOString().split('T')[0],
    date_livraison_prevue: '',
    lieu_reception: '',
    quantite_prevue: 1,
    unite: 'm²',
    montant: 0,
  });
  const [loading, setLoading] = useState(false);
  const [projet, setProjet] = useState(null);

  useEffect(() => {
    base44.entities.Projet.filter({ id: projetId }).then((p) => setProjet(p[0] || null));
  }, [projetId]);

  const handleCreate = async () => {
    if (!form.numero_bon || !form.titre || !form.date_livraison_prevue) {
      notify('Veuillez remplir les champs obligatoires', 'error');
      return;
    }
    setLoading(true);
    try {
      await base44.entities.Livraison.create({
        ...form,
        projet_id: projetId,
        projet_nom: projet?.display_name || projet?.nom || 'Projet',
      });
      notify('Bon de commande créé avec succès', 'success');
      onCreated();
      onClose();
    } catch (e) {
      notify('Erreur lors de la création', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-card rounded-xl border border-border shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Nouveau bon de commande</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Numéro du bon *</label>
            <input
              type="text"
              value={form.numero_bon}
              onChange={(e) => setForm({ ...form, numero_bon: e.target.value })}
              placeholder="BC-00001"
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Description *</label>
            <input
              type="text"
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder="ex: Acier de renforcement"
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Fournisseur *</label>
              <input
                type="text"
                value={form.fournisseur}
                onChange={(e) => setForm({ ...form, fournisseur: e.target.value })}
                placeholder="Nom"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Contact</label>
              <input
                type="text"
                value={form.contact_fournisseur}
                onChange={(e) => setForm({ ...form, contact_fournisseur: e.target.value })}
                placeholder="Email/Tél"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Date commande</label>
              <input
                type="date"
                value={form.date_commande}
                onChange={(e) => setForm({ ...form, date_commande: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Livraison prévue *</label>
              <input
                type="date"
                value={form.date_livraison_prevue}
                onChange={(e) => setForm({ ...form, date_livraison_prevue: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Lieu de réception</label>
            <input
              type="text"
              value={form.lieu_reception}
              onChange={(e) => setForm({ ...form, lieu_reception: e.target.value })}
              placeholder="ex: Zone de stockage A"
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Quantité *</label>
              <input
                type="number"
                value={form.quantite_prevue}
                onChange={(e) => setForm({ ...form, quantite_prevue: Number(e.target.value) })}
                min="0"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Unité</label>
              <select
                value={form.unite}
                onChange={(e) => setForm({ ...form, unite: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="m²">m²</option>
                <option value="m³">m³</option>
                <option value="kg">kg</option>
                <option value="t">tonne</option>
                <option value="u">unité</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Montant</label>
              <input
                type="number"
                value={form.montant}
                onChange={(e) => setForm({ ...form, montant: Number(e.target.value) })}
                min="0"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-2 border-t border-border">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleCreate}
            disabled={loading}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Création…' : 'Créer'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Logistique() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [livraisons, setLivraisons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [receptionModal, setReceptionModal] = useState(null);
  const [filterStatut, setFilterStatut] = useState('all');
  const [projet, setProjet] = useState(null);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [p, l] = await Promise.all([
        base44.entities.Projet.filter({ id }),
        base44.entities.Livraison.filter({ projet_id: id }, '-date_livraison_prevue'),
      ]);
      setProjet(p[0] || null);
      setLivraisons(l || []);

      // Déterminer les alertes de retard
      const today = new Date().toISOString().split('T')[0];
      l?.forEach(async (liv) => {
        if (
          !liv.alerte_retard &&
          liv.statut !== 'reçue' &&
          liv.statut !== 'partielle' &&
          liv.date_livraison_prevue < today
        ) {
          await base44.entities.Livraison.update(liv.id, { alerte_retard: true, statut: 'retardée' });
        }
      });
    } catch (e) {
      console.error('[Logistique load]', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (!id) return <div className="p-8 text-center text-muted-foreground">Projet introuvable.</div>;

  const filtered = livraisons.filter((l) => filterStatut === 'all' || l.statut === filterStatut);
  const alertes = livraisons.filter((l) => l.alerte_retard).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-card border-b border-border px-6 py-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link
              to={`/projets/${id}/detail`}
              className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-foreground">Logistique du chantier</h1>
              <p className="text-xs text-muted-foreground">{projet?.display_name || projet?.nom}</p>
            </div>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground disabled:opacity-50"
            title="Rafraîchir"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* KPIs et actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card rounded-xl border border-border p-4 flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-foreground">{livraisons.length}</p>
              <p className="text-xs text-muted-foreground">Bons de commande</p>
            </div>
            <Package className="w-8 h-8 text-primary/30" />
          </div>
          <div className={`rounded-xl border p-4 flex items-center justify-between ${alertes > 0 ? 'bg-red-50 border-red-200' : 'bg-card border-border'}`}>
            <div>
              <p className={`text-2xl font-bold ${alertes > 0 ? 'text-red-600' : 'text-foreground'}`}>{alertes}</p>
              <p className={`text-xs ${alertes > 0 ? 'text-red-600' : 'text-muted-foreground'}`}>En retard</p>
            </div>
            <AlertTriangle className={`w-8 h-8 ${alertes > 0 ? 'text-red-400' : 'text-muted-foreground/30'}`} />
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary text-primary-foreground rounded-xl p-4 font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Nouveau bon
          </button>
        </div>

        {/* Filtres */}
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="all">Tous les statuts</option>
            {Object.keys(STATUT_STYLES).map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        {/* Liste des livraisons */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <Truck className="w-12 h-12 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Aucune livraison à afficher</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((liv) => (
              <div key={liv.id} className="bg-card rounded-xl border border-border p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-4 mb-3 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="font-semibold text-foreground text-sm">{liv.numero_bon}</p>
                      <StatutBadge statut={liv.statut} />
                      {liv.alerte_retard && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Retard</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{liv.titre}</p>
                    <p className="text-xs text-muted-foreground mt-1">{liv.fournisseur}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-foreground">{liv.montant.toFixed(0)} €</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(liv.date_livraison_prevue).toLocaleDateString('fr-CA')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3 py-3 border-y border-border text-xs">
                  <div>
                    <p className="text-muted-foreground">Quantité</p>
                    <p className="font-semibold text-foreground">{liv.quantite_prevue} {liv.unite}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Reçue</p>
                    <p className="font-semibold text-foreground">{liv.quantite_reçue || 0} {liv.unite}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Lieu</p>
                    <p className="font-semibold text-foreground truncate">{liv.lieu_reception || '—'}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Responsable</p>
                    <p className="font-semibold text-foreground truncate text-[10px]">{liv.responsable_reception || '—'}</p>
                  </div>
                </div>

                {liv.notes_reception && (
                  <div className="mb-3 p-2 bg-muted/30 rounded-lg text-xs">
                    <p className="text-muted-foreground font-medium mb-0.5">Notes:</p>
                    <p className="text-foreground">{liv.notes_reception}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  {liv.statut !== 'reçue' && liv.statut !== 'partielle' && liv.statut !== 'annulée' && (
                    <button
                      onClick={() => setReceptionModal(liv)}
                      className="flex-1 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
                    >
                      Confirmer réception
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/projets/${id}/stock`)}
                    className="flex-1 px-3 py-2 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors"
                  >
                    Vers stock
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && <LivraisonForm projetId={id} onClose={() => setShowForm(false)} onCreated={load} />}
      {receptionModal && (
        <ReceptionModal
          livraison={receptionModal}
          onClose={() => setReceptionModal(null)}
          onConfirm={load}
        />
      )}
    </div>
  );
}