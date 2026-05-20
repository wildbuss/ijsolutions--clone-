import { jsPDF } from 'jspdf';
// v2026-05-06 — nommage REUNION-{numero}, Statut de la réunion, retrait N° projet, source unique
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText, drawTable,
  drawPhotoGrid, applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT,
  drawSignatureBlock, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = { brouillon:'Brouillon', convoque:'Convoqué', tenu:'Tenu', annule:'Annulé', ouvert:'Ouvert', ferme:'Fermé' };
const PRIORITE_LABEL = { faible:'Faible', moyen:'Moyen', eleve:'Élevé' };

// Nom de fichier standard: REUNION-{numero}.pdf
export function getReunionFilename(reunion) {
  const num = reunion.revision || reunion.numero || reunion.id?.slice(0, 8) || 'export';
  return `REU-${num}.pdf`;
}

export async function exportReunionPDF(reunion, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(reunion, projetNom, numeroProjet);
  // Source unique: lieu du formulaire alimente la cartouche projet
  if (!projet.lieu && reunion.lieu) projet.lieu = reunion.lieu;
  const titreClean = stripHtml(reunion.titre || '');

  let y = drawHeader(doc, { entreprise: ENTREPRISE_DEFAUT, projet, logoBase64: logo, documentTitle: 'Procès-verbal de réunion' });

  // Titre + numéro (sans N° projet séparé — Athis)
  const reunionNumero = meta.numero || reunion.revision || reunion.numero || '';
  y = drawH1(doc, titreClean || 'Réunion', y, {
    numero: reunionNumero,
    revision: null,
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  // ── INFORMATIONS GÉNÉRALES
  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  // Formater type_reunion: enlever underscore + majuscule initiale
  const formatTypeReunion = (v) => {
    if (!v) return '—';
    return v.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
  };
  // Formater statut_formulaire: majuscule initiale
  const formatStatut = (v) => {
    if (!v) return '—';
    return v.charAt(0).toUpperCase() + v.slice(1);
  };
  // Formater priorité
  const formatPriorite = (v) => PRIORITE_LABEL[v] || (v ? v.charAt(0).toUpperCase() + v.slice(1) : '—');

  y = drawInfoGrid(doc, [
    { label: 'Numéro de la Réunion', value: meta.numero || reunion.revision || reunion.numero || '—' },
    { label: 'Type de réunion',      value: formatTypeReunion(reunion.type_reunion) },
    { label: 'Statut formulaire',    value: formatStatut(reunion.statut_formulaire) },
    { label: 'Priorité',             value: formatPriorite(reunion.priorite) },
    { label: 'Projet',               value: projet.nom || '—' },
    { label: 'Date réunion',         value: formatDateFR(reunion.date_reunion) || '—' },
    { label: 'Heure',                value: reunion.heure_debut && reunion.heure_fin ? `${reunion.heure_debut} - ${reunion.heure_fin}` : reunion.heure_debut || '—' },
    { label: 'Lieu',                 value: reunion.lieu || '—' },
  ], y);
  y = drawSectionDivider(doc, y);

  // ── PARTICIPANTS (source unique: reunion.participants)
  const participants = reunion.participants || [];
  if (participants.length > 0) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Participants', y);
    y = drawTable(doc, {
      headers: [
        { label: 'NOM',          width: 38, align: 'left' },
        { label: 'TITRE / RÔLE', width: 28, align: 'left' },
        { label: 'ENTREPRISE',   width: 28, align: 'left' },
        { label: 'TÉLÉPHONE',    width: 22, align: 'left' },
        { label: 'COURRIEL',     width: 32, align: 'left' },
        { label: 'PRÉSENCE',     width: 17, align: 'center' },
      ],
      rows: participants.map(p =>
        typeof p === 'string' ? [p, '', '', '', '', ''] :
        [p.nom || p.name || '', p.role || p.titre || '', p.entreprise || '', p.telephone || '', p.email || '', p.presence === 'non_present' ? 'Absent' : 'Présent']
      ),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  // ── NOTES GÉNÉRALES / PROCÈS-VERBAL
  if (reunion.notes_generales || reunion.notes || reunion.proces_verbal) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Notes générales / Procès-verbal', y);
    y = drawRichText(doc, reunion.notes_generales || reunion.notes || reunion.proces_verbal, y);
    y = drawSectionDivider(doc, y);
  }

  // ── POINTS DE DISCUSSION (source unique: points_discussion avec titre TiptapEditor)
  const points = reunion.points_discussion || reunion.points || [];
  if (points.length > 0) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Points de discussion', y);
    // Tableau récapitulatif avec colonne Priorité
    y = drawTable(doc, {
      headers: [
        { label: 'N°',          width: 8,  align: 'left' },
        { label: 'TITRE',       width: 45, align: 'left' },
        { label: 'PRIORITÉ',    width: 20, align: 'left' },
        { label: 'AFFECTATION', width: 30, align: 'left' },
        { label: 'STATUT',      width: 18, align: 'left' },
        { label: 'ÉCHÉANCE',    width: 22, align: 'left' },
      ],
      rows: points.map((p, i) => [
        String(i + 1),
        stripHtml(p.titre || p.description || ''),
        PRIORITE_LABEL[p.priorite] || (p.priorite ? p.priorite.charAt(0).toUpperCase() + p.priorite.slice(1) : '—'),
        p.affectation || p.responsable || '—',
        p.statut === 'ferme' ? 'Fermé' : (p.statut || 'Ouvert'),
        formatDateFR(p.echeance || p.date_echeance) || '—',
      ]),
      startY: y,
    });
    // Détail de chaque point avec description dans encadrement séparé
    y += 4;
    points.forEach((p, i) => {
      const titrePoint = stripHtml(p.titre || '');
      const hasContent = p.notes || p.description;
      y = checkPageBreak(doc, y, 20);
      // Encadré titre du point
      const W = doc.internal.pageSize.getWidth();
      const M = 15;
      doc.setFillColor(243, 244, 246);
      doc.setDrawColor(209, 213, 219);
      doc.setLineWidth(0.3);
      doc.roundedRect(M, y, W - M * 2, 8, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(55, 65, 81);
      doc.text(`Point ${i + 1}${titrePoint ? ' — ' + titrePoint : ''}`, M + 4, y + 5.5);
      y += 10;
      if (hasContent) {
        y = drawRichText(doc, p.notes || p.description, y, { indent: 4 });
      } else {
        doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(156, 163, 175);
        doc.text('Aucune description.', M + 4, y); y += 6;
      }
      y += 3;
    });
    y = drawSectionDivider(doc, y);
  }

  // ── DÉCISIONS
  const decisions = reunion.decisions || [];
  if (decisions.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Décisions', y);
    const W = doc.internal.pageSize.getWidth();
    decisions.forEach((d, i) => {
      y = checkPageBreak(doc, y, 10);
      const txt = typeof d === 'string' ? d : (d.description || d.texte || '');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(75, 85, 99);
      const lines = doc.splitTextToSize(`${i+1}. ${stripHtml(txt)}`, W - 32);
      lines.forEach(l => { y = checkPageBreak(doc, y, 6); doc.text(l, 15, y); y += 5; });
    });
    y += 3;
    y = drawSectionDivider(doc, y);
  }

  // ── ACTIONS À SUIVRE
  const actions = reunion.actions || [];
  if (actions.length > 0) {
    y = checkPageBreak(doc, y, 30);
    y = drawH3(doc, 'Actions à suivre', y);
    y = drawTable(doc, {
      headers: [
        { label: 'N°',          width: 8,  align: 'left' },
        { label: 'ACTION',      width: 60, align: 'left' },
        { label: 'RESPONSABLE', width: 35, align: 'left' },
        { label: 'ÉCHÉANCE',    width: 25, align: 'left' },
        { label: 'STATUT',      width: 25, align: 'left' },
      ],
      rows: actions.map((a, i) => [
        String(i + 1),
        stripHtml(a.description || a.titre || a.action || ''),
        a.responsable || '—',
        formatDateFR(a.date_echeance) || '—',
        a.statut || '—',
      ]),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  // ── DISTRIBUTION
  const distrib = reunion.distribution || [];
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

  // ── PROCHAINE RÉUNION
  if (reunion.prochaine_reunion && (reunion.prochaine_reunion_date || reunion.prochaine_reunion_lieu)) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Prochaine réunion', y);
    const prochaineInfos = [];
    if (reunion.prochaine_reunion_date) prochaineInfos.push({ label: 'Date', value: formatDateFR(reunion.prochaine_reunion_date) });
    if (reunion.prochaine_reunion_lieu) prochaineInfos.push({ label: 'Lieu', value: reunion.prochaine_reunion_lieu });
    y = drawInfoGrid(doc, prochaineInfos, y);
    y = drawSectionDivider(doc, y);
  }

  // ── PIÈCES JOINTES
  const photos = [...(reunion.photos || []), ...(reunion.pieces_jointes || [])];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SIGNATURES ÉLECTRONIQUES (source unique: signatures_securisees ou signature_image)
  const sigs = (reunion.signatures_securisees || []).length > 0
    ? reunion.signatures_securisees
    : reunion.signature_image
      ? [{ personne: reunion.signature_par || 'Signataire', image: reunion.signature_image, date: reunion.signature_date }]
      : [];
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}