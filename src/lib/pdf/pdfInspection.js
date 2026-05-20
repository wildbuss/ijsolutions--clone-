import { jsPDF } from 'jspdf';
// v2026-05-08 Nath: titre correct, numero=revision, infogrid épuré, RÉSULTAT horizontal
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText, drawTable,
  drawPhotoGrid, applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT,
  drawSignatureBlock, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = {
  initie:      'Initié',
  planifiée:   'Planifiée',
  planifie:    'Planifiée',
  en_cours:    'En cours',
  complétée:   'Complétée',
  complete:    'Complétée',
  ferme:       'Fermé',
  annulée:     'Annulée',
  annule:      'Annulée',
};

// Labels courts pour colonnes tableau — éviter l'espacement lettre-par-lettre
const REPONSE_LABEL = {
  conforme:     'C',
  non_conforme: 'NC',
  so:           'S/O',
};
// Labels complets pour la légende
const REPONSE_FULL = {
  conforme:     'Conforme ✓',
  non_conforme: 'Non conforme ✗',
  so:           'Sans objet',
};

// Helper nommage — INS-{revision}.pdf (revision = numéro de formulaire)
export function getInspectionFilename(inspection) {
  const num = inspection?.revision || inspection?.numero || inspection?.id?.slice(0,8) || 'export';
  return `INS-${num}.pdf`;
}

export async function exportInspectionPDF(inspection, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });

  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(inspection, projetNom, numeroProjet);

  // Titre = titre du formulaire (pas nom du projet)
  // Titre document: éviter d'afficher le nom du projet comme titre
  // Si titre = nom du projet → utiliser type_inspection
  const projetNomRef = projetNom || inspection.projet_nom || '';
  const rawTitre = inspection.titre || '';
  const titreClean = stripHtml(
    (rawTitre && rawTitre !== projetNomRef && !rawTitre.startsWith('00-') && !/^\d{2}-/.test(rawTitre))
      ? rawTitre
      : (inspection.type_inspection ? `Inspection — ${inspection.type_inspection}` : "Rapport d'inspection")
  );
  if (!projet.lieu && inspection.lieu) projet.lieu = inspection.lieu;

  let y = drawHeader(doc, {
    entreprise: ENTREPRISE_DEFAUT,
    projet,
    logoBase64: logo,
    documentTitle: "Rapport d\'inspection",
  });

  // ── TITRE avec badge numéro INS-xxx à droite — même logique que BT/ODCP
  // Priorité : revision (INS-0001) > numero si non-UUID > meta.numero
  const isUUIDstr = (s) => !!(s && s.length > 12 && /^[0-9a-f]{8}-[0-9a-f]{4}/.test(s));
  const _rev = inspection.revision || '';
  const _num = inspection.numero   || '';
  const numForPDF = (!isUUIDstr(_rev) && _rev) || (!isUUIDstr(_num) && _num) || meta.numero || '';
  y = drawH1(doc, titreClean || "Rapport d'inspection", y, {
    numero: numForPDF,
    revision: '',
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  // ── INFORMATIONS GÉNÉRALES — uniquement champs avec valeur (comme formulaire)
  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  const inspecteurVal = (() => {
    if (Array.isArray(inspection.inspecteurs) && inspection.inspecteurs.length > 0)
      return inspection.inspecteurs.map(u => u.full_name || u.email || u.name || String(u)).join(', ');
    return inspection.inspecteur || '';
  })();
  const infoFields = [
    { label: 'Numéro',           value: numForPDF },
    { label: 'Statut',           value: STATUT_LABEL[inspection.statut] || inspection.statut },
    { label: 'Type inspection',  value: inspection.type_inspection },
    { label: 'Date inspection',  value: formatDateFR(inspection.date_inspection) },
    { label: 'Date prévue',      value: formatDateFR(inspection.date_prevue) },
    { label: 'Date échéance',    value: formatDateFR(inspection.date_echeance) },
    { label: 'Lieu',             value: inspection.lieu },
    { label: 'Inspecteur',       value: inspecteurVal },
    { label: 'Entrepreneur',     value: inspection.entrepreneur_nom },
    { label: 'Métier',           value: inspection.metier_nom },
    { label: 'Section du devis', value: inspection.section_devis_nom },
    { label: 'Point de contact', value: inspection.point_contact },
    { label: 'Plan lié',          value: inspection.plan_lie },
    // Description des travaux: affiché en section RichText séparée, pas dans InfoGrid
    { label: 'Créé par',         value: inspection.cree_par_name || inspection.cree_par },
    { label: 'Statut formulaire',value: inspection.statut_formulaire },
    { label: 'Fermé par',        value: inspection.closed_by_name },
    { label: 'Fermé le',         value: inspection.closed_at ? formatDateFR(inspection.closed_at.slice(0,10)) : '' },
  ].filter(f => f.value && String(f.value).trim() !== '');
  y = drawInfoGrid(doc, infoFields, y);
  y = drawSectionDivider(doc, y);

  // ── RÉSUMÉ DES RÉSULTATS — toujours affiché (calculé depuis sections)
  const allArticles = (inspection.sections || []).flatMap(s => s.articles || []);
  const totalArt  = allArticles.length;
  const nbC   = allArticles.filter(a => a.reponse === 'conforme').length;
  const nbNC  = allArticles.filter(a => a.reponse === 'non_conforme').length;
  const nbSO  = allArticles.filter(a => a.reponse === 'so').length;
  const nbNeutre = totalArt - nbC - nbNC - nbSO;

  y = checkPageBreak(doc, y, 20);
  y = drawH3(doc, 'Résumé des résultats', y);
  y = drawInfoGrid(doc, [
    { label: 'Total articles', value: String(totalArt) },
    { label: 'Conforme',       value: String(nbC)      },
    { label: 'Non conforme',   value: String(nbNC)     },
    { label: 'Sans objet',     value: String(nbSO)     },
    { label: 'Non répondu',    value: String(nbNeutre) },
  ], y);
  y = drawSectionDivider(doc, y);

  // ── DESCRIPTION
  if (inspection.description) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Description', y);
    y = drawRichText(doc, inspection.description, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SECTIONS D'INSPECTION
  const sections = inspection.sections || [];
  if (sections.length > 0) {
    for (const section of sections) {
      if (section.inclure_dans_pdf === false) continue;
      const articles = section.articles || [];
      if (articles.length === 0) continue;
      y = checkPageBreak(doc, y, 30);
      y = drawH3(doc, section.nom || '', y);
      y = drawTable(doc, {
        headers: [
          { label: 'N°',           width: 10, align: 'left'   },
          { label: 'ARTICLE',      width: 80, align: 'left'   },
          { label: 'RÉS.',         width: 16, align: 'center' },
          { label: 'COMMENTAIRE',  width: 49, align: 'left'   },
        ],
        rows: articles.map(a => {
          const repLabel = a.reponse ? (REPONSE_FULL[a.reponse] || a.reponse) : '—';
          const commentParts = [
            ...(a.commentaires || []).map(c => stripHtml(c.texte || c.contenu || '')).filter(Boolean),
            a.action_corrective ? 'Action: ' + stripHtml(a.action_corrective) : null,
          ].filter(Boolean);
          return [
            a.numero || '',
            stripHtml(a.titre || ''),
            repLabel,
            commentParts.join(' | ') || '—',
          ];
        }),
        startY: y,
      });
      y = drawSectionDivider(doc, y);
    }
  }

  // ── CONCLUSION
  if (inspection.conclusion_inspection) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, "Conclusion de l'inspection", y);
    y = drawRichText(doc, inspection.conclusion_inspection, y);
    y = drawSectionDivider(doc, y);
  }

  // ── ACTIONS REQUISES
  if (inspection.actions_requises) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Actions requises', y);
    y = drawRichText(doc, inspection.actions_requises, y);
    y = drawSectionDivider(doc, y);
  }

  // ── NOTES
  if (inspection.notes) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Notes', y);
    y = drawRichText(doc, inspection.notes, y);
    y = drawSectionDivider(doc, y);
  }

  // ── PIÈCES JOINTES / PHOTOS
  const photos = [
    ...(inspection.photos || []),
    ...(inspection.pieces_jointes || []),
    ...(inspection.plans_lies || []),
  ];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Photos et pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SIGNATURES ÉLECTRONIQUES
  const sigs = (inspection.signatures_securisees || []).length > 0
    ? inspection.signatures_securisees
    : inspection.signature_image
      ? [{ personne: inspection.signature_par || 'Inspecteur', image: inspection.signature_image, date: inspection.signature_date }]
      : [];
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}