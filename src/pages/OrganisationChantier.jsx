import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, X, Calendar, Users, AlertCircle, ArrowLeft, Download } from 'lucide-react';
import { notify } from '../lib/useNotifications';
import TimelineView from '../components/chantier/TimelineView';
import { exportGanttPDF } from '../lib/pdfGantt';

export default function OrganisationChantier() {
  const navigate = useNavigate();
  const [projets, setProjets] = useState([]);
  const [selectedProjetId, setSelectedProjetId] = useState('');
  const [taches, setTaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTask, setNewTask] = useState({
    titre: '',
    description: '',
    date_debut: '',
    date_fin: '',
    responsable: '',
    statut: 'planifiee'
  });

  useEffect(() => {
    loadProjets();
  }, []);

  const loadProjets = async () => {
    setLoading(true);
    try {
      const list = await base44.entities.Projet.list('-created_date', 500).catch(() => []);
      const actifs = (list || [])
        .filter(p => p.statut !== 'inactif' && p.statut !== 'terminé')
        .sort((a, b) => (a.display_name || a.nom || '').localeCompare(b.display_name || b.nom || '', 'fr'));
      setProjets(actifs);
      if (actifs.length > 0) {
        setSelectedProjetId(actifs[0].id);
        loadTaches(actifs[0].id);
      }
    } catch (e) {
      console.error('[loadProjets]', e);
      notify('Erreur lors du chargement des projets', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadTaches = async (projetId) => {
    try {
      const list = await base44.entities.TachePlanification.filter({ projet_id: projetId }, '-date_debut', 500).catch(() => []);
      setTaches(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('[loadTaches]', e);
      setTaches([]);
    }
  };

  const handleProjetChange = (e) => {
    const id = e.target.value;
    setSelectedProjetId(id);
    loadTaches(id);
  };

  const handleAddTask = async () => {
    if (!newTask.titre || !newTask.date_debut || !newTask.date_fin) {
      notify('Veuillez remplir les champs obligatoires', 'error');
      return;
    }

    if (new Date(newTask.date_fin) < new Date(newTask.date_debut)) {
      notify('La date de fin doit être après la date de début', 'error');
      return;
    }

    try {
      const selectedProjet = projets.find(p => p.id === selectedProjetId);
      await base44.entities.TachePlanification.create({
        projet_id: selectedProjetId,
        projet_nom: selectedProjet?.display_name || selectedProjet?.nom || '',
        titre: newTask.titre,
        description: newTask.description,
        date_debut: newTask.date_debut,
        date_fin: newTask.date_fin,
        responsable: newTask.responsable,
        statut: newTask.statut,
      });
      notify('Tâche créée avec succès', 'success');
      setNewTask({
        titre: '',
        description: '',
        date_debut: '',
        date_fin: '',
        responsable: '',
        statut: 'planifiee'
      });
      setShowAddTask(false);
      loadTaches(selectedProjetId);
    } catch (e) {
      console.error('[handleAddTask]', e);
      notify('Erreur lors de la création de la tâche', 'error');
    }
  };

  const handleDeleteTask = async (id) => {
    if (!confirm('Supprimer cette tâche ?')) return;
    try {
      await base44.entities.TachePlanification.delete(id);
      notify('Tâche supprimée', 'success');
      loadTaches(selectedProjetId);
    } catch (e) {
      console.error('[handleDeleteTask]', e);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const handleUpdateTask = async (updatedTask) => {
    try {
      await base44.entities.TachePlanification.update(updatedTask.id, updatedTask);
      notify('Tâche mise à jour', 'success');
      loadTaches(selectedProjetId);
    } catch (e) {
      console.error('[handleUpdateTask]', e);
      notify('Erreur lors de la mise à jour', 'error');
    }
  };

  const selectedProjet = projets.find(p => p.id === selectedProjetId);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/finance')}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Organisation chantier</h1>
            <p className="text-xs text-muted-foreground">Planification avec diagramme de Gantt interactif</p>
          </div>
        </div>
        <button type="button" onClick={() => setShowAddTask(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm">
          <Plus className="w-4 h-4" />
          Nouvelle tâche
        </button>
      </div>

      {/* Content - Gantt maximized */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Project selector - compact */}
        <div className="px-6 py-3 border-b border-border flex items-center gap-4 flex-shrink-0 bg-background/60 backdrop-blur-sm">
          <label className="text-sm font-semibold text-foreground whitespace-nowrap">Projet:</label>
          {loading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : projets.length === 0 ? (
            <p className="text-sm text-amber-500">Aucun projet</p>
          ) : (
            <select value={selectedProjetId} onChange={handleProjetChange}
              className="px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 flex-1">
              {projets.map(p => (
                <option key={p.id} value={p.id}>
                  {p.numero ? `${p.numero} — ${p.display_name || p.nom}` : (p.display_name || p.nom)}
                </option>
              ))}
            </select>
          )}
          {selectedProjet && taches.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                notify('Génération du PDF en cours...', 'info');
                try {
                  await exportGanttPDF(selectedProjet, taches);
                  notify('PDF exporté avec succès', 'success');
                } catch (e) {
                  console.error('[exportGanttPDF]', e);
                  notify('Erreur lors de l\'export', 'error');
                }
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors text-muted-foreground flex-shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          )}
        </div>

        {/* Gantt Chart - fullscreen */}
        {selectedProjet && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-auto bg-card border-b border-border">
              {taches.length === 0 ? (
                <div className="text-center py-20">
                  <Calendar className="w-12 h-12 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Aucune tâche — créez-en une avec le bouton ci-dessus</p>
                </div>
              ) : (
                <div className="p-6">
                  <TimelineView
                    taches={taches}
                    onUpdateTask={handleUpdateTask}
                    onDeleteTask={handleDeleteTask}
                  />
                </div>
              )}
            </div>


          </div>
        )}

        {/* Tasks list - side scrollable */}
        {taches.length > 0 && (
          <div className="border-t border-border bg-card overflow-y-auto max-h-24">
            <div className="px-4 py-3 border-b border-border bg-muted/30 sticky top-0">
              <h3 className="text-xs font-semibold text-foreground">Tâches ({taches.length})</h3>
            </div>
            <div className="divide-y divide-border">
               {taches.map(t => (
                 <div key={t.id} className="px-4 py-2.5 hover:bg-muted/30 transition-colors">
                   <div className="flex items-center justify-between gap-3">
                     <div className="flex-1 min-w-0">
                       <p className="text-xs font-semibold text-foreground truncate">{t.titre}</p>
                       <div className="flex items-center gap-2 mt-1 flex-wrap">
                         <span className="text-[10px] text-muted-foreground">
                           {new Date(t.date_debut).toLocaleDateString('fr-CA')} → {new Date(t.date_fin).toLocaleDateString('fr-CA')}
                         </span>
                         <div className="flex items-center gap-1">
                           <button
                             type="button"
                             onClick={() => handleUpdateTask({...t, statut: 'planifiee'})}
                             className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-all ${
                               t.statut === 'planifiee' 
                                 ? 'bg-gray-400 text-white' 
                                 : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                             }`}
                           >
                             Planifiée
                           </button>
                           <button
                             type="button"
                             onClick={() => handleUpdateTask({...t, statut: 'en_cours'})}
                             className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-all ${
                               t.statut === 'en_cours' 
                                 ? 'bg-orange-500 text-white' 
                                 : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
                             }`}
                           >
                             En cours
                           </button>
                           <button
                             type="button"
                             onClick={() => handleUpdateTask({...t, statut: 'completee'})}
                             className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-all ${
                               t.statut === 'completee' 
                                 ? 'bg-green-500 text-white' 
                                 : 'bg-green-100 text-green-700 hover:bg-green-200'
                             }`}
                           >
                             Complétée
                           </button>
                         </div>
                       </div>
                     </div>
                     <button type="button" onClick={() => handleDeleteTask(t.id)}
                       className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                       <Trash2 className="w-3.5 h-3.5" />
                     </button>
                   </div>
                 </div>
               ))}
             </div>
          </div>
        )}
      </div>

      {/* Modal Ajouter Tâche */}
      {showAddTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Nouvelle tâche</h2>
              <button type="button" onClick={() => setShowAddTask(false)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Titre *</label>
              <input type="text" value={newTask.titre}
                onChange={e => setNewTask({...newTask, titre: e.target.value})}
                placeholder="Ex: Fouilles et fondations"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Description</label>
              <textarea value={newTask.description}
                onChange={e => setNewTask({...newTask, description: e.target.value})}
                placeholder="Description optionnelle"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 h-20 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Date début *</label>
                <input type="date" value={newTask.date_debut}
                  onChange={e => setNewTask({...newTask, date_debut: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Date fin *</label>
                <input type="date" value={newTask.date_fin}
                  onChange={e => setNewTask({...newTask, date_fin: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Responsable</label>
              <input type="text" value={newTask.responsable}
                onChange={e => setNewTask({...newTask, responsable: e.target.value})}
                placeholder="Nom du responsable"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Statut</label>
              <select value={newTask.statut}
                onChange={e => setNewTask({...newTask, statut: e.target.value})}
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30">
                <option value="planifiee">Planifiée</option>
                <option value="en_cours">En cours</option>
                <option value="completee">Complétée</option>
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setShowAddTask(false)}
                className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={handleAddTask}
                className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
                Créer la tâche
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}