/**
 * financeService.js — Couche Finance v2
 * Appels directs base44.entities.* (entités créées dans l'app Interlag)
 */
import { base44 } from '@/api/base44Client';

const e = base44.entities;

// ── FinanceDossier ────────────────────────────────────────────
export const FinanceDossierService = {
  list:   (sort, limit) => e.FinanceDossier.list(sort || '-created_date', limit || 200).catch(() => []),
  get:    (id)          => e.FinanceDossier.get(id),
  create: (data)        => e.FinanceDossier.create(data),
  update: (id, data)    => e.FinanceDossier.update(id, data),
  delete: (id)          => e.FinanceDossier.delete(id),
};

// ── FinanceActivity ───────────────────────────────────────────
export const FinanceActivityService = {
  listByDossier: (dossierId) => e.FinanceActivity.filter({ dossier_id: dossierId }).catch(() => []),
  get:           (id)        => e.FinanceActivity.get(id),
  create:        (data)      => e.FinanceActivity.create(data),
  update:        (id, data)  => e.FinanceActivity.update(id, data),
  delete:        (id)        => e.FinanceActivity.delete(id),
  listAll:       ()          => e.FinanceActivity.list('-created_date', 2000).catch(() => []),
};

// ── Recalcul heures sous-traitants ───────────────────────────
export async function recalcHeures(activityId) {
  try {
    const entries = await e.PhaseSubcontractorEntry.filter({ finance_activity_id: activityId });
    const total = (entries || []).reduce((s, x) => s + (x.total_hours_cached || 0), 0);
    const act = await e.FinanceActivity.get(activityId);
    if (act) {
      await e.FinanceActivity.update(activityId, {
        heures_utilisees_cache: total,
        heures_restantes_cache: Math.max(0, (act.max_heures || 0) - total),
      });
    }
  } catch (err) {
    console.warn('[recalcHeures]', err);
  }
}

export async function recalcAllForDossier(dossierId) {
  try {
    const acts = await e.FinanceActivity.filter({ dossier_id: dossierId });
    await Promise.all((acts || []).map(a => recalcHeures(a.id)));
  } catch (err) {
    console.warn('[recalcAllForDossier]', err);
  }
}

// ── DailyReport ───────────────────────────────────────────────
export const DailyReportService = {
  listByDossier: async (dossierId) => {
    try {
      const all = await e.DailyReport.list('-date_rapport', 2000);
      return (all || []).filter(r => r.dossier_id === dossierId);
    } catch (err) {
      console.error('[DailyReport.listByDossier]', err);
      return [];
    }
  },
  listAll:       ()          => e.DailyReport.list('-created_date', 2000).catch(() => []),
  get:           (id)        => e.DailyReport.get(id),
  getByDate: async (dossierId, dateStr) => {
    // list() + filter JS — évite le bug de filter() sur mots-clés réservés
    const all = await e.DailyReport.list('-date_rapport', 2000).catch(() => []);
    const list = (all || []).filter(r => r.dossier_id === dossierId && r.date_rapport === dateStr);
    return (list && list.length > 0) ? list[0] : null;
  },
  create: (data)     => e.DailyReport.create(data),
  update: (id, data) => e.DailyReport.update(id, data),
  delete: (id)       => e.DailyReport.delete(id),
};

// ── DailyReportCard ───────────────────────────────────────────
export const DailyReportCardService = {
  listByReport: async (reportId) => {
    try {
      const all = await e.DailyReportCard.list('-created_date', 5000);
      return (all || []).filter(r => r.report_id === reportId);
    } catch (err) {
      console.error('[DailyReportCard.listByReport]', err);
      return [];
    }
  },
  create: (data)     => e.DailyReportCard.create(data),
  update: (id, data) => e.DailyReportCard.update(id, data),
  delete: (id)       => e.DailyReportCard.delete(id),
};
export const DailyReportPresenceService = DailyReportCardService;

// ── DailyReportDelay ──────────────────────────────────────────
export const DailyReportDelayService = {
  listByReport: async (reportId) => {
    try {
      const all = await e.DailyReportDelay.list('created_date', 5000);
      return (all || []).filter(r => r.report_id === reportId);
    } catch (err) {
      console.error('[DailyReportDelay.listByReport]', err);
      return [];
    }
  },
  create: (data)     => e.DailyReportDelay.create(data),
  update: (id, data) => e.DailyReportDelay.update(id, data),
  delete: (id)       => e.DailyReportDelay.delete(id),
};

// ── DailyReportDelivery ───────────────────────────────────────
export const DailyReportDeliveryService = {
  listByReport: async (reportId) => {
    try {
      // Étape 1 : IDs via .list() — champs scalaires uniquement (heure et pieces_jointes absents)
      const all = await e.DailyReportDelivery.list('created_date', 5000);
      const filtered = (all || []).filter(r => r.report_id === reportId);
      // Étape 2 : .get(id) strict via Promise.allSettled — AUCUN fallback sur l'objet tronqué
      const settled = await Promise.allSettled(
        filtered.map(r => e.DailyReportDelivery.get(r.id))
      );
      const full = [];
      for (let i = 0; i < settled.length; i++) {
        const result = settled[i];
        const refId = filtered[i]?.id;
        if (result.status === 'fulfilled' && result.value) {
          const item = result.value;
          console.log('[DRDelivery] get OK', refId,
            '| heure:', item.heure,
            '| pjs:', Array.isArray(item.pieces_jointes) ? item.pieces_jointes.length : 'NOT_ARRAY');
          full.push(item);
        } else {
          // .get() a échoué OU retourné null — on LOG et on EXCLUT (pas de fallback tronqué)
          console.error('[DRDelivery] get FAILED for', refId,
            '— livraison exclue du résultat. Raison:', result.reason);
        }
      }
      return full;
    } catch (err) {
      console.error('[DailyReportDelivery.listByReport]', err);
      return [];
    }
  },
  getById: (id) => e.DailyReportDelivery.get(id),
  create: async (data) => {
    // Garde: s'assurer que pieces_jointes est toujours un tableau (jamais undefined)
    const payload = { ...data, pieces_jointes: Array.isArray(data.pieces_jointes) ? data.pieces_jointes : [] };
    return e.DailyReportDelivery.create(payload);
  },
  update: async (id, data) => {
    const payload = { ...data, pieces_jointes: Array.isArray(data.pieces_jointes) ? data.pieces_jointes : [] };
    return e.DailyReportDelivery.update(id, payload);
  },
  delete: (id)       => e.DailyReportDelivery.delete(id),
};

// ── DailyReportNote ───────────────────────────────────────────
export const DailyReportNoteService = {
  listByReport: async (reportId) => {
    try {
      const all = await e.DailyReportNote.list('created_date', 5000);
      return (all || []).filter(r => r.report_id === reportId);
    } catch (err) {
      console.error('[DailyReportNote.listByReport]', err);
      return [];
    }
  },
  create: (data)     => e.DailyReportNote.create(data),
  update: (id, data) => e.DailyReportNote.update(id, data),
  delete: (id)       => e.DailyReportNote.delete(id),
};

// ── DailyReportAttachment ─────────────────────────────────────
export const DailyReportAttachmentService = {
  listByReport: async (reportId) => {
    try {
      const all = await e.DailyReportAttachment.list('created_date', 5000);
      return (all || []).filter(r => r.report_id === reportId);
    } catch (err) {
      console.error('[DailyReportAttachment.listByReport]', err);
      return [];
    }
  },
  create: (data) => e.DailyReportAttachment.create(data),
  delete: (id)   => e.DailyReportAttachment.delete(id),
};

// ── DailyReportPhase ──────────────────────────────────────────
export const DailyReportPhaseService = {
  listByReport: async (reportId) => {
    try {
      const all = await e.DailyReportPhase.list('created_date', 5000);
      return (all || []).filter(r => r.report_id === reportId);
    } catch (err) {
      console.error('[DailyReportPhase.listByReport]', err);
      return [];
    }
  },
  get:           (id)        => e.DailyReportPhase.get(id),
  create: (data)     => e.DailyReportPhase.create(data),
  update: (id, data) => e.DailyReportPhase.update(id, data),
  delete: (id)       => e.DailyReportPhase.delete(id),
};

// ── PhaseDelivery ─────────────────────────────────────────────
export const PhaseDeliveryService = {
  listByPhase: (phaseId) => e.PhaseDelivery.filter({ phase_id: phaseId }).catch(() => []),
  create: (data)     => e.PhaseDelivery.create(data),
  update: (id, data) => e.PhaseDelivery.update(id, data),
  delete: (id)       => e.PhaseDelivery.delete(id),
};

// ── PhaseWaste ────────────────────────────────────────────────
export const PhaseWasteService = {
  listByPhase: (phaseId) => e.PhaseWaste.filter({ phase_id: phaseId }).catch(() => []),
  create: (data)     => e.PhaseWaste.create(data),
  update: (id, data) => e.PhaseWaste.update(id, data),
  delete: (id)       => e.PhaseWaste.delete(id),
};

// ── PhaseEquipment ────────────────────────────────────────────
export const PhaseEquipmentService = {
  listByPhase: (phaseId) => e.PhaseEquipment.filter({ phase_id: phaseId }).catch(() => []),
  create: (data)     => e.PhaseEquipment.create(data),
  update: (id, data) => e.PhaseEquipment.update(id, data),
  delete: (id)       => e.PhaseEquipment.delete(id),
};

// ── PhaseAttachment ───────────────────────────────────────────
export const PhaseAttachmentService = {
  listByPhase: (phaseId) => e.PhaseAttachment.filter({ phase_id: phaseId }).catch(() => []),
  create: (data) => e.PhaseAttachment.create(data),
  delete: (id)   => e.PhaseAttachment.delete(id),
};

// ── PhaseSubcontractorEntry ───────────────────────────────────
export const SubcontractorEntryService = {
  listByPhase:    (phaseId)      => e.PhaseSubcontractorEntry.filter({ phase_id: phaseId }).catch(() => []),
  listByActivity: (activityId)   => e.PhaseSubcontractorEntry.filter({ finance_activity_id: activityId }).catch(() => []),
  get:            (id)           => e.PhaseSubcontractorEntry.get(id),
  create:         (data)         => e.PhaseSubcontractorEntry.create(data),
  update:         (id, data)     => e.PhaseSubcontractorEntry.update(id, data),
  delete:         (id)           => e.PhaseSubcontractorEntry.delete(id),
};

// ── PhaseSubcontractorWorker ──────────────────────────────────
export const SubcontractorWorkerService = {
  listByEntry: (entryId)   => e.PhaseSubcontractorWorker.filter({ entry_id: entryId }).catch(() => []),
  create:      (data)      => e.PhaseSubcontractorWorker.create(data),
  update:      (id, data)  => e.PhaseSubcontractorWorker.update(id, data),
  delete:      (id)        => e.PhaseSubcontractorWorker.delete(id),
};

// ── FinanceAttachment ─────────────────────────────────────────
export const FinanceAttachmentService = {
  listByEntity: (entityType, entityId) =>
    e.FinanceAttachment.filter({ entity_type: entityType, entity_id: entityId }).catch(() => []),
  create: (data) => e.FinanceAttachment.create(data),
  delete: (id)   => e.FinanceAttachment.delete(id),
};

// ── Référentiels partagés ─────────────────────────────────────
export const FinanceRefService = {
  getActivityCatalog:  () => e.DbLocale.filter({ type: 'ActivityCatalog' }).catch(() => []),
  getPhaseCatalog:     () => e.DbLocale.filter({ type: 'PhaseCatalog' }).catch(() => []),
  getWeatherCatalog:   () => e.DbLocale.filter({ type: 'WeatherCatalog' }).catch(() => []),
  getProfessions:      () => e.DbLocale.filter({ type: 'Profession' }).catch(() => []),
  getAzureGroups:      () => e.AzureGroup.list('display_name', 200).catch(() => []),
  getAzureUsers:       () => e.AzureUser.list('full_name', 500).catch(() => []),
  getEntrepreneurs: (projetId) => projetId
    ? e.EntrepreneurResponsable.filter({ projet_id: projetId, actif: true }).catch(() => [])
    : e.EntrepreneurResponsable.filter({ actif: true }).catch(() => []),
};
