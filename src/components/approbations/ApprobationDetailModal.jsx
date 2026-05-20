import { useState } from 'react';
import { X, CheckCircle2, XCircle, Clock, User, MessageSquare } from 'lucide-react';

const ETAPES = [
  { key: 'soumis',            label: 'Soumis',             statuts: ['soumis', 'approuve_chef', 'approuve_directeur', 'refuse_chef', 'refuse_directeur'] },
  { key: 'approuve_chef',     label: 'Chef de chantier',   statuts: ['approuve_chef', 'approuve_directeur', 'refuse_directeur'] },
  { key: 'approuve_directeur',label: 'Directeur',          statuts: ['approuve_directeur'] },
];

function etapeStatut(item, etapeKey) {
  const s = item.statut;
  if (etapeKey === 'soumis') {
    if (s === 'brouillon') return 'pending';
    return 'done';
  }
  if (etapeKey === 'approuve_chef') {
    if (s === 'refuse_chef') return 'refused';
    if (['approuve_chef', 'approuve_directeur', 'refuse_directeur'].includes(s)) return 'done';
    return 'pending';
  }
  if (etapeKey === 'approuve_directeur') {
    if (s === 'refuse_directeur') return 'refused';
    if (s === 'approuve_directeur') return 'done';
    return 'pending';
  }
}

export default function ApprobationDetailModal({ item, user, onClose, onDecision }) {
  const [commentaire, setCommentaire] = useState('');
  const [loading, setLoading] = useState(false);

  const canActChef = item.statut === 'soumis';
  const canActDirecteur = item.statut === 'approuve_chef';

  const decide = async (niveau, decision) => {
    setLoading(true);
    await onDecision(item, decision, niveau, commentaire);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2 className="font-semibold text-foreground">{item.document_titre || item.document_id}</h2>
            <p className="text-xs text-muted-foreground">{item.document_type} · {item.projet_nom}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Timeline */}
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Progression</h3>
            <div className="space-y-3">
              {ETAPES.map((etape, i) => {
                const st = etapeStatut(item, etape.key);
                return (
                  <div key={etape.key} className="flex items-start gap-3">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
                      ${st === 'done' ? 'bg-green-100 text-green-600' :
                        st === 'refused' ? 'bg-red-100 text-red-600' :
                        'bg-muted text-muted-foreground'}`}>
                      {st === 'done' ? <CheckCircle2 className="w-4 h-4" /> :
                       st === 'refused' ? <XCircle className="w-4 h-4" /> :
                       <Clock className="w-4 h-4" />}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium text-foreground">{etape.label}</div>
                      {etape.key === 'soumis' && item.soumis_par && (
                        <div className="text-xs text-muted-foreground">Par {item.soumis_par} · {item.soumis_date ? new Date(item.soumis_date).toLocaleDateString('fr-CA') : ''}</div>
                      )}
                      {etape.key === 'approuve_chef' && item.chef_chantier && (
                        <div className="text-xs text-muted-foreground">
                          {item.chef_chantier} · {item.chef_decision_date ? new Date(item.chef_decision_date).toLocaleDateString('fr-CA') : ''}
                          {item.chef_commentaire && <span className="block italic mt-0.5">"{item.chef_commentaire}"</span>}
                        </div>
                      )}
                      {etape.key === 'approuve_directeur' && item.directeur && (
                        <div className="text-xs text-muted-foreground">
                          {item.directeur} · {item.directeur_decision_date ? new Date(item.directeur_decision_date).toLocaleDateString('fr-CA') : ''}
                          {item.directeur_commentaire && <span className="block italic mt-0.5">"{item.directeur_commentaire}"</span>}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Info */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {item.montant > 0 && (
              <div className="bg-muted/50 rounded-lg p-3">
                <div className="text-xs text-muted-foreground mb-0.5">Montant</div>
                <div className="font-semibold text-foreground">
                  {item.montant.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })}
                </div>
              </div>
            )}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="text-xs text-muted-foreground mb-0.5">Priorité</div>
              <div className="font-medium text-foreground capitalize">{item.priorite || 'normale'}</div>
            </div>
          </div>

          {item.notes && (
            <div className="bg-muted/30 rounded-lg p-3 text-sm text-foreground">{item.notes}</div>
          )}

          {/* Action area */}
          {(canActChef || canActDirecteur) && (
            <div className="border-t border-border pt-4 space-y-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {canActChef ? 'Décision — Chef de chantier' : 'Décision — Directeur'}
              </h3>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Commentaire (optionnel)</label>
                <textarea
                  value={commentaire}
                  onChange={e => setCommentaire(e.target.value)}
                  rows={2}
                  placeholder="Ajouter un commentaire…"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => decide(canActChef ? 'chef' : 'directeur', 'approuver')}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approuver
                </button>
                <button
                  onClick={() => decide(canActChef ? 'chef' : 'directeur', 'refuser')}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" /> Refuser
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}