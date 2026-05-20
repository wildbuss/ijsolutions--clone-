/**
 * financeApprovalService.js — Service de validation pour rapports et entrées sous-traitants
 */
import { base44 } from '@/api/base44Client';

const e = base44.entities;

// ── DailyReportApproval ───────────────────────────────────────
export const DailyReportApprovalService = {
  getByReport: async (reportId) => {
    const all = await e.DailyReportApproval.list('-created_date', 100).catch(() => []);
    return all.find(a => a.report_id === reportId) || null;
  },
  create: (data) => e.DailyReportApproval.create(data),
  update: (id, data) => e.DailyReportApproval.update(id, data),
  delete: (id) => e.DailyReportApproval.delete(id),
  
  // Soumettre un rapport à validation
  submitForApproval: async (reportId, user) => {
    const report = await e.DailyReport.get(reportId);
    if (!report) throw new Error('Rapport introuvable');
    
    const existing = await DailyReportApprovalService.getByReport(reportId);
    const now = new Date().toISOString();
    
    if (existing) {
      return await e.DailyReportApproval.update(existing.id, {
        statut: 'en_attente',
        soumis_par: user.email,
        soumis_le: now,
        valide_par: null,
        valide_le: null,
        rejet_par: null,
        rejet_le: null,
        motif_rejet: null,
        commentaire_validation: null,
        historique: [
          ...(existing.historique || []),
          { action: 'soumission', par: user.email, le: now, commentaire: 'Rapport soumis pour validation' }
        ]
      });
    } else {
      return await e.DailyReportApproval.create({
        report_id: reportId,
        dossier_id: report.dossier_id,
        projet_id: report.projet_id,
        rapport_numero: report.numero,
        statut: 'en_attente',
        soumis_par: user.email,
        soumis_le: now,
        historique: [{ action: 'soumission', par: user.email, le: now, commentaire: 'Rapport soumis pour validation' }]
      });
    }
  },
  
  // Approuver un rapport
  approve: async (approvalId, user, commentaire = '') => {
    const approval = await e.DailyReportApproval.get(approvalId);
    if (!approval) throw new Error('Validation introuvable');
    
    const now = new Date().toISOString();
    await e.DailyReport.update(approval.report_id, { statut: 'approuve' });
    
    return await e.DailyReportApproval.update(approvalId, {
      statut: 'approuve',
      valide_par: user.email,
      valide_le: now,
      commentaire_validation: commentaire,
      historique: [
        ...(approval.historique || []),
        { action: 'approbation', par: user.email, le: now, commentaire: commentaire || 'Approuvé' }
      ]
    });
  },
  
  // Rejeter un rapport
  reject: async (approvalId, user, motif) => {
    const approval = await e.DailyReportApproval.get(approvalId);
    if (!approval) throw new Error('Validation introuvable');
    
    const now = new Date().toISOString();
    await e.DailyReport.update(approval.report_id, { statut: 'brouillon' });
    
    return await e.DailyReportApproval.update(approvalId, {
      statut: 'rejete',
      rejet_par: user.email,
      rejet_le: now,
      motif_rejet: motif,
      historique: [
        ...(approval.historique || []),
        { action: 'rejet', par: user.email, le: now, commentaire: motif }
      ]
    });
  },
};

// ── SubcontractorEntryApproval ────────────────────────────────
export const SubcontractorEntryApprovalService = {
  getByEntry: async (entryId) => {
    const all = await e.SubcontractorEntryApproval.list('-created_date', 100).catch(() => []);
    return all.find(a => a.entry_id === entryId) || null;
  },
  create: (data) => e.SubcontractorEntryApproval.create(data),
  update: (id, data) => e.SubcontractorEntryApproval.update(id, data),
  delete: (id) => e.SubcontractorEntryApproval.delete(id),
  
  // Soumettre une entrée à validation
  submitForApproval: async (entryId, user) => {
    const entry = await e.PhaseSubcontractorEntry.get(entryId);
    if (!entry) throw new Error('Entrée introuvable');
    
    const existing = await SubcontractorEntryApprovalService.getByEntry(entryId);
    const now = new Date().toISOString();
    
    if (existing) {
      return await e.SubcontractorEntryApproval.update(existing.id, {
        statut: 'en_attente',
        soumis_par: user.email,
        soumis_le: now,
        heures_totales: entry.total_hours_cached || 0,
      });
    } else {
      return await e.SubcontractorEntryApproval.create({
        entry_id: entryId,
        phase_id: entry.phase_id,
        rapport_id: entry.rapport_id,
        dossier_id: entry.dossier_id,
        entreprise: entry.entreprise,
        activite_nom: entry.activite_nom,
        statut: 'en_attente',
        soumis_par: user.email,
        soumis_le: now,
        heures_totales: entry.total_hours_cached || 0,
      });
    }
  },
  
  // Approuver une entrée
  approve: async (approvalId, user, commentaire = '') => {
    const approval = await e.SubcontractorEntryApproval.get(approvalId);
    if (!approval) throw new Error('Validation introuvable');
    
    const now = new Date().toISOString();
    return await e.SubcontractorEntryApproval.update(approvalId, {
      statut: 'approuve',
      valide_par: user.email,
      valide_le: now,
      commentaire_validation: commentaire,
    });
  },
  
  // Rejeter une entrée
  reject: async (approvalId, user, motif) => {
    const approval = await e.SubcontractorEntryApproval.get(approvalId);
    if (!approval) throw new Error('Validation introuvable');
    
    const now = new Date().toISOString();
    return await e.SubcontractorEntryApproval.update(approvalId, {
      statut: 'rejete',
      rejet_par: user.email,
      rejet_le: now,
      motif_rejet: motif,
    });
  },
};

// ── Helpers ───────────────────────────────────────────────────
export const ApprovalHelpers = {
  // Vérifier si l'utilisateur est superviseur
  isSupervisor: async (user) => {
    if (!user) return false;
    return user.role === 'admin' || user.role === 'gestionnaire';
  },
  
  // Lister les validations en attente pour un dossier
  listPendingForDossier: async (dossierId) => {
    const [reportApprovals, entryApprovals] = await Promise.all([
      e.DailyReportApproval.filter({ dossier_id: dossierId, statut: 'en_attente' }).catch(() => []),
      e.SubcontractorEntryApproval.filter({ dossier_id: dossierId, statut: 'en_attente' }).catch(() => []),
    ]);
    return { reportApprovals, entryApprovals };
  },
};