import { jsPDF } from 'jspdf';
// v2026-05-06-final2 — source unique complète, getObservationFilename, grille sans Fermé/Répondu par
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText,
  drawPhotoGrid, applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT,
  drawSignatureBlock, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL   = { initie: 'Initié', ferme: 'Fermé' };
const PRIORITE_LABEL = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' };

function drawTagList(doc, tags, y) {
  if (!tags || tags.length === 0) return y;
  const W = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
  const txt = tags.join(' • ');
  const lines = doc.splitTextToSize(txt, W - 30);
  lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
  return y + 2;
}

// Nom de fichier standard: OBSERVATION-{numero}.pdf
export function getObservationFilename(obs) {
  const num = obs.revision || obs.numero || obs.id?.slice(0, 8) || 'export';
  return `OBS-${num}.pdf`;
}

export async function exportObservationPDF(obs, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(obs, projetNom, numeroProjet);
  const titreClean = stripHtml(obs.titre || 'Observation');

  // Source unique: lieu vient toujours de obs.lieu → projet.lieu
  if (!projet.lieu && obs.lieu) projet.lieu = obs.lieu;

  let y = drawHeader(doc, {
    entreprise: ENTREPRISE_DEFAUT,
    projet,
    logoBase64: logo,
    documentTitle: 'Observation de chantier',
  });

  // Titre + numéro
  y = drawH1(doc, titreClean || 'Observation', y, {
    numero: meta.numero,
    revision: null,  // pas de badge Rév. séparé — le numero suffit
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  // ── INFORMATIONS GÉNÉRALES
  // Source unique: toutes les dates viennent de obs (pas re-générées)
  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  // N'afficher que les champs présents dans le formulaire (avec valeur non vide)
  const infoFields = [
    { label: 'Numéro',                            value: obs.numero || obs.revision },
    { label: 'Statut',                            value: STATUT_LABEL[obs.statut] || obs.statut },
    { label: 'Priorité',                          value: PRIORITE_LABEL[obs.priorite] || obs.priorite },
    { label: "Type d'observation",                value: obs.type_observation },
    { label: 'Date observation',                  value: formatDateFR(obs.date_observation) },
    { label: 'Date de création',                  value: formatDateFR(obs.date_creation) },
    { label: 'Date de notification',              value: formatDateFR(obs.date_notification) },
    { label: "Date d'échéance mesure corrective", value: formatDateFR(obs.date_echeance) },
    { label: 'Lieu',                              value: obs.lieu },
    { label: 'Entreprise',                        value: obs.entreprise },
    { label: 'Créé par',                          value: obs.cree_par },
    { label: 'Personne assignée',                 value: obs.personne_assignee },
    { label: 'Métier',                            value: obs.metier },
    { label: 'Statut formulaire',                 value: obs.statut_formulaire },
  ].filter(f => f.value && String(f.value).trim() !== '' && String(f.value).trim() !== '—');
  y = drawInfoGrid(doc, infoFields, y);
  // Mathis: Rapporté par, Fermé par, Répondu par retirés du PDF
  y = drawSectionDivider(doc, y);

  // ── DESCRIPTION DE L'OBSERVATION (Mathis: titre + description + article ref + photos)
  const hasDesc = obs.titre_description || obs.description || obs.article_reference_desc;
  if (hasDesc) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, "Description de l'observation", y);
    if (obs.titre_description) {
      y = checkPageBreak(doc, y, 10);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 41, 55);
      doc.text(stripHtml(obs.titre_description), 15, y); y += 6;
    }
    if (obs.description) {
      y = drawRichText(doc, obs.description, y);
    }
    if (obs.article_reference_desc) {
      y = checkPageBreak(doc, y, 10);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(107, 114, 128);
      doc.text('Article référence (CSTC, LSST, RSST, EC) :', 15, y); y += 5;
      y = drawRichText(doc, obs.article_reference_desc, y);
    }
    const photosDesc = obs.photos_description || [];
    if (photosDesc.length > 0) {
      y = await drawPhotoGrid(doc, photosDesc, y);
    }
    y = drawSectionDivider(doc, y);
  }

  // ── CLASSIFICATION
  if ((obs.comportements_contributifs || []).length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Comportements contributifs', y);
    y = drawTagList(doc, obs.comportements_contributifs, y);
    y = drawSectionDivider(doc, y);
  }
  if ((obs.conditions_contributives || []).length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Conditions contributives', y);
    y = drawTagList(doc, obs.conditions_contributives, y);
    y = drawSectionDivider(doc, y);
  }
  if ((obs.dangers || []).length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Dangers identifiés', y);
    y = drawTagList(doc, obs.dangers, y);
    y = drawSectionDivider(doc, y);
  }

  // ── MESURE CORRECTIVE (Mathis: renommé + titre + article ref + photos)
  const hasMesure = obs.titre_mesure || obs.actions_correctives || obs.article_reference_mesure;
  if (hasMesure) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Mesure corrective', y);
    if (obs.titre_mesure) {
      y = checkPageBreak(doc, y, 10);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 41, 55);
      doc.text(stripHtml(obs.titre_mesure), 15, y); y += 6;
    }
    if (obs.actions_correctives) {
      y = drawRichText(doc, obs.actions_correctives, y);
    }
    if (obs.article_reference_mesure) {
      y = checkPageBreak(doc, y, 10);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(107, 114, 128);
      doc.text('Article de référence (CSTC, LSST, RSST, EC) :', 15, y); y += 5;
      y = drawRichText(doc, obs.article_reference_mesure, y);
    }
    const photosMesure = obs.photos_mesure || [];
    if (photosMesure.length > 0) {
      y = await drawPhotoGrid(doc, photosMesure, y);
    }
    y = drawSectionDivider(doc, y);
  }

  // ── DISTRIBUTION
  const distrib = obs.distribution || [];
  if (distrib.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Distribution', y);
    const txt = distrib.map(d => typeof d === 'string' ? d : (d.nom || d.email || '')).filter(Boolean).join(', ');
    const W = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
    const lines = doc.splitTextToSize(txt, W - 30);
    lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
    y += 4;
    y = drawSectionDivider(doc, y);
  }

  // ── PLANS LIÉS
  const plansLies = obs.plans_lies || [];
  if (plansLies.filter(p => typeof p === 'string' || p?.nom || p?.titre).length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Plans liés', y);
    const W = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
    plansLies.map(p => typeof p === 'string' ? p : (p.nom || p.titre || p.numero || p.id || '')).filter(Boolean)
      .forEach(p => {
        const lines = doc.splitTextToSize(p, W - 30);
        lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
      });
    y += 4;
    y = drawSectionDivider(doc, y);
  }

  // ── NOTES
  if (obs.notes) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Notes', y);
    y = drawRichText(doc, obs.notes, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SIGNATURES ÉLECTRONIQUES (source unique: signatures_securisees ou signature_image)
  const sigs = (obs.signatures_securisees || []).length > 0
    ? obs.signatures_securisees
    : obs.signature_image
      ? [{ personne: obs.signature_par || 'Signataire', image: obs.signature_image, date: obs.signature_date }]
      : [];
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}