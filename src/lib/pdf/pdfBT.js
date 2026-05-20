import { jsPDF } from 'jspdf';
// v2026-05-07 — Mathis: Retrait Numéro+N°projet, Révision=numéro BT, coords noir+taille
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText,
  drawTable, drawPhotoGrid, drawSignatureBlock,
  applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = {
  en_cours:        'En cours',
  en_finalisation: 'En finalisation',
  pret_revision:   'Prêt pour révision',
  ferme:           'Fermé',
};

export function getBTFilename(bt) {
  const num = bt?.revision || bt?.numero || bt?.id?.slice(0,8) || 'export';
  return `BT-${num}.pdf`;
}

export async function exportBTPDF(bt, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(bt, projetNom, numeroProjet);
  if (!projet.lieu && bt.lieu) projet.lieu = bt.lieu;
  // S'assurer que projet.nom est bien renseigné depuis toutes les sources possibles
  if (!projet.nom) projet.nom = bt.projet_nom || projetNom || '';
  if (!projet.numero) projet.numero = bt.numero_projet || numeroProjet || '';
  const titreClean = stripHtml(bt.titre || '');

  let y = drawHeader(doc, {
    entreprise: ENTREPRISE_DEFAUT,
    projet,
    logoBase64: logo,
    documentTitle: 'Billet de temps et de matériaux',
  });

  // Mathis: bulle numéro = numéro BT réel
  const _numeroBT = bt.numero || meta.numero || '';
  y = drawH1(doc, titreClean || 'Billet de temps et de matériaux', y, {
    numero: _numeroBT,
    revision: null,
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  const numeroBT = bt.numero || bt.revision || meta.numero || '—';
  y = drawInfoGrid(doc, [
    { label: 'Numéro BT',     value: numeroBT },
    { label: 'Statut',        value: STATUT_LABEL[bt.statut] || bt.statut || '—' },
    { label: 'Projet',        value: projet.nom    || projetNom || '—' },
    { label: 'Lieu',          value: bt.lieu       || '—' },
    { label: 'Commandé par',  value: bt.commande_par || '—' },
    { label: 'Contrat',       value: bt.contrat    || '—' },
    { label: 'Date travaux',  value: formatDateFR(bt.date_travaux) || '—' },
    { label: 'Effectué le',   value: formatDateFR(bt.effectue_le)  || '—' },
    { label: 'Statut formulaire', value: bt.statut_formulaire || '—' },
  ], y);
  y = drawSectionDivider(doc, y);

  if (bt.meteo && (bt.meteo.temperature || bt.meteo.conditions || bt.meteo.vent)) {
    y = checkPageBreak(doc, y, 50); // forcer les 3 champs météo sur la même page
    y = drawH3(doc, 'Conditions météo', y);
    y = drawInfoGrid(doc, [
      { label: 'Température', value: bt.meteo.temperature ? `${bt.meteo.temperature} °C` : '—' },
      { label: 'Conditions',  value: bt.meteo.conditions  || '—' },
      { label: 'Vent',        value: bt.meteo.vent        || '—' },
    ], y);
    y = drawSectionDivider(doc, y);
  }

  if (bt.reference_description || bt.reference_odcp_id) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Numéro de référence', y);
    if (bt.reference_description) {
      y = drawRichText(doc, bt.reference_description || '', y);
    } else {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(75, 85, 99);
      doc.text(`ODCP lié : ${bt.reference_odcp_id}`, 15, y); y += 6;
    }
    y = drawSectionDivider(doc, y);
  }

  if (bt.description) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Description des travaux', y);
    y = drawRichText(doc, bt.description, y);
    y = drawSectionDivider(doc, y);
  }

  const mo = bt.lignes_main_oeuvre || [];
  if (mo.length > 0) {
    y = checkPageBreak(doc, y, 40);
    y = drawH3(doc, "Main-d'œuvre", y);
    y = drawTable(doc, {
      headers: [
        { label: 'EMPLOYÉ',    width: 45, align: 'left'  },
        { label: 'MÉTIER',     width: 40, align: 'left'  },
        { label: 'TYPE TEMPS', width: 35, align: 'left'  },
        { label: 'PRIME',      width: 30, align: 'left'  },
        { label: 'HEURES',     width: 20, align: 'right' },
      ],
      rows: mo.map(r => [
        r.employe || '—',
        r.metier_titre || r.metier_nom || '—',
        r.type_temps_nom || '—',
        r.prime_nom || '—',
        r.heures != null ? String(r.heures) : '—',
      ]),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  const mach = bt.lignes_machinerie || [];
  if (mach.length > 0) {
    y = checkPageBreak(doc, y, 40);
    y = drawH3(doc, 'Équipements / Machinerie', y);
    y = drawTable(doc, {
      headers: [
        { label: 'ÉQUIPEMENT', width: 90, align: 'left'  },
        { label: 'UNITÉ',      width: 40, align: 'left'  },
        { label: 'QUANTITÉ',   width: 25, align: 'right' },
      ],
      rows: mach.map(r => [
        r.equipement_nom || '—',
        r.unite || '—',
        r.quantite != null ? String(r.quantite) : '—',
      ]),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  const mat = bt.lignes_materiaux || [];
  if (mat.length > 0) {
    y = checkPageBreak(doc, y, 40);
    y = drawH3(doc, 'Matériaux', y);
    y = drawTable(doc, {
      headers: [
        { label: 'MATÉRIAU',  width: 90, align: 'left'  },
        { label: 'UNITÉ',     width: 40, align: 'left'  },
        { label: 'QUANTITÉ',  width: 25, align: 'right' },
      ],
      rows: mat.map(r => [
        r.materiau_nom || '—',
        r.unite || '—',
        r.quantite != null ? String(r.quantite) : '—',
      ]),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  if (bt.commentaires) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Commentaires', y);
    y = drawRichText(doc, bt.commentaires, y);
    y = drawSectionDivider(doc, y);
  }

  const photos = [...(bt.photos || []), ...(bt.pieces_jointes || [])];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  const sigs = (bt.signatures_securisees || []).length > 0
    ? bt.signatures_securisees
    : bt.signature ? [{ personne: 'Signataire', image: bt.signature, date: bt.updated_date }] : [];
  if (sigs.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigs, y);
  }

  applyHeadersFooters(doc);
  return doc;
}