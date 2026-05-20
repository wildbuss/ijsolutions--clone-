import { jsPDF } from 'jspdf';
// v2026-05-06b — getLivrableFilename helper, documentTitle avec type, sigs élargi (superviseur+représentant)
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText, drawTable,
  drawPhotoGrid, applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT,
  drawSignatureBlock, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = {
  approuve:              'Approuvé',
  approuve_commentaires: 'Approuvé avec commentaires',
  revise:                'Révisé',
  resoumettre:           'À resoumettre',
  refuse:                'Refusé',
  annule:                'Annulé',
};
const ETAT_LABEL    = { initie: 'Initié', ferme: 'Fermé' };
const REPONSE_LABEL = { recu: 'Reçu', en_attente: 'En attente', resolue: 'Résolue' };


// Helper nommage standard — LIVRABLE-{TYPE}-{NUMERO}.pdf
export function getLivrableFilename(livrable) {
  const type = (livrable?.type_livrable || 'L').toUpperCase();
  const num  = livrable?.revision || livrable?.numero || livrable?.id?.slice(0,8) || 'export';
  return `LIV-${type}-${num}.pdf`;
}

export async function exportLivrablePDF(livrable, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(livrable, projetNom, numeroProjet);
  if (!projet.lieu && (livrable.lieu_nom || livrable.lieu)) projet.lieu = livrable.lieu_nom || livrable.lieu;
  const titreClean = stripHtml(livrable.titre || 'Livrable');

  const typeLivLabel = livrable.type_livrable ? `${livrable.type_livrable} — Fiche de livrable` : 'Fiche de livrable';
  let y = drawHeader(doc, { entreprise: ENTREPRISE_DEFAUT, projet, logoBase64: logo, documentTitle: typeLivLabel });

  y = drawH1(doc, titreClean || 'Livrable', y, {
    numero: meta.numero || livrable.numero || livrable.numero_revision,
    revision: null,
    projetNumero: projet.numero,
    projetNom: projet.nom || projetNom,
  });

  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  y = drawInfoGrid(doc, [
    // Mathis: "Numéro" → "Numéro de révision du livrable", retrait Révision séparé + N° projet
    { label: 'Numéro de révision du livrable', value: meta.numero || livrable.numero || livrable.numero_revision || '—' },
    { label: 'Type',               value: livrable.type_livrable   || '—' },
    { label: 'Statut',             value: STATUT_LABEL[livrable.statut] || livrable.statut || '—' },
    { label: 'État',               value: ETAT_LABEL[livrable.etat] || livrable.etat || '—' },
    { label: 'Réponse en attente', value: REPONSE_LABEL[livrable.reponse_attente] || livrable.reponse_attente || '—' },
    { label: 'Projet',             value: projet.nom    || '—' },
    { label: 'Emplacement / Lieu', value: livrable.lieu_nom || livrable.lieu || '—' },
    { label: 'Créé par',           value: livrable.created_by_name || livrable.created_by || '—' },
    { label: 'Chargé de projet',   value: livrable.gestionnaire_livrable_name || '—' },
    { label: 'Entrepreneur',       value: livrable.entrepreneur_responsable_nom || '—' },
    { label: 'Reçu de',            value: livrable.recu_de_user_name || '—' },
    { label: 'Contrat',            value: livrable.contrat || '—' },
    { label: 'Privé',              value: livrable.prive ? 'Oui' : 'Non' },
    { label: 'Heure envoi',        value: livrable.heure_envoi || '—' },
    { label: 'Heure réponse',      value: livrable.heure_reception_reponse || '—' },
    { label: 'Date soumission',    value: formatDateFR(livrable.date_soumission) || '—' },
    { label: 'Heure de soumission', value: livrable.heure_soumission || '—' },
    { label: 'Soumettre avant',    value: formatDateFR(livrable.date_soumettre_avant || livrable.soumettre_avant) || '—' },
    { label: 'Date réception',     value: formatDateFR(livrable.date_reception) || '—' },
    { label: 'Date échéance',      value: formatDateFR(livrable.date_echeance)  || '—' },
    { label: 'Statut formulaire',  value: livrable.statut_formulaire || '—' },
  ], y);
  y = drawSectionDivider(doc, y);

  // Numéros spécifiques intégrés dans les sections par type — ne pas afficher section séparée


  // ── SECTIONS SPÉCIFIQUES PAR TYPE DE LIVRABLE (AT, AB, AI, AL, AP)
  const typeLiv = (livrable.type_livrable || '').toUpperCase();

  // AT — Avis de tensionnement
  if (typeLiv === 'AT' && (livrable.tension_notice || livrable.resistance_coulis || livrable.tension_recherchee || livrable.verifications_tensionnement)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Avis de tensionnement', y);
    const atFields = [
      livrable.numero_mtq         ? { label: 'MTQ Numéro',               value: livrable.numero_mtq }                        : null,
      livrable.resistance_coulis  ? { label: 'Résistance coulis de calage', value: livrable.resistance_coulis }               : null,
      livrable.tension_recherchee ? { label: 'Tension recherchée',         value: livrable.tension_recherchee }               : null,
    ].filter(Boolean);
    if (atFields.length > 0) y = drawInfoGrid(doc, atFields, y);
    if (livrable.tension_notice)    { y = drawRichText(doc, livrable.tension_notice,    y); }
    const verifs = livrable.verifications_tensionnement || {};
    const verifRows = [
      { label: '1 Vérin',              key: 'verin' },
      { label: '2 Pompe',              key: 'pompe' },
      { label: '3 Manomètre',          key: 'manometre' },
      { label: '4 Clé dynamométrique', key: 'cle_dynamometrique' },
    ].filter(v => verifs[v.key]);
    if (verifRows.length > 0) {
      y = drawInfoGrid(doc, verifRows.map(v => ({ label: v.label + ' — Date prévue', value: verifs[v.key] })), y);
    }
    y = drawSectionDivider(doc, y);
  }

  // AB — Avis de bétonnage
  if (typeLiv === 'AB' && (livrable.concreting_notice || livrable.volume_approximatif || livrable.formule_melange)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Avis de bétonnage', y);
    const abFields = [
      livrable.numero_mtq          ? { label: 'MTQ Numéro',          value: livrable.numero_mtq }          : null,
      livrable.volume_approximatif ? { label: 'Volume approximatif', value: livrable.volume_approximatif } : null,
      livrable.bris_cylindre       ? { label: 'Bris cylindre témoin',value: livrable.bris_cylindre }       : null,
      livrable.formule_melange     ? { label: 'Formule de mélange',  value: livrable.formule_melange }     : null,
      livrable.date_prevue         ? { label: 'Date prévue',         value: formatDateFR(livrable.date_prevue) } : null,
      livrable.heure_prevue        ? { label: 'Heure prévue',        value: livrable.heure_prevue }        : null,
    ].filter(Boolean);
    if (abFields.length > 0) y = drawInfoGrid(doc, abFields, y);
    if (livrable.concreting_notice) { y = drawRichText(doc, livrable.concreting_notice, y); }
    y = drawSectionDivider(doc, y);
  }

  // AI — Avis d'injection
  if (typeLiv === 'AI' && (livrable.injection_notice || livrable.quantite_approximative || livrable.formule_melange)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, "Avis d'injection", y);
    const aiFields = [
      livrable.numero_mtq          ? { label: 'MTQ Numéro',          value: livrable.numero_mtq }          : null,
      livrable.quantite_approximative ? { label: 'Quantité approximative', value: livrable.quantite_approximative } : null,
      livrable.formule_melange     ? { label: 'Formule de mélange',  value: livrable.formule_melange }     : null,
      livrable.date_prevue         ? { label: 'Date prévue',         value: formatDateFR(livrable.date_prevue) } : null,
      livrable.heure_prevue        ? { label: 'Heure prévue',        value: livrable.heure_prevue }        : null,
    ].filter(Boolean);
    if (aiFields.length > 0) y = drawInfoGrid(doc, aiFields, y);
    if (livrable.injection_notice) { y = drawRichText(doc, livrable.injection_notice, y); }
    y = drawSectionDivider(doc, y);
  }

  // AL — Avis au laboratoire
  if (typeLiv === 'AL' && (livrable.laboratory_notice || livrable.quantite_approximative)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Avis au laboratoire', y);
    const alFields = [
      livrable.numero_mtq          ? { label: 'MTQ Numéro',          value: livrable.numero_mtq }          : null,
      livrable.quantite_approximative ? { label: 'Quantité approximative', value: livrable.quantite_approximative } : null,
      livrable.formule_melange     ? { label: 'Formule de mélange',  value: livrable.formule_melange }     : null,
      livrable.date_prevue         ? { label: 'Date prévue',         value: formatDateFR(livrable.date_prevue) } : null,
      livrable.heure_prevue        ? { label: 'Heure prévue',        value: livrable.heure_prevue }        : null,
    ].filter(Boolean);
    if (alFields.length > 0) y = drawInfoGrid(doc, alFields, y);
    if (livrable.laboratory_notice) { y = drawRichText(doc, livrable.laboratory_notice, y); }
    y = drawSectionDivider(doc, y);
  }

  // AP — Avis de pavage
  if (typeLiv === 'AP' && (livrable.paving_notice || livrable.quantite_approximative || livrable.formule_enrobe)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Avis de pavage', y);
    const apFields = [
      livrable.numero_mtq          ? { label: 'MTQ Numéro',          value: livrable.numero_mtq }          : null,
      livrable.quantite_approximative ? { label: 'Quantité approximative', value: livrable.quantite_approximative } : null,
      livrable.formule_enrobe      ? { label: "Formule d'enrobé",    value: livrable.formule_enrobe }      : null,
      livrable.epaisseur           ? { label: 'Épaisseur',           value: livrable.epaisseur }           : null,
      livrable.superficie          ? { label: 'Superficie',          value: livrable.superficie }          : null,
      livrable.date_prevue         ? { label: 'Date prévue',         value: formatDateFR(livrable.date_prevue) } : null,
      livrable.heure_prevue        ? { label: 'Heure prévue',        value: livrable.heure_prevue }        : null,
    ].filter(Boolean);
    if (apFields.length > 0) y = drawInfoGrid(doc, apFields, y);
    if (livrable.paving_notice) { y = drawRichText(doc, livrable.paving_notice, y); }
    y = drawSectionDivider(doc, y);
  }

  // DMT — Demande de modification technique
  if (typeLiv === 'DMT' && (livrable.description_justification || livrable.modification_proposee || livrable.analyse_dmt)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Demande de modification technique', y);
    const dmtFields = [
      livrable.numero_dossier      ? { label: 'Numéro de dossier',  value: livrable.numero_dossier }  : null,
      livrable.numero_dmt          ? { label: 'Numéro de DMT',      value: livrable.numero_dmt }      : null,
      livrable.nom_surveillant     ? { label: 'Nom du surveillant', value: livrable.nom_surveillant } : null,
      livrable.date_dmt            ? { label: 'Date de la DMT',     value: formatDateFR(livrable.date_dmt) } : null,
      livrable.objet_dmt           ? { label: 'Objet de la DMT',    value: livrable.objet_dmt }       : null,
      livrable.incidence_echeancier? { label: "Incidence sur l'échéancier", value: livrable.incidence_echeancier } : null,
      livrable.incidence_couts     ? { label: 'Incidence sur les coûts',    value: livrable.incidence_couts }     : null,
      livrable.date_reponse_requise? { label: 'Date de réponse requise',    value: formatDateFR(livrable.date_reponse_requise) } : null,
      livrable.analyse_dmt         ? { label: 'Analyse de la DMT',  value: livrable.analyse_dmt }     : null,
    ].filter(Boolean);
    if (dmtFields.length > 0) y = drawInfoGrid(doc, dmtFields, y);
    if (livrable.description_justification) { y = drawRichText(doc, livrable.description_justification, y); }
    if (livrable.modification_proposee)     { y = drawRichText(doc, livrable.modification_proposee,     y); }
    if (livrable.recommandations)           { y = drawRichText(doc, livrable.recommandations,           y); }
    y = drawSectionDivider(doc, y);
  }

  // QRT — Question technique
  if (typeLiv === 'QRT' && (livrable.description_question || livrable.recommandations)) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Question technique', y);
    const qrtFields = [
      livrable.numero_qrt          ? { label: 'Numéro de QRT',       value: livrable.numero_qrt }      : null,
      livrable.numero_dossier      ? { label: 'Numéro de dossier',   value: livrable.numero_dossier }  : null,
      livrable.nom_surveillant     ? { label: 'Nom du surveillant',  value: livrable.nom_surveillant } : null,
      livrable.objet_qrt           ? { label: 'Objet de la QRT',     value: livrable.objet_qrt }       : null,
      livrable.date_qrt            ? { label: 'Date de la QRT',      value: formatDateFR(livrable.date_qrt) } : null,
      livrable.incidence_echeancier? { label: "Incidence échéancier",value: livrable.incidence_echeancier } : null,
      livrable.incidence_couts     ? { label: 'Incidence coûts',     value: livrable.incidence_couts }     : null,
      livrable.date_reponse_requise? { label: 'Réponse requise le',  value: formatDateFR(livrable.date_reponse_requise) } : null,
    ].filter(Boolean);
    if (qrtFields.length > 0) y = drawInfoGrid(doc, qrtFields, y);
    if (livrable.description_question) { y = drawRichText(doc, livrable.description_question, y); }
    if (livrable.recommandations)      { y = drawRichText(doc, livrable.recommandations,      y); }
    y = drawSectionDivider(doc, y);
  }

  // Flux de travail — non imprimé dans le PDF (visible uniquement dans l'application)

  const descriptions = livrable.descriptions || [];
  if (descriptions.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Description', y);
    for (const bloc of descriptions) {
      if (bloc.titre) {
        y = checkPageBreak(doc, y, 10);
        const W = doc.internal.pageSize.getWidth();
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 41, 55);
        doc.text(stripHtml(bloc.titre), 15, y); y += 6;
      }
      if (bloc.contenu_html) { y = drawRichText(doc, bloc.contenu_html, y); y += 2; }
    }
    y = drawSectionDivider(doc, y);
  } else if (livrable.description) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Description', y);
    y = drawRichText(doc, livrable.description, y);
    y = drawSectionDivider(doc, y);
  }

  const dessins = livrable.dessins_lies || [];
  if (dessins.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Dessins liés / intégrés', y);
    y = drawTable(doc, {
      headers: [{ label: 'LABEL / RÉFÉRENCE', width: 55, align: 'left' }, { label: 'URL', width: 100, align: 'left' }],
      rows: dessins.map(d => [d.label || '—', d.url || '—']),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  if (livrable.references_texte || livrable.notes) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Références et notes', y);
    y = drawRichText(doc, livrable.references_texte || livrable.notes, y);
    y = drawSectionDivider(doc, y);
  }

  const distrib = livrable.distribution || [];
  if (distrib.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Distribution', y);
    const W = doc.internal.pageSize.getWidth();
    const txt = distrib.map(d => typeof d === 'string' ? d : (d.nom || d.email || '')).filter(Boolean).join(', ');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(75, 85, 99);
    const lines = doc.splitTextToSize(txt, W - 30);
    lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
    y += 4;
    y = drawSectionDivider(doc, y);
  }

  const photos = [...(livrable.photos||[]), ...(livrable.pieces_jointes||[]), ...(livrable.description_attachments||[]), ...(livrable.references_attachments||[])];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Photos et pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  // Signatures: source unique — signatures_securisees en priorité, fallback champs individuels
  const sigs = (livrable.signatures_securisees || []).length > 0
    ? livrable.signatures_securisees
    : [
        livrable.signature_client        ? { personne: 'Client',          image: livrable.signature_client,        date: livrable.date_signature_client }        : null,
        livrable.signature_responsable   ? { personne: 'Responsable',     image: livrable.signature_responsable,   date: livrable.date_signature_responsable }   : null,
        livrable.signature_superviseur   ? { personne: 'Superviseur',      image: livrable.signature_superviseur,   date: livrable.date_signature_superviseur }   : null,
        livrable.signature_representant  ? { personne: 'Représentant',    image: livrable.signature_representant,  date: livrable.date_signature_representant }  : null,
      ].filter(Boolean);
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}