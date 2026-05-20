/**
 * ApprovalActions.jsx — Actions de validation pour rapports journaliers
 */
import { useState } from 'react';
import { CheckCircle, XCircle, Send, MessageSquare } from 'lucide-react';
import { notify } from '../../lib/useNotifications';

const labelCls = 'block text-xs font-medium text-muted-foreground mb-1';
const inputCls = 'w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30';

// Modal de commentaire pour approbation/rejet
function CommentModal({ type, onClose, onConfirm }) {
  const [comment, setComment] = useState('');
  const isReject = type === 'reject';

  const handleConfirm = () => {
    if (isReject && !comment.trim()) {
      notify('Veuillez indiquer un motif de rejet', 'error');
      return;
    }
    onConfirm(comment);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isReject ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
            {isReject ? <XCircle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
          </div>
          <h2 className="text-base font-semibold text-foreground">
            {isReject ? 'Rejeter le rapport' : 'Approuver le rapport'}
          </h2>
        </div>

        <div>
          <label className={labelCls}>
            {isReject ? 'Motif du rejet *' : 'Commentaire (optionnel)'}
          </label>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder={isReject ? 'Expliquez pourquoi ce rapport est rejeté...' : 'Ajoutez un commentaire...'}
            rows={4}
            className={inputCls + ' resize-none'}
          />
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleConfirm}
            className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              isReject
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}>
            {isReject ? 'Rejeter' : 'Approuver'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Boutons d'action pour superviseur
export function SupervisorActions({ approval, onApprove, onReject, loading }) {
  const [modalType, setModalType] = useState(null);

  if (!approval || approval.statut !== 'en_attente') return null;

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setModalType('approve')}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <CheckCircle className="w-3.5 h-3.5" /> Approuver
        </button>
        <button
          type="button"
          onClick={() => setModalType('reject')}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-xs font-medium hover:bg-destructive/90 disabled:opacity-50 transition-colors"
        >
          <XCircle className="w-3.5 h-3.5" /> Rejeter
        </button>
      </div>

      {modalType && (
        <CommentModal
          type={modalType}
          onClose={() => setModalType(null)}
          onConfirm={(comment) => {
            if (modalType === 'approve') {
              onApprove(comment);
            } else {
              onReject(comment);
            }
            setModalType(null);
          }}
        />
      )}
    </>
  );
}

// Badge de statut de validation
export function ApprovalStatusBadge({ approval }) {
  if (!approval) return null;

  const config = {
    en_attente: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'En attente' },
    approuve: { bg: 'bg-green-100', text: 'text-green-700', label: 'Approuvé' },
    rejete: { bg: 'bg-red-100', text: 'text-red-700', label: 'Rejeté' },
  };

  const { bg, text, label } = config[approval.statut] || config.en_attente;

  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${bg} ${text}`}>
      {label}
    </span>
  );
}

// Historique des validations
export function ApprovalHistory({ approval }) {
  if (!approval?.historique || approval.historique.length === 0) return null;

  return (
    <div className="space-y-2 mt-4 pt-4 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Historique</p>
      <div className="space-y-1">
        {approval.historique.map((h, i) => (
          <div key={i} className="flex items-start gap-2 text-xs">
            <div className="w-2 h-2 rounded-full bg-primary mt-1 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-foreground font-medium">
                {h.action === 'soumission' && 'Soumission'}
                {h.action === 'approbation' && 'Approbation'}
                {h.action === 'rejet' && 'Rejet'}
                {h.action === 'retour_brouillon' && 'Retour en brouillon'}
              </p>
              <p className="text-muted-foreground">
                {h.par} • {new Date(h.le).toLocaleString('fr-CA')}
              </p>
              {h.commentaire && (
                <p className="text-muted-foreground italic mt-0.5">{h.commentaire}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}