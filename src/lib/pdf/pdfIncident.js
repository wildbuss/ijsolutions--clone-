import { jsPDF } from 'jspdf';
// v2026-05-06 — types normalisés Mathis, INCIDENT-{numero}, articles_ref sous mesures prev, Date actuelle, source unique
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText,
  drawPhotoGrid, applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT,
  drawSignatureBlock, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = { initie: 'Initié', ouvert: 'Ouvert', ferme: 'Fermé' };

// Types normalisés Mathis (source unique avec le formulaire)
const TYPE_LABEL = {
  'Rapport seulement':  'Rapport seulement',
  'Premiers soins':     'Premiers soins',
  'Traitement médical': 'Traitement médical',
  'Soins refusés':      'Soins refusés',
  'Travail restreint':  'Travail restreint',
  'Temps perdu':        'Temps perdu',
  'Mort':               'Mort',
  // Rétrocompatibilité anciens enregistrements
  'Accident':                    'Accident',
  'Quasi-accident':              'Quasi-accident',
  'Incident matériel':           'Incident matériel',
  'Incident environnemental':    'Incident environnemental',
  'Autre':                       'Autre',
};

// Nom de fichier standard
export function getIncidentFilename(incident) {
  const num = incident.revision || incident.numero || 'export';
  return `INC-${num}.pdf`;
}

function drawTagList(doc, tags, y) {
  if (!tags || tags.length === 0) return y;
  const W = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
  const txt = Array.isArray(tags) ? tags.join(' • ') : String(tags);
  const lines = doc.splitTextToSize(txt, W - 30);
  lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
  return y + 2;
}

export async function exportIncidentPDF(incident, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(incident, projetNom, numeroProjet);
  const titreClean = stripHtml(incident.titre || 'Incident');
  // Source unique: lieu du formulaire → cartouche header
  if (!projet.lieu && incident.lieu) projet.lieu = incident.lieu;

  let y = drawHeader(doc, { entreprise: ENTREPRISE_DEFAUT, projet, logoBase64: logo, documentTitle: "Rapport d'incident" });

  // ── TITRE avec numéro (sans Rev. séparé)
  // Numéro: meta.numero = incident.numero || incident.revision (résolu par resolvePdfMeta)
  const numIncident = incident.revision || incident.numero || meta.numero || '';
  y = drawH1(doc, titreClean || 'Incident', y, {
    numero: numIncident,
    revision: '',
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  // ── INFORMATIONS GÉNÉRALES
  // Source unique: toutes les dates viennent du formulaire
  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  const incidentInfoFields = [
    { label: 'Numéro',               value: numIncident },
    { label: 'Statut',               value: STATUT_LABEL[incident.statut] || incident.statut },
    { label: "Type d'incident",      value: TYPE_LABEL[incident.type_incident] || incident.type_incident },
    { label: 'Déclaration',          value: incident.declaration_type === 'prive' ? 'Privé' : 'À déclarer' },
    { label: 'Créé par',             value: incident.cree_par_name || incident.cree_par },
    { label: 'Entreprise concernée', value: incident.entreprise_concernee_nom },
    { label: 'Lieu',                 value: incident.lieu },
    { label: "Date de l'incident",   value: formatDateFR(incident.date_incident) },
    { label: "Heure de l'événement", value: incident.heure_evenement },
    { label: 'Date actuelle',        value: formatDateFR(incident.date_enlevement) },
    { label: 'Rapporté par',         value: incident.rapporte_par },
    { label: 'Enquêteur',            value: incident.enqueteur },
    { label: 'Fermé par',            value: incident.ferme_par },
    { label: 'Fermé le',             value: formatDateFR(incident.ferme_le) },
    { label: 'Statut formulaire',    value: incident.statut_formulaire },
  ].filter(f => f.value && String(f.value).trim() !== '');
  y = drawInfoGrid(doc, incidentInfoFields, y);
  y = drawSectionDivider(doc, y);

  // ── DESCRIPTION
  if (incident.description) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, "Description de l'incident", y);
    y = drawRichText(doc, incident.description, y);
    y = drawSectionDivider(doc, y);
  }

  // ── BLESSURES ET TRAITEMENT MÉDICAL
  const hasMedical = incident.traitement_requis || incident.traite_urgences || incident.hospitalise ||
    (incident.type_blessure || []).length > 0 || (incident.parties_corps_affectees || []).length > 0 ||
    incident.centre_traitement || incident.nom_fournisseur_traitement ||
    incident.jours_absence != null || incident.jours_travail_restreint != null ||
    incident.date_retour_travail || incident.date_deces;

  if (hasMedical) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Blessures et traitement médical', y);
    y = drawInfoGrid(doc, [
      { label: 'Traitement requis',       value: incident.traitement_requis  ? 'OUI' : 'NON' },
      { label: 'Traité aux urgences',     value: incident.traite_urgences    ? 'OUI' : 'NON' },
      { label: 'Hospitalisé',             value: incident.hospitalise        ? 'OUI' : 'NON' },
      { label: 'Centre de traitement',    value: incident.centre_traitement  || '—' },
      { label: 'Fournisseur traitement',  value: incident.nom_fournisseur_traitement || '—' },
      { label: 'Jours absence',           value: incident.jours_absence != null ? String(incident.jours_absence) : '—' },
      { label: 'Jours travail restreint', value: incident.jours_travail_restreint != null ? String(incident.jours_travail_restreint) : '—' },
      { label: 'Date retour travail',     value: formatDateFR(incident.date_retour_travail) || '—' },
      { label: 'Date décès',              value: formatDateFR(incident.date_deces) || '—' },
    ].filter(f => f.value && f.value !== '—' && f.value !== 'NON'), y);
    if ((incident.type_blessure || []).length > 0) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Types de blessure :', 15, y); y += 5;
      y = drawTagList(doc, incident.type_blessure, y);
    }
    if ((incident.parties_corps_affectees || []).length > 0) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Parties du corps affectées :', 15, y); y += 5;
      y = drawTagList(doc, incident.parties_corps_affectees, y);
    }
    y = drawSectionDivider(doc, y);
  }

  // ── DOMMAGES MATÉRIELS
  if (incident.dommages_materiels) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Dommages matériels', y);
    y = drawRichText(doc, incident.dommages_materiels, y);
    y = drawSectionDivider(doc, y);
  }

  // ── ACTIONS IMMÉDIATES
  if (incident.actions_immediates) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Actions immédiates', y);
    y = drawRichText(doc, incident.actions_immediates, y);
    y = drawSectionDivider(doc, y);
  }

  // ── MESURES PRÉVENTIVES (inclut articles de référence — Mathis)
  if (incident.mesures_preventives || incident.articles_reference) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Mesures préventives', y);
    if (incident.mesures_preventives) {
      y = drawRichText(doc, incident.mesures_preventives, y);
    }
    // Articles de référence sous mesures préventives (Mathis)
    if (incident.articles_reference) {
      y = checkPageBreak(doc, y, 10);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(107, 114, 128);
      doc.text('Articles référence (CSTC, LSST, RSST, EC) :', 15, y); y += 5;
      y = drawRichText(doc, incident.articles_reference, y);
    }
    y = drawSectionDivider(doc, y);
  }

  // ── BLESSURES (texte libre)
  if (incident.blessures) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Blessures', y);
    y = drawRichText(doc, incident.blessures, y);
    y = drawSectionDivider(doc, y);
  }

  // ── ANALYSE DES CAUSES (tags sélectionnés + texte libre)
  const hasCauseTags = (incident.danger_selection || []).length > 0 || (incident.condition_selection || []).length > 0 || (incident.comportement_selection || []).length > 0;
  const hasCauses = incident.danger || incident.condition_travail || incident.comportement_fautif || hasCauseTags;
  if (hasCauses) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, "Analyse des causes (enquête)", y);
    if ((incident.danger_selection || []).length > 0) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Dangers sélectionnés :', 15, y); y += 5;
      y = drawTagList(doc, incident.danger_selection, y);
    }
    if (incident.danger) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Dangers (détail) :', 15, y); y += 5;
      y = drawRichText(doc, incident.danger, y);
    }
    if ((incident.condition_selection || []).length > 0) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Conditions sélectionnées :', 15, y); y += 5;
      y = drawTagList(doc, incident.condition_selection, y);
    }
    if (incident.condition_travail) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Conditions de travail (détail) :', 15, y); y += 5;
      y = drawRichText(doc, incident.condition_travail, y);
    }
    if ((incident.comportement_selection || []).length > 0) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Comportements sélectionnés :', 15, y); y += 5;
      y = drawTagList(doc, incident.comportement_selection, y);
    }
    if (incident.comportement_fautif) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(31, 41, 55);
      doc.text('Comportements fautifs (détail) :', 15, y); y += 5;
      y = drawRichText(doc, incident.comportement_fautif, y);
    }
    y = drawSectionDivider(doc, y);
  }

  // ── NOTES
  if (incident.notes) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Notes', y);
    y = drawRichText(doc, incident.notes, y);
    y = drawSectionDivider(doc, y);
  }

  // ── DISTRIBUTION
  const distrib = incident.distribution_users || incident.distribution || [];
  if (distrib.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Distribution', y);
    const txt = distrib.map(d => typeof d === 'string' ? d : (d.nom || d.email || '')).filter(Boolean).join(', ');
    const W = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
    doc.splitTextToSize(txt, W - 30).forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
    y += 4;
    y = drawSectionDivider(doc, y);
  }

  // ── PIÈCES JOINTES (photos + PJ description + PJ articles_reference)
  const photos = [
    ...(incident.photos || []),
    ...(incident.pieces_jointes || []),
    ...(incident.enquete_pieces_jointes || []),
    ...(incident.articles_reference_pj || []),
  ];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Photos et pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SIGNATURES ÉLECTRONIQUES (source unique: signatures_securisees ou signature_image)
  const sigs = (incident.signatures_securisees || []).length > 0
    ? incident.signatures_securisees
    : incident.signature_image
      ? [{ personne: incident.signature_par || 'Signataire', image: incident.signature_image, date: incident.signature_date }]
      : [];
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}