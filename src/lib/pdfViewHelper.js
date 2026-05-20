/**
 * pdfViewHelper.js — Source de vérité unique pour l'ouverture des PDFs
 *
 * USAGE dans les modules:
 *   onView={async (i) => openDocumentPdf('ODCP', i.id, i.pdf_url, setPdfViewer, i)}
 *
 * FLUX:
 *   1. pdf_url connu → ouvre immédiatement
 *   2. Absent → Entity.get(id) pour fullRecord
 *   3. pdf_url en DB → ouvre
 *   4. Toujours absent → génère + sauvegarde + ouvre
 */
import { base44 } from '@/api/base44Client';
import { savePDFToDatabase } from './pdfUtils.jsx';
import { notify } from './useNotifications';

const ENTITY_MAP = {
  ODCP:        () => base44.entities.ODCP,
  BonTravail:  () => base44.entities.BonTravail,
  Reunion:     () => base44.entities.Reunion,
  Livrable:    () => base44.entities.Livrable,
  Inspection:  () => base44.entities.Inspection,
  Observation: () => base44.entities.Observation,
  Incident:    () => base44.entities.Incident,
  DailyReport: () => base44.entities.DailyReport,
};

const PDF_GENERATORS = {
  ODCP: async (doc) => {
    const { exportODCPPDF, getODCPFilename } = await import('./pdf/pdfODCP');
    return { pdf: await exportODCPPDF(doc, doc.projet_nom || '', doc.numero_projet || ''), filename: getODCPFilename(doc), folder: 'pdfs' };
  },
  BonTravail: async (doc) => {
    const { exportBTPDF } = await import('./pdf/pdfBT');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'bt';
    return { pdf: await exportBTPDF(doc, doc.projet_nom || ''), filename: 'BT-' + slug + '.pdf', folder: 'bt' };
  },
  Incident: async (doc) => {
    const { exportIncidentPDF } = await import('./pdf/pdfIncident');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'inc';
    return { pdf: await exportIncidentPDF(doc, doc.projet_nom || ''), filename: 'INCIDENT-' + slug + '.pdf', folder: 'incident' };
  },
  Observation: async (doc) => {
    const { exportObservationPDF } = await import('./pdf/pdfObservation');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'obs';
    return { pdf: await exportObservationPDF(doc, doc.projet_nom || ''), filename: 'OBS-' + slug + '.pdf', folder: 'observation' };
  },
  Inspection: async (doc) => {
    const { exportInspectionPDF } = await import('./pdf/pdfInspection');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'ins';
    return { pdf: await exportInspectionPDF(doc, doc.projet_nom || ''), filename: 'INS-' + slug + '.pdf', folder: 'inspection' };
  },
  Reunion: async (doc) => {
    const { exportReunionPDF } = await import('./pdf/pdfReunion');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'reu';
    return { pdf: await exportReunionPDF(doc), filename: 'REU-' + slug + '.pdf', folder: 'reunion' };
  },
  Livrable: async (doc) => {
    const { exportLivrablePDF } = await import('./pdf/pdfLivrable');
    const slug = doc.revision || doc.numero || doc.id?.slice(0,8) || 'liv';
    return { pdf: await exportLivrablePDF(doc, doc.projet_nom || ''), filename: 'LIV-' + slug + '.pdf', folder: 'livrable' };
  },
  DailyReport: async (doc, extras = {}) => {
    const { exportDailyReportPDF, getDailyReportFilename } = await import('./pdf/pdfDailyReport');
    return { pdf: await exportDailyReportPDF(doc, extras), filename: getDailyReportFilename(doc), folder: 'rapports' };
  },
};

function getPdfUrl(record) {
  if (!record) return null;
  return record.pdf_url || record.pdfUrl || record.pdf || record.document_url || null;
}

/**
 * Fonction principale — ouvre le viewer PDF pour un document.
 * @param {string}   entityName  — 'ODCP', 'Incident', etc.
 * @param {string}   itemId      — ID de l'enregistrement
 * @param {string}   pdfUrl      — URL PDF déjà connue (peut être null/vide/blob:)
 * @param {Function} setPdfViewer — setState({ url, item }) pour déclencher InAppPdfViewer
 * @param {object}   item        — objet complet (pour le viewer)
 */
export async function openDocumentPdf(entityName, itemId, pdfUrl, setPdfViewer, item = {}) {
  // Étape 1 — URL connue et non-blob → ouvre immédiatement
  const knownUrl = getPdfUrl({ pdf_url: pdfUrl, ...item });
  if (knownUrl && !knownUrl.startsWith('blob:')) {
    setPdfViewer({ url: knownUrl, item });
    return;
  }

  // Étape 2 — Charger le fullRecord (contient pdf_url même si tronqué en liste)
  const Entity = ENTITY_MAP[entityName]?.();
  if (!Entity || !itemId) {
    notify('Type de document non supporté : ' + entityName, 'error');
    return;
  }

  notify('Chargement du document…', 'info');
  let fullRecord;
  try {
    fullRecord = await Entity.get(itemId);
  } catch (err) {
    notify('Erreur lors du chargement du document', 'error');
    return;
  }
  if (!fullRecord) {
    notify('Document introuvable', 'error');
    return;
  }

  // Étape 3 — pdf_url en base → ouvre
  const dbUrl = getPdfUrl(fullRecord);
  if (dbUrl && !dbUrl.startsWith('blob:')) {
    setPdfViewer({ url: dbUrl, item: fullRecord });
    return;
  }

  // Étape 4 — Générer le PDF
  const generator = PDF_GENERATORS[entityName];
  if (!generator) {
    notify('Aucun générateur PDF pour ce type de document', 'info');
    return;
  }

  notify('Génération du PDF en cours…', 'info');
  try {
    const { pdf, filename, folder } = await generator(fullRecord);
    if (!pdf) { notify('Erreur lors de la génération du PDF', 'error'); return; }
    const savedUrl = await savePDFToDatabase(pdf, filename, Entity, itemId, folder, { noDownload: true });
    if (!savedUrl) { notify('PDF généré mais non sauvegardé', 'error'); return; }
    setPdfViewer({ url: savedUrl, item: { ...fullRecord, pdf_url: savedUrl } });
  } catch (err) {
    console.error('[openDocumentPdf]', err);
    notify('Erreur lors de la génération du PDF', 'error');
  }
}

// Compat — alias exporté pour les modules qui utilisent encore l'ancien nom
export { openDocumentPdf as getOrGeneratePdfUrl };