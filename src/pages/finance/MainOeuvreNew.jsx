import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { FinanceActivityService } from '@/lib/financeService';
import { notify } from '@/lib/useNotifications';

export default function MainOeuvreNew() {
  const navigate = useNavigate();
  const [dossiers, setDossiers] = useState([]);
  const [selectedDossier, setSelectedDossier] = useState('');
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    titre: '',
    numero: '',
    max_heures: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadDossiers = async () => {
      try {
        const list = await base44.entities.FinanceDossier.list('-created_date', 100);
        const actifs = (list || []).filter(d => d.statut === 'actif').sort((a, b) => 
          (a.titre || a.projet_nom || '').localeCompare(b.titre || b.projet_nom || '', 'fr')
        );
        setDossiers(actifs);
        if (actifs.length > 0) {
          setSelectedDossier(actifs[0].id);
          loadActivities(actifs[0].id);
        }
      } catch (err) {
        console.error('[MainOeuvreNew]', err);
      } finally {
        setLoading(false);
      }
    };
    loadDossiers();
  }, []);

  const loadActivities = async (dossierId) => {
    try {
      const acts = await FinanceActivityService.listByDossier(dossierId);
      setActivities(Array.isArray(acts) ? acts : []);
    } catch (err) {
      console.error('[loadActivities]', err);
    }
  };

  const handleDossierChange = (e) => {
    setSelectedDossier(e.target.value);
    loadActivities(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.titre || !form.max_heures) {
      notify('Veuillez remplir les champs requis', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const dossier = dossiers.find(d => d.id === selectedDossier);
      await base44.entities.FinanceActivity.create({
        dossier_id: selectedDossier,
        dossier_titre: dossier?.titre || dossier?.projet_nom,
        titre: form.titre,
        numero: form.numero,
        max_heures: parseFloat(form.max_heures),
        heures_utilisees_cache: 0,
      });
      notify('Activité créée avec succès', 'success');
      navigate(`/finance/${selectedDossier}`);
    } catch (err) {
      console.error('[handleSubmit]', err);
      notify('Erreur lors de la création', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (dossiers.length === 0) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <button onClick={() => navigate('/finance')} className="p-2 rounded-lg hover:bg-muted">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold text-foreground">Nouvelle activité (Main d'oeuvre)</h1>
        </div>
        <div className="bg-card rounded-xl border border-border p-8 text-center">
          <p className="text-muted-foreground">Aucun dossier actif trouvé. Créez d'abord un dossier dans le dashboard.</p>
        </div>
      </div>
    );
  }

  const dossier = dossiers.find(d => d.id === selectedDossier);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/finance')} className="p-2 rounded-lg hover:bg-muted">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Nouvelle activité (Main d'oeuvre)</h1>
            <p className="text-xs text-muted-foreground">Créer une activité/budget de main d'oeuvre</p>
          </div>
        </div>
      </div>

      {/* Formulaire */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Sélection dossier */}
        <div className="bg-card rounded-xl border border-border p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Dossier *</label>
            <select
              value={selectedDossier}
              onChange={handleDossierChange}
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              {dossiers.map(d => (
                <option key={d.id} value={d.id}>
                  {d.numero ? `${d.numero} — ${d.titre || d.projet_nom}` : (d.titre || d.projet_nom)}
                </option>
              ))}
            </select>
          </div>
          {dossier && (
            <p className="text-xs text-muted-foreground">
              <strong>{dossier.numero_projet}</strong> · {dossier.titre} · {activities.length} activités
            </p>
          )}
        </div>

        {/* Titre */}
        <div className="bg-card rounded-xl border border-border p-4">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Titre de l'activité *</label>
          <input
            type="text"
            value={form.titre}
            onChange={e => setForm(f => ({ ...f, titre: e.target.value }))}
            placeholder="Ex: Charpente bois, Excavation, ..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
        </div>

        {/* Numéro */}
        <div className="bg-card rounded-xl border border-border p-4">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Numéro (optionnel)</label>
          <input
            type="text"
            value={form.numero}
            onChange={e => setForm(f => ({ ...f, numero: e.target.value }))}
            placeholder="Ex: ACT-001"
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* Heures budgétées */}
        <div className="bg-card rounded-xl border border-border p-4">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Heures budgétées *</label>
          <input
            type="number"
            step="0.5"
            value={form.max_heures}
            onChange={e => setForm(f => ({ ...f, max_heures: e.target.value }))}
            placeholder="Ex: 160"
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
          <p className="text-xs text-muted-foreground mt-2">Nombre total d'heures budgétées pour cette activité</p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/finance')}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {submitting ? 'Création...' : 'Créer l\'activité'}
          </button>
        </div>
      </form>
    </div>
  );
}