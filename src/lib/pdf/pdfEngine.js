/**
 * Moteur PDF unifié — Interlag Construction
 * generateProfessionalPDF : génère un PDF structuré à partir d'un objet de données
 * exportLivrableAsPdf    : export complet d'un Livrable (snake_case Base44)
 */
import { jsPDF } from 'jspdf';

// ── Constantes visuelles ──────────────────────────────────────────────────────
const ORANGE       = [232, 118, 10];
const ORANGE_LIGHT = [255, 237, 213];
const ORANGE_MID   = [253, 186, 116];
const BLACK        = [20, 20, 20];
const DGRAY        = [80, 80, 95];
const GRAY         = [130, 130, 145];
const LGRAY        = [210, 213, 220];
const VLIGHT       = [247, 248, 250];
const SECTION_BG   = [249, 250, 252];
const BORDER       = [220, 223, 230];
const WHITE        = [255, 255, 255];
const RED          = [185, 50, 50];
const GREEN        = [22, 130, 80];
const BLUE         = [37, 99, 195];

const MARGIN      = 14;
const PAGE_W      = 216;   // Letter width mm
const PAGE_H      = 279;   // Letter height mm
const CONTENT_W   = PAGE_W - MARGIN * 2;
const HEADER_H    = 48;
const FOOTER_Y    = PAGE_H - 14;
const CONTENT_START = HEADER_H + 6;

// ── Helpers internes ──────────────────────────────────────────────────────────
const HEADER_IMG_URL = 'https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/ad9dedc77_headerpdf.png';

let _logoBase64Cache = null;

async function loadLogo() {
  if (_logoBase64Cache) return _logoBase64Cache;
  try {
    const response = await fetch(HEADER_IMG_URL);
    const blob = await response.blob();
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    _logoBase64Cache = base64;
    return base64;
  } catch {
    return null;
  }
}

function newDoc() {
  return new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
}

function addHeader(doc, docTitle = '') {
  const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
  const projetNom    = doc.__projetNom    || '';
  const numeroProjet = doc.__numeroProjet || '';

  doc.setFillColor(...WHITE);
  doc.rect(0, 0, PAGE_W, HEADER_H, 'F');

  if (pageNum === 1) {
    // Logo image (chargé en async avant, stocké sur doc.__logo)
    if (doc.__logo) {
      try { doc.addImage(doc.__logo, 'PNG', MARGIN, 3, 90, 38); } catch {}
    }

    if (projetNom || numeroProjet) {
      const boxW = 60, boxH = 34, boxX = PAGE_W - MARGIN - boxW, boxY = 4;
      doc.setFillColor(...ORANGE_LIGHT);
      doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'F');
      doc.setDrawColor(...ORANGE_MID);
      doc.setLineWidth(0.4);
      doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'S');
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...ORANGE);
      doc.text('PROJET', PAGE_W - MARGIN - 3, boxY + 8, { align: 'right' });
      if (numeroProjet) {
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...BLACK);
        doc.text(numeroProjet, PAGE_W - MARGIN - 3, boxY + 16, { align: 'right' });
      }
      if (projetNom) {
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...DGRAY);
        const nm = doc.splitTextToSize(projetNom, boxW - 6);
        doc.text(nm.slice(0, 2), PAGE_W - MARGIN - 3, boxY + 24, { align: 'right' });
      }
    }
  } else {
    // Header compact pages 2+
    const leftText = docTitle || doc.__docTitle || '';
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    const leftLines = doc.splitTextToSize(leftText, CONTENT_W * 0.55);
    doc.text(leftLines, MARGIN, 14);
    if (projetNom || numeroProjet) {
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...DGRAY);
      if (numeroProjet) doc.text(`Projet : ${numeroProjet}`, PAGE_W - MARGIN, 11, { align: 'right' });
      if (projetNom) {
        const nm = doc.splitTextToSize(`Nom : ${projetNom}`, 75);
        doc.text(nm, PAGE_W - MARGIN, 16, { align: 'right' });
      }
    }
  }

  // Ligne séparatrice bas header
  doc.setDrawColor(...LGRAY);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, HEADER_H - 2, PAGE_W - MARGIN, HEADER_H - 2);
  doc.setTextColor(...BLACK);
}

function addFooters(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const now = new Date();
  const dateStr = `Imprimé le : ${now.toLocaleDateString('fr-CA')} ${now.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LGRAY);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, FOOTER_Y - 4, PAGE_W - MARGIN, FOOTER_Y - 4);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('Construction Interlag', MARGIN, FOOTER_Y);
    doc.text(`Page ${i} sur ${pageCount}`, PAGE_W / 2, FOOTER_Y, { align: 'center' });
    doc.text(dateStr, PAGE_W - MARGIN, FOOTER_Y, { align: 'right' });
  }
}

function checkPage(doc, y, needed = 10) {
  if (y + needed > FOOTER_Y - 10) {
    doc.addPage();
    addHeader(doc, doc.__docTitle || '');
    return CONTENT_START;
  }
  return y;
}

function sectionTitle(doc, text, y) {
  y = checkPage(doc, y, 14);
  doc.setFillColor(...SECTION_BG);
  doc.rect(MARGIN, y - 3, CONTENT_W, 9, 'F');
  doc.setFillColor(...ORANGE);
  doc.rect(MARGIN, y - 3, 2.5, 9, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ORANGE);
  doc.text(text.toUpperCase(), MARGIN + 5, y + 3);
  doc.setTextColor(...BLACK);
  return y + 10;
}

function textBlock(doc, text, y) {
  if (!text) return y;
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const lines = doc.splitTextToSize(clean, CONTENT_W);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...DGRAY);
  for (const line of lines) {
    y = checkPage(doc, y, 6);
    doc.text(line, MARGIN, y);
    y += 5;
  }
  return y + 3;
}

function infoGrid(doc, fields, y) {
  const colW = CONTENT_W / 2;
  const labelW = 42;
  const rowH = 7;
  let col = 0;
  let rowY = y;
  for (const f of fields) {
    rowY = checkPage(doc, rowY, 10);
    if (f.fullWidth) {
      if (col === 1) { rowY += rowH; col = 0; }
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DGRAY);
      doc.text(`${f.label} :`, MARGIN, rowY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      const lines = doc.splitTextToSize(String(f.value ?? '—'), CONTENT_W - labelW - 2);
      doc.text(lines, MARGIN + labelW, rowY);
      rowY += lines.length * 5 + 2;
      col = 0;
    } else {
      const x = MARGIN + col * colW;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DGRAY);
      doc.text(`${f.label} :`, x, rowY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      const lines = doc.splitTextToSize(String(f.value ?? '—'), colW - labelW - 4);
      doc.text(lines, x + labelW, rowY);
      col++;
      if (col === 2) { col = 0; rowY += rowH; }
    }
  }
  if (col === 1) rowY += rowH;
  return rowY + 2;
}

function statsBar(doc, stats, y) {
  y = checkPage(doc, y, 22);
  const colW = CONTENT_W / stats.length;
  doc.setFillColor(...VLIGHT);
  doc.roundedRect(MARGIN, y, CONTENT_W, 16, 2, 2, 'F');
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y, CONTENT_W, 16, 2, 2, 'S');
  stats.forEach((s, i) => {
    const x = MARGIN + i * colW;
    if (i > 0) { doc.setDrawColor(...BORDER); doc.setLineWidth(0.2); doc.line(x, y + 2, x, y + 14); }
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(s.color || ORANGE));
    doc.text(String(s.value), x + colW / 2, y + 8, { align: 'center' });
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DGRAY);
    doc.text(s.label, x + colW / 2, y + 13, { align: 'center' });
  });
  doc.setTextColor(...BLACK);
  return y + 22;
}

function bulletList(doc, items, y) {
  if (!items?.length) return y;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...DGRAY);
  for (const item of items) {
    y = checkPage(doc, y, 7);
    const lines = doc.splitTextToSize(`• ${item}`, CONTENT_W - 4);
    doc.text(lines, MARGIN + 2, y);
    y += lines.length * 5 + 1;
  }
  return y + 2;
}

// ── generateProfessionalPDF ───────────────────────────────────────────────────
/**
 * @param {object} data
 *   type, title, projectInfo, statistics, details, sections, filename
 */
export async function generateProfessionalPDF(data) {
  const doc = newDoc();
  const { type = '', title = '', projectInfo = '', statistics, details, sections = [], filename = 'document.pdf' } = data;

  // Extraire numéro/nom projet depuis projectInfo
  const lines = (projectInfo || '').split('\n');
  doc.__projetNom    = lines.find(l => l.startsWith('Nom:'))?.replace('Nom:', '').trim() || '';
  doc.__numeroProjet = lines.find(l => l.startsWith('Numéro de projet:'))?.replace('Numéro de projet:', '').trim() || '';
  doc.__docTitle = `${type} — ${title}`;
  doc.__logo = await loadLogo();

  addHeader(doc);

  let y = CONTENT_START;

  // Grand titre
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  const titleLines = doc.splitTextToSize(title, CONTENT_W);
  doc.text(titleLines, PAGE_W / 2, y, { align: 'center' });
  y += titleLines.length * 8 + 4;

  // Stats bar
  if (statistics && Object.keys(statistics).length > 0) {
    const statItems = Object.entries(statistics).map(([label, value]) => ({ label, value }));
    y = statsBar(doc, statItems, y);
  }

  // Détails (grille)
  if (details && Object.keys(details).length > 0) {
    y = sectionTitle(doc, 'Informations générales', y);
    const fields = Object.entries(details).map(([label, value]) => ({ label, value: value || '—' }));
    y = infoGrid(doc, fields, y);
    y += 2;
  }

  // Sections de texte
  for (const section of sections) {
    if (!section.content && !section.title) continue;
    y = sectionTitle(doc, section.title || 'Section', y);
    y = textBlock(doc, section.content || '', y);
  }

  addFooters(doc);
  doc.save(filename);
}

// ── exportLivrableAsPdf ───────────────────────────────────────────────────────
import { STATUT_LIVRABLE_LABELS, ETAT_LIVRABLE_LABELS, VERIFICATION_SOUS_SECTIONS } from '../livrable-constants';

const PRE_BETON_ITEMS = [
  { key: 'surfacePreparation', label: 'Préparation de surface' },
  { key: 'linesAndLevels',     label: 'Lignes et niveaux' },
  { key: 'formwork',           label: 'Coffrages' },
  { key: 'reinforcement',      label: 'Armature' },
  { key: 'embeddedComponents', label: 'Pièces à encastrés' },
  { key: 'anchors',            label: 'Ancrages (boulons / goujons)' },
  { key: 'curingTechnique',    label: 'Technique de mûrissement' },
  { key: 'frostProtection',    label: 'Protection contre gel' },
];

export async function exportLivrableAsPdf(livrable, _ignored, _opts) {
  const doc = newDoc();

  const projetNom    = livrable.projet_nom    || '';
  const numeroProjet = livrable.numero_projet || '';
  doc.__projetNom    = projetNom;
  doc.__numeroProjet = numeroProjet;

  const titreDoc = `Livrable ${livrable.type_livrable || ''} N°${livrable.numero || ''} — ${livrable.titre || ''}`;
  doc.__docTitle = titreDoc;
  doc.__logo = await loadLogo();

  addHeader(doc);

  let y = CONTENT_START;

  // Grand titre
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  const titleLines = doc.splitTextToSize(titreDoc, CONTENT_W);
  doc.text(titleLines, PAGE_W / 2, y, { align: 'center' });
  y += titleLines.length * 7 + 6;

  // Infos générales
  y = sectionTitle(doc, 'Informations générales', y);
  y = infoGrid(doc, [
    { label: 'Type',               value: livrable.type_livrable || '—' },
    { label: 'Révision',           value: String(livrable.numero_revision ?? '—') },
    { label: 'Statut approbation', value: STATUT_LIVRABLE_LABELS?.[livrable.statut] || livrable.statut || '—' },
    { label: 'État',               value: ETAT_LIVRABLE_LABELS?.[livrable.etat] || livrable.etat || '—' },
    { label: 'Réponse en attente', value: livrable.reponse_attente || '—' },
    { label: 'Contrat',            value: livrable.contrat || '—' },
    { label: 'Date soumission',    value: livrable.date_soumission || '—' },
    { label: "Date d'échéance",    value: livrable.date_echeance || '—' },
    { label: 'Soumettre avant',    value: livrable.soumettre_avant || '—' },
    ...(livrable.emplacement_id ? [{ label: 'Emplacement', value: livrable.emplacement_id, fullWidth: true }] : []),
    ...(livrable.numero_mtq    ? [{ label: 'N° MTQ',  value: livrable.numero_mtq }] : []),
    ...(livrable.numero_dmt    ? [{ label: 'N° DMT',  value: livrable.numero_dmt }] : []),
    ...(livrable.numero_qrt    ? [{ label: 'N° QRT',  value: livrable.numero_qrt }] : []),
    ...(livrable.numero_dossier? [{ label: 'N° dossier', value: livrable.numero_dossier }] : []),
  ], y);
  y += 4;

  // ── Liste de vérification pré-bétonnage (type AB) ──
  if (livrable.type_livrable === 'AB') {
    const cn = livrable.concreting_notice || {};
    y = sectionTitle(doc, 'Liste de vérification pré-bétonnage', y);

    // En-tête tableau
    y = checkPage(doc, y, 14);
    doc.setFillColor(...ORANGE);
    doc.rect(MARGIN, y - 3, CONTENT_W, 8, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...WHITE);
    doc.text('#', MARGIN + 3, y + 2);
    doc.text('Élément', MARGIN + 12, y + 2);
    doc.text('Réussi',  MARGIN + 118, y + 2, { align: 'center' });
    doc.text('Échoué',  MARGIN + 135, y + 2, { align: 'center' });
    doc.text('N/A',     MARGIN + 152, y + 2, { align: 'center' });
    y += 8;

    PRE_BETON_ITEMS.forEach((item, idx) => {
      y = checkPage(doc, y, 9);
      if (idx % 2 === 0) { doc.setFillColor(...VLIGHT); doc.rect(MARGIN, y - 3, CONTENT_W, 8, 'F'); }
      const val = cn[item.key] || null;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      doc.text(String(idx + 1), MARGIN + 3, y + 2);
      doc.text(item.label, MARGIN + 12, y + 2);
      doc.text(val === 'pass' ? '☑' : '☐', MARGIN + 118, y + 2, { align: 'center' });
      doc.text(val === 'fail' ? '☑' : '☐', MARGIN + 135, y + 2, { align: 'center' });
      doc.text(val === 'na'   ? '☑' : '☐', MARGIN + 152, y + 2, { align: 'center' });
      y += 8;
    });
    doc.setDrawColor(...LGRAY);
    doc.setLineWidth(0.3);
    y += 4;
  }

  // ── Vérification avant injection béton ──
  const verif = livrable.verification_injection || livrable.injection_notice;
  if (verif && Object.keys(verif).length > 0) {
    y = sectionTitle(doc, 'Vérification avant injection béton', y);
    const meta = verif._meta || {};
    if (meta.quantite_approx || meta.formule_melange || meta.date_prevue) {
      y = infoGrid(doc, [
        ...(meta.quantite_approx ? [{ label: 'Quantité approx.', value: meta.quantite_approx }] : []),
        ...(meta.formule_melange ? [{ label: 'Formule de mélange', value: meta.formule_melange }] : []),
        ...(meta.date_prevue     ? [{ label: 'Date prévue', value: meta.date_prevue }] : []),
        ...(meta.heure_prevue    ? [{ label: 'Heure prévue', value: meta.heure_prevue }] : []),
      ], y);
    }

    y = checkPage(doc, y, 12);
    doc.setFillColor(230, 230, 230);
    doc.rect(MARGIN, y - 3, CONTENT_W, 8, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text('Élément',    MARGIN + 2, y + 2);
    doc.text('C',          MARGIN + 120, y + 2);
    doc.text('NC',         MARGIN + 132, y + 2);
    doc.text('N/A',        MARGIN + 144, y + 2);
    doc.text('Resp',       MARGIN + 157, y + 2);
    doc.text('Date prévue',MARGIN + 168, y + 2);
    y += 8;

    (VERIFICATION_SOUS_SECTIONS || []).forEach((s, idx) => {
      y = checkPage(doc, y, 9);
      const vitem = verif[s.key] || {};
      const etats = vitem.etats || [];
      if (idx % 2 === 0) { doc.setFillColor(...VLIGHT); doc.rect(MARGIN, y - 3, CONTENT_W, 8, 'F'); }
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      doc.text(s.label, MARGIN + 2, y + 2);
      doc.text(etats.includes('c')    ? '☑' : '☐', MARGIN + 120, y + 2);
      doc.text(etats.includes('nc')   ? '☑' : '☐', MARGIN + 132, y + 2);
      doc.text(etats.includes('na')   ? '☑' : '☐', MARGIN + 144, y + 2);
      doc.text(etats.includes('resp') ? '☑' : '☐', MARGIN + 157, y + 2);
      doc.text(vitem.date_prevue || '', MARGIN + 168, y + 2);
      y += 8;
    });
    y += 4;
  }

  // ── Descriptions ──
  if (livrable.descriptions?.length) {
    for (const bloc of livrable.descriptions) {
      if (!bloc.contenu_html && !bloc.titre) continue;
      y = sectionTitle(doc, bloc.titre || 'Description', y);
      y = textBlock(doc, bloc.contenu_html || '', y);
    }
  }

  // ── Dessins liés ──
  if (livrable.dessins_lies?.length) {
    y = sectionTitle(doc, 'Dessins liés', y);
    for (const d of livrable.dessins_lies) {
      y = checkPage(doc, y, 7);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...DGRAY);
      doc.text(`• ${d.label || ''}  →  ${d.url || ''}`, MARGIN + 2, y);
      y += 6;
    }
    y += 2;
  }

  // ── Distribution ──
  if (livrable.distribution?.length) {
    y = sectionTitle(doc, 'Distribution', y);
    y = bulletList(doc, livrable.distribution, y);
  }

  // ── Notes ──
  if (livrable.notes) {
    y = sectionTitle(doc, 'Notes internes', y);
    y = textBlock(doc, livrable.notes, y);
  }

  // ── Pièces jointes ──
  if (livrable.pieces_jointes?.length) {
    y = sectionTitle(doc, 'Pièces jointes', y);
    for (const pj of livrable.pieces_jointes) {
      y = checkPage(doc, y, 6);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...DGRAY);
      doc.text(`• ${pj.nom || ''}`, MARGIN + 2, y);
      y += 5;
    }
  }

  addFooters(doc);
  doc.save(`${livrable.numero || 'Livrable'}.pdf`);
}