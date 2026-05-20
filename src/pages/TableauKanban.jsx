import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { base44 } from '@/api/base44Client';
import { notify } from '@/lib/useNotifications';
import { Plus, X, ArrowLeft } from 'lucide-react';

const COLUMNS = [
  { id: 'planifiee', label: 'À faire', color: 'bg-blue-50 border-blue-200' },
  { id: 'en_cours', label: 'En cours', color: 'bg-amber-50 border-amber-200' },
  { id: 'completee', label: 'Terminé', color: 'bg-green-50 border-green-200' },
];

export default function TableauKanban() {
  const { id: projetId } = useParams();
  const navigate = useNavigate();
  
  const [projet, setProjet] = useState(null);
  const [taches, setTaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTask, setNewTask] = useState({
    titre: '',
    description: '',
    date_debut: '',
    date_fin: '',
    responsable: '',
  });

  useEffect(() => {
    loadData();
  }, [projetId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [projData, tachesData] = await Promise.all([
        projetId ? base44.entities.Projet.filter({ id: projetId }).then(r => r?.[0]) : null,
        projetId ? base44.entities.TachePlanification.filter({ projet_id: projetId }, '-created_date', 500) : [],
      ]);
      setProjet(projData);
      setTaches(Array.isArray(tachesData) ? tachesData : []);
    } catch (e) {
      console.error('[loadData]', e);
      notify('Erreur lors du chargement des données', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const task = taches.find(t => t.id === draggableId);
    if (!task) return;

    const newStatut = destination.droppableId;
    
    try {
      await base44.entities.TachePlanification.update(task.id, { ...task, statut: newStatut });
      
      setTaches(prev =>
        prev.map(t => t.id === task.id ? { ...t, statut: newStatut } : t)
      );
      
      notify('Tâche mise à jour', 'success');
    } catch (e) {
      console.error('[handleDragEnd]', e);
      notify('Erreur lors de la mise à jour', 'error');
    }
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
      await base44.entities.TachePlanification.create({
        projet_id: projetId,
        projet_nom: projet?.display_name || projet?.nom || '',
        titre: newTask.titre,
        description: newTask.description,
        date_debut: newTask.date_debut,
        date_fin: newTask.date_fin,
        responsable: newTask.responsable,
        statut: 'planifiee',
      });
      
      notify('Tâche créée avec succès', 'success');
      setNewTask({ titre: '', description: '', date_debut: '', date_fin: '', responsable: '' });
      setShowAddTask(false);
      loadData();
    } catch (e) {
      console.error('[handleAddTask]', e);
      notify('Erreur lors de la création', 'error');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!confirm('Supprimer cette tâche ?')) return;
    try {
      await base44.entities.TachePlanification.delete(taskId);
      notify('Tâche supprimée', 'success');
      loadData();
    } catch (e) {
      console.error('[handleDeleteTask]', e);
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const getTachesByStatut = (statut) => taches.filter(t => t.statut === statut);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Chargement…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`/projets/${projetId}/detail`)}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-foreground">Tableau de bord Tâches</h1>
              {projet && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {projet.numero ? `${projet.numero} — ${projet.display_name || projet.nom}` : (projet.display_name || projet.nom)}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowAddTask(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Nouvelle tâche
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto p-6">
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex gap-6 min-w-min">
            {COLUMNS.map(column => {
              const columnTaches = getTachesByStatut(column.id);
              return (
                <div key={column.id} className="flex-shrink-0 w-96">
                  <div className={`border-2 ${column.color} rounded-xl h-full flex flex-col`}>
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-inherit flex items-center justify-between flex-shrink-0">
                      <h2 className="font-semibold text-gray-900 text-sm">{column.label}</h2>
                      <span className="text-xs font-medium text-muted-foreground bg-white/50 rounded-full px-2 py-0.5">
                        {columnTaches.length}
                      </span>
                    </div>

                    {/* Droppable Zone */}
                    <Droppable droppableId={column.id}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`flex-1 overflow-y-auto p-4 space-y-3 transition-colors ${
                            snapshot.isDraggingOver ? 'bg-white/40' : ''
                          }`}
                        >
                          {columnTaches.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground/50">
                              <p className="text-xs">Aucune tâche</p>
                            </div>
                          ) : (
                            columnTaches.map((task, index) => (
                              <Draggable key={task.id} draggableId={task.id} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className={`bg-white rounded-lg border border-border p-3 shadow-sm transition-all ${
                                      snapshot.isDragging ? 'shadow-lg scale-105 ring-2 ring-primary' : 'hover:shadow-md'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                      <p className="font-medium text-sm text-gray-900 flex-1 leading-tight">
                                        {task.titre}
                                      </p>
                                      <button
                                        onClick={() => handleDeleteTask(task.id)}
                                        className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    {task.responsable && (
                                      <p className="text-xs text-gray-900 mb-2">
                                        Responsable: {task.responsable}
                                      </p>
                                    )}

                                    <div className="flex items-center gap-1 text-[10px] text-gray-900">
                                      {task.date_debut && (
                                        <span>
                                          {new Date(task.date_debut).toLocaleDateString('fr-CA')}
                                        </span>
                                      )}
                                      {task.date_fin && (
                                        <>
                                          <span>→</span>
                                          <span>
                                            {new Date(task.date_fin).toLocaleDateString('fr-CA')}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </Draggable>
                            ))
                          )}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      </div>

      {/* Modal Ajouter Tâche */}
      {showAddTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Nouvelle tâche</h2>
              <button
                type="button"
                onClick={() => setShowAddTask(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Titre *</label>
              <input
                type="text"
                value={newTask.titre}
                onChange={e => setNewTask({...newTask, titre: e.target.value})}
                placeholder="Ex: Fouilles et fondations"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Description</label>
              <textarea
                value={newTask.description}
                onChange={e => setNewTask({...newTask, description: e.target.value})}
                placeholder="Description optionnelle"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 h-16 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Date début *</label>
                <input
                  type="date"
                  value={newTask.date_debut}
                  onChange={e => setNewTask({...newTask, date_debut: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Date fin *</label>
                <input
                  type="date"
                  value={newTask.date_fin}
                  onChange={e => setNewTask({...newTask, date_fin: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Responsable</label>
              <input
                type="text"
                value={newTask.responsable}
                onChange={e => setNewTask({...newTask, responsable: e.target.value})}
                placeholder="Nom du responsable"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddTask(false)}
                className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleAddTask}
                className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                Créer la tâche
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}