import { jsPDF } from 'jspdf';
// v2026-05-06 — Mathis: Numéro de révision, Ordre changement potentiel, retrait Révision séparé, source unique
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText, drawTable,
  drawPhotoGrid, drawSignatureBlock, drawObligationBanner,
  applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, formatMoney, stripHtml } from './PDFDesignSystem';

const STATUT_LABEL = {
  ebauche:                 'Ébauche',
  en_att_tarifs:           'En attente de tarifs',
  en_att_ne_pas_proceder:  'En attente — Ne pas procéder',
  en_att_revise:           'En attente — Révisé',
  approuve:                'Approuvé',
};

export function getODCPFilename(odcp) {
  // Mathis 07/05: "ODCP-{numero}.pdf" uniquement (pas l'ID)
  const num = odcp.numero || odcp.revision || odcp.id?.slice(0, 8) || 'export';
  return `ODCP-${num}.pdf`;
}

export async function exportODCPPDF(odcp, projetNom = '', numeroProjet = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();
  const { projet, meta } = resolvePdfMeta(odcp, projetNom, numeroProjet);
  // Enrichir projet avec le lieu du formulaire
  if (!projet.lieu && odcp.lieu) projet.lieu = odcp.lieu;
  // Mathis 07/05: titre = HTML TipTap → stripHtml, fallback sur titre_odcp
  const titreClean = stripHtml(odcp.titre || odcp.titre_odcp || '') || 'Ordre de changement potentiel';

  // ── HEADER
  let y = drawHeader(doc, {
    entreprise: ENTREPRISE_DEFAUT,
    projet,
    logoBase64: logo,
    documentTitle: 'Ordre de changement potentiel',
  });

  // ── TITRE avec numéro et révision
  // Mathis: afficher "Numéro de révision.ODCP-xxx" à côté du titre
  // Numéro affiché = révision ODCP (ex: ODCP-001)
  // Mathis 07/05: numéro dans la bulle = odcp.numero (numéro ODCP-000031)
  // Mathis 07/05e: numero et revision sont synchros (sanitizeForm), afficher l'un ou l'autre
  const _numODCP = odcp.numero || odcp.revision || meta.numero || odcp.id?.slice(0,8) || '';
  y = drawH1(doc, titreClean, y, {
    numero: _numODCP,
    revision: null,
    projetNumero: projet.numero,
    projetNom: projet.nom,
  });

  // ── INFORMATIONS GÉNÉRALES
  y = drawH3(doc, 'Informations générales', y);
  y += 3;
  // Mathis 07/05: numéro révision = numéro ODCP, ordre_changement = valeur saisie,
  //   date_creation = valeur saisie, Impact échéancier RETIRÉ
  y = drawInfoGrid(doc, [
    { label: 'Numéro ODCP',                    value: odcp.numero || odcp.revision || odcp.id?.slice(0,8) },
    { label: 'Statut',                         value: STATUT_LABEL[odcp.statut] || odcp.statut },
    { label: 'Projet',                         value: projet.nom },
    { label: 'Ordre de changement au contrat', value: odcp.ordre_changement_contrat_principal },
    { label: 'Lieu',                           value: odcp.lieu },
    { label: 'Créé par',                       value: odcp.cree_par_name || odcp.cree_par },
    { label: 'De (expéditeur)',                value: odcp.de_expediteur },
    { label: 'À (destinataire)',               value: odcp.a_destinataire },
    { label: 'Responsable',                    value: odcp.responsable_nom || odcp.responsable },
    { label: 'Contrat',                        value: odcp.contrat },
    { label: 'Méthode comptable',              value: odcp.methode_comptable },
    { label: 'Date création',                  value: odcp.date_creation ? formatDateFR(odcp.date_creation) : (odcp.created_date ? formatDateFR(odcp.created_date) : '') },
    { label: 'Date soumission',                value: odcp.date_soumission ? formatDateFR(odcp.date_soumission) : '' },
    { label: 'Date envoi',                     value: odcp.date_envoi ? formatDateFR(odcp.date_envoi) : '' },
    { label: 'Date échéance',                  value: odcp.date_echeance ? formatDateFR(odcp.date_echeance) : '' },
    { label: 'Date réception signée',          value: odcp.date_reception_ordre_signe ? formatDateFR(odcp.date_reception_ordre_signe) : '' },
  ].filter(f => f.value != null && String(f.value).trim() !== '' && String(f.value).trim() !== 'undefined'), y);
  y = drawSectionDivider(doc, y);

  // ── STATUT CHANTIER
  y = checkPageBreak(doc, y, 20);
  y = drawH3(doc, 'Statut chantier', y);
  y = drawInfoGrid(doc, [
    { label: 'Exécuté',              value: odcp.execute              === true ? 'OUI' : 'NON' },
    { label: 'Changement chantier',  value: odcp.changement_sur_chantier === true ? 'OUI' : 'NON' },
    { label: 'Payé en totalité',     value: odcp.paye_en_totalite     === true ? 'OUI' : 'NON' },
  ], y);
  y = drawSectionDivider(doc, y);

  // ── DESCRIPTION
  if (odcp.description) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Description', y);
    y = drawRichText(doc, odcp.description, y);
    y = drawSectionDivider(doc, y);
  }

  // ── RÉFÉRENCE
  if (odcp.reference_texte) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Référence', y);
    y = drawRichText(doc, odcp.reference_texte, y);
    y = drawSectionDivider(doc, y);
  }

  // ── COMMENTAIRE
  if (odcp.commentaire) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Commentaire', y);
    y = drawRichText(doc, odcp.commentaire, y);
    y = drawSectionDivider(doc, y);
  }

  // ── BANDEAU OBLIGATION — placé juste avant le sommaire des coûts
  y = checkPageBreak(doc, y, 30);
  y = drawObligationBanner(doc, y);

  // ── SOMMAIRE DES COÛTS
  const lignes = odcp.lignes_sommaire || odcp.items || [];
  if (lignes.length > 0) {
    y = checkPageBreak(doc, y, 40);
    y = drawH3(doc, 'Sommaire des coûts', y);
    y = drawTable(doc, {
      headers: [
        { label: 'N°',          width: 8,  align: 'left'  },
        { label: 'DESCRIPTION', width: 65, align: 'left'  },
        { label: 'QTÉ',         width: 12, align: 'right' },
        { label: 'UNITÉ',       width: 18, align: 'left'  },
        { label: 'COÛT/U',      width: 18, align: 'right' },
        { label: 'MARGE %',     width: 14, align: 'right' },
        { label: 'SOUS-TOTAL',  width: 17, align: 'right' },
      ],
      rows: lignes.map((l, i) => [
        String(i + 1),
        stripHtml(l.description || l.titre || ''),
        l.quantite != null ? String(l.quantite) : '—',
        l.unite || '—',
        formatMoney(l.cout_unitaire || l.cout || 0),
        l.marge != null ? `${l.marge}%` : '—',
        formatMoney(l.sous_total || 0),
      ]),
      totals: [
        { label: 'SOUS-TOTAL SOMMAIRE :', value: formatMoney(odcp.montant_base || 0) },
      ],
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  // ── BT LIÉS
  const btLies = odcp.bt_lies || [];
  if (btLies.length > 0) {
    y = checkPageBreak(doc, y, 40);
    y = drawH3(doc, 'Formulaires BT liés', y);
    y = drawTable(doc, {
      headers: [
        { label: 'NUMÉRO',  width: 30, align: 'left'  },
        { label: 'TITRE',   width: 75, align: 'left'  },
        { label: 'STATUT',  width: 30, align: 'left'  },
        { label: 'MONTANT', width: 20, align: 'right' },
      ],
      rows: btLies.map(b => [
        b.numero || '—',
        stripHtml(b.titre || ''),
        b.statut || '—',
        formatMoney(b.montant || 0),
      ]),
      startY: y,
    });
    y = drawSectionDivider(doc, y);
  }

  // ── MONTANT TOTAL
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 14);
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(254, 215, 170); doc.setLineWidth(0.5);
  doc.roundedRect(15, y, W - 30, 10, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(234, 88, 12);
  doc.text('MONTANT TOTAL :', 20, y + 7);
  doc.text(formatMoney(odcp.montant_total || odcp.montant || 0), W - 17, y + 7, { align: 'right' });
  y += 16;
  y = drawSectionDivider(doc, y);

  // ── PIÈCES JOINTES
  const photos = [...(odcp.photos || []), ...(odcp.pieces_jointes || [])];
  if (photos.length > 0) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, 'Pièces jointes', y);
    y = await drawPhotoGrid(doc, photos, y);
    y = drawSectionDivider(doc, y);
  }

  // ── SIGNATURES (image + nom + rôle + date)
  // Mathis 07/05e: sigs = uniquement celles qui ont une image OU signed_at (pas de page blanche)
  const _rawSigs = (odcp.signatures_securisees || []).length > 0
    ? odcp.signatures_securisees
    : [
        odcp.signature_client     ? { personne: 'Client',     image: odcp.signature_client,     date: odcp.date_signature_client }     : null,
        odcp.signature_contracteur? { personne: 'Contracteur',image: odcp.signature_contracteur,date: odcp.date_signature_contracteur } : null,
        odcp.signature_soumis     ? { personne: 'Soumis par', image: odcp.signature_soumis }    : null,
        odcp.signature_approuve   ? { personne: 'Approuvé',   image: odcp.signature_approuve }  : null,
      ].filter(Boolean);
  // Garder TOUTES les signatures (signées et en attente) — mais au moins 1 entrée pour afficher le bloc
  const sigsAll = _rawSigs.filter(s => s && (s.personne || s.nom || s.image || s.signed_at));
  if (sigsAll.length > 0) {
    y = checkPageBreak(doc, y, 60);
    y = drawH3(doc, 'Signatures électroniques', y);
    y = drawSignatureBlock(doc, sigsAll, y);
  }

  applyHeadersFooters(doc, { footerLabel: 'Obligation' });
  return doc;
}