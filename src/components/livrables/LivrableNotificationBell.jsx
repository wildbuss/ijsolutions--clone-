import { useState, useEffect } from 'react';
import { Bell, X, Calendar, Package, AlertCircle, ChevronRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import { stripHtmlTags } from '../../lib/htmlUtils';

// Cache module-level — shared across all instances to avoid duplicate API calls
let _cache = null;
let _cacheTime = 0;
let _pendingPromise = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchOverdue() {
  const now = Date.now();
  if (_cache && now - _cacheTime < CACHE_TTL) return _cache;
  if (_pendingPromise) return _pendingPromise;

  _pendingPromise = base44.entities.Livrable.list('-created_date', 500).then(allLivrables => {
    const today = new Date().toISOString().split('T')[0];
    const overdue = allLivrables.filter(l => {
      const deadline = l.date_soumettre_avant || l.soumettre_avant;
      return deadline && deadline !== '' && l.etat !== 'ferme' && deadline <= today;
    });
    _cache = overdue;
    _cacheTime = Date.now();
    _pendingPromise = null;
    return overdue;
  }).catch(e => {
    _pendingPromise = null;
    throw e;
  });

  return _pendingPromise;
}

export default function LivrableNotificationBell() {
  const [open, setOpen] = useState(false);
  const [overdueCount, setOverdueCount] = useState(0);
  const [overdueLivrables, setOverdueLivrables] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadOverdueLivrables = async () => {
    setLoading(true);
    try {
      const overdue = await fetchOverdue();
      setOverdueLivrables(overdue);
      setOverdueCount(overdue.length);
    } catch (e) {
      console.error('Erreur chargement livrables en retard:', e);
      setOverdueCount(0);
      setOverdueLivrables([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverdueLivrables();
    // Invalider le cache et rafraîchir toutes les 5 minutes
    const interval = setInterval(() => { _cache = null; loadOverdueLivrables(); }, CACHE_TTL);
    return () => clearInterval(interval);
  }, []);

  const handleLivrableClick = (livrable) => {
    setOpen(false);
    navigate('/livrables', { state: { openLivrableId: livrable.id } });
  };

  const getDaysOverdue = (deadline) => {
    const today = new Date();
    const deadlineDate = new Date(deadline);
    const diffTime = today - deadlineDate;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <>
      {/* Bouton cloche */}
      <button
        onClick={() => setOpen(o => !o)}
        className="relative p-2 rounded-lg hover:bg-sidebar-accent transition-colors text-sidebar-foreground"
        aria-label="Notifications livrables"
        title={overdueCount > 0 ? `${overdueCount} livrable(s) en retard` : 'Aucune alerte'}
      >
        <Bell className="w-5 h-5" />
        {overdueCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg animate-pulse">
            {overdueCount > 9 ? '9+' : overdueCount}
          </span>
        )}
      </button>

      {/* Panneau déroulant */}
      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setOpen(false)} />
          <div className="fixed top-16 right-4 w-96 max-h-[80vh] bg-card rounded-xl shadow-2xl border border-border z-50 flex flex-col overflow-hidden">
            
            {/* Header */}
            <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-500" />
                <h3 className="font-semibold text-foreground text-sm">Livrables en retard</h3>
                {overdueCount > 0 && (
                  <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs font-semibold rounded-full">
                    {overdueCount}
                  </span>
                )}
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Liste */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
                  <div className="animate-spin w-5 h-5 border-2 border-primary border-t-transparent rounded-full mr-2" />
                  Chargement...
                </div>
              ) : overdueCount === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Package className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <p className="text-sm font-medium text-foreground">Aucun livrable en retard</p>
                  <p className="text-xs text-muted-foreground mt-1">Tous les livrables sont à jour ✓</p>
                </div>
              ) : (
                overdueLivrables.map(livrable => {
                  const daysOverdue = getDaysOverdue(livrable.date_soumettre_avant || livrable.soumettre_avant);
                  return (
                    <button
                      key={livrable.id}
                      onClick={() => handleLivrableClick(livrable)}
                      className="w-full text-left p-3 rounded-lg border border-border hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all group"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <p className="text-sm font-semibold text-foreground leading-tight truncate">
                              {stripHtmlTags(livrable.titre?.titre || livrable.titre || 'Sans titre')}
                            </p>
                            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-blue-500 flex-shrink-0 transition-colors" />
                          </div>
                          {livrable.numero && (
                            <p className="text-xs text-muted-foreground mb-2">{livrable.numero}</p>
                          )}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1 px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-[10px] font-semibold rounded-full">
                              <AlertCircle className="w-3 h-3" />
                              {daysOverdue === 1 ? '1 jour de retard' : `${daysOverdue} jours de retard`}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              Échéance : {new Date(livrable.date_soumettre_avant || livrable.soumettre_avant).toLocaleDateString('fr-CA', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            {overdueCount > 0 && (
              <div className="px-4 py-3 border-t border-border flex-shrink-0">
                <button
                  onClick={() => {
                    setOpen(false);
                    navigate('/livrables');
                  }}
                  className="w-full px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors"
                >
                  Voir tous les livrables
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}