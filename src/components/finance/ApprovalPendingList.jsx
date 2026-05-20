/**
 * ApprovalPendingList.jsx — Liste des validations en attente pour un dossier
 */
import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Clock, CheckCircle, XCircle, FileText, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApprovalHelpers } from '../../lib/financeApprovalService';

export default function ApprovalPendingList({ dossierId }) {
  const [pending, setPending] = useState({ reportApprovals: [], entryApprovals: [] });
  const [loading, setLoading] = useState(true);
  const [isSupervisor, setIsSupervisor] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const user = await base44.auth.me();
        const supervisor = await ApprovalHelpers.isSupervisor(user);
        setIsSupervisor(supervisor);
        
        if (!supervisor || !dossierId) {
          setPending({ reportApprovals: [], entryApprovals: [] });
          return;
        }

        const { reportApprovals, entryApprovals } = await ApprovalHelpers.listPendingForDossier(dossierId);
        setPending({ reportApprovals, entryApprovals });
      } catch (e) {
        console.error('[ApprovalPendingList]', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [dossierId]);

  if (!isSupervisor || (!pending.reportApprovals.length && !pending.entryApprovals.length)) {
    return null;
  }

  return (
    <div className="bg-card rounded-xl border border-yellow-200 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Clock className="w-4 h-4 text-yellow-600" />
        <h3 className="text-sm font-semibold text-foreground">Validations en attente ({pending.reportApprovals.length + pending.entryApprovals.length})</h3>
      </div>

      {/* Rapports */}
      {pending.reportApprovals.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Rapports journaliers</p>
          {pending.reportApprovals.map(appr => (
            <Link
              key={appr.id}
              to={`/finance/${dossierId}/rapport/${appr.report_id}`}
              className="flex items-start gap-3 p-3 rounded-lg border border-yellow-100 bg-yellow-50 hover:bg-yellow-100 transition-colors"
            >
              <FileText className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{appr.rapport_numero || 'Rapport'}</p>
                <p className="text-xs text-muted-foreground">
                  Soumis par {appr.soumis_par} • {new Date(appr.soumis_le).toLocaleDateString('fr-CA')}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Entrées sous-traitants */}
      {pending.entryApprovals.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Entrées sous-traitants</p>
          {pending.entryApprovals.map(appr => (
            <div key={appr.id} className="flex items-start gap-3 p-3 rounded-lg border border-yellow-100 bg-yellow-50">
              <Users className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{appr.entreprise || 'Sous-traitant'}</p>
                <p className="text-xs text-muted-foreground">
                  {appr.activite_nom} • {appr.heures_totales?.toFixed(1)}h
                </p>
                <p className="text-xs text-muted-foreground">
                  Soumis par {appr.soumis_par} • {new Date(appr.soumis_le).toLocaleDateString('fr-CA')}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}