/**
 * Système PDF unifié — Interlag Construction
 * Helper partagé pour tous les modules PDF
 */
import { jsPDF } from 'jspdf';

const HEADER_IMG_URL = 'https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/ad9dedc77_headerpdf.png';
let _headerCache = null;

async function loadHeaderImage() {
  if (_headerCache) return _headerCache;
  try {
    const res = await fetch(HEADER_IMG_URL);
    const blob = await res.blob();
    const b64 = await new Promise((ok, ko) => {
      const r = new FileReader();
      r.onloadend = () => ok(r.result);
      r.onerror = ko;
      r.readAsDataURL(blob);
    });
    _headerCache = b64;
    return b64;
  } catch { return null; }
}

const C = {
  BLACK:       [20, 20, 20],
  DARK_GRAY:   [70, 70, 70],
  GRAY:        [120, 120, 120],
  LIGHT_GRAY:  [220, 220, 220],
  VERY_LIGHT:  [245, 246, 248],
  ORANGE:      [232, 118, 10],
  WHITE:       [255, 255, 255],
  RED:         [192, 57, 43],
  ORANGE_LIGHT:[230, 126, 34],
  YELLOW:      [200, 160, 0],
  BLUE:        [52, 120, 190],
  GREEN:       [39, 174, 96],
};

const MARGIN = 14;
const PAGE_W = 216;
const PAGE_H = 279;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 14;
const HEADER_H = 48;
const CONTENT_START = HEADER_H + 6;

/**
 * Crée un nouveau doc jsPDF format Letter portrait
 */
export function newDoc() {
  return new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
}

/**
 * Ajoute le header Interlag sur la page courante
 * p.1 : image header complète (logo + adresse) + bloc projet à droite
 * p.2+ : doc title + projet à droite
 */
export function addPageHeader(doc, projetNom = '', numeroProjet = '', docTitle = '') {
  const pageNum = doc.internal.getCurrentPageInfo().pageNumber;

  doc.setFillColor(...C.WHITE);
  doc.rect(0, 0, PAGE_W, HEADER_H, 'F');

  if (pageNum === 1) {
    // Image header (logo + adresse) pré-chargée sur doc.__headerImg
    if (doc.__headerImg) {
      try { doc.addImage(doc.__headerImg, 'PNG', MARGIN, 3, 90, 38); } catch {}
    }

    // Bloc projet à droite — toujours affiché
    {
      const boxW = 60, boxH = 34, boxX = PAGE_W - MARGIN - boxW, boxY = 4;
      doc.setFillColor(255, 243, 224);
      doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'F');
      doc.setDrawColor(253, 186, 116);
      doc.setLineWidth(0.4);
      doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'S');
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.ORANGE);
      doc.text('PROJET', PAGE_W - MARGIN - 3, boxY + 8, { align: 'right' });
      if (numeroProjet) {
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.BLACK);
        doc.text(numeroProjet, PAGE_W - MARGIN - 3, boxY + 16, { align: 'right' });
      }
      if (projetNom) {
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...C.DARK_GRAY);
        const nm = doc.splitTextToSize(projetNom, boxW - 6);
        doc.text(nm.slice(0, 2), PAGE_W - MARGIN - 3, boxY + 24, { align: 'right' });
      }
    }
  } else {
    const leftText = docTitle || doc.__docTitle || '';
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...C.BLACK);
    const leftLines = doc.splitTextToSize(leftText, CONTENT_W * 0.55);
    doc.text(leftLines, MARGIN, 14);

    if (projetNom || numeroProjet) {
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.DARK_GRAY);
      if (numeroProjet) doc.text(`Projet : ${numeroProjet}`, PAGE_W - MARGIN, 11, { align: 'right' });
      if (projetNom) {
        const nm = doc.splitTextToSize(`Nom : ${projetNom}`, 75);
        doc.text(nm, PAGE_W - MARGIN, 16, { align: 'right' });
      }
    }
  }

  // Ligne séparatrice bas header
  doc.setDrawColor(...C.LIGHT_GRAY);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, HEADER_H - 2, PAGE_W - MARGIN, HEADER_H - 2);
  doc.setTextColor(...C.BLACK);
}

export { loadHeaderImage };

/**
 * Ajoute le footer sur toutes les pages
 */
export function addAllFooters(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const now = new Date();
  const dateStr = `Imprimé le : ${now.toLocaleDateString('fr-CA')} ${now.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    // Séparateur
    doc.setDrawColor(...C.LIGHT_GRAY);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, FOOTER_Y - 4, PAGE_W - MARGIN, FOOTER_Y - 4);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.GRAY);
    doc.text('Construction Interlag', MARGIN, FOOTER_Y);
    doc.text(`Page ${i} sur ${pageCount}`, PAGE_W / 2, FOOTER_Y, { align: 'center' });
    doc.text(dateStr, PAGE_W - MARGIN, FOOTER_Y, { align: 'right' });
  }
}

/**
 * Titre centré sous le header
 */
export function addDocTitle(doc, text, y = CONTENT_START + 2) {
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.BLACK);
  const lines = doc.splitTextToSize(text, CONTENT_W);
  doc.text(lines, PAGE_W / 2, y, { align: 'center' });
  return y + lines.length * 7 + 4;
}

/**
 * Titre de section (label gris foncé + trait orange)
 */
export function addSectionTitle(doc, text, y) {
  y = checkPage(doc, y, 16);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.ORANGE);
  doc.text(text.toUpperCase(), MARGIN, y);
  doc.setDrawColor(...C.ORANGE);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, y + 1.5, MARGIN + 30, y + 1.5);
  doc.setTextColor(...C.BLACK);
  return y + 6;
}

/**
 * Grille info 2 colonnes
 * fields: [{label, value, fullWidth?}]
 */
export function addInfoGrid(doc, fields, y) {
  const colW = CONTENT_W / 2;
  const labelW = 38;
  const rowH = 7;
  let col = 0;
  let rowY = y;

  for (const f of fields) {
    rowY = checkPage(doc, rowY, 10);
    if (f.fullWidth) {
      // Pleine largeur
      if (col === 1) { rowY += rowH; col = 0; }
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.DARK_GRAY);
      doc.text(`${f.label} :`, MARGIN, rowY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.BLACK);
      const lines = doc.splitTextToSize(String(f.value ?? '—'), CONTENT_W - labelW - 2);
      doc.text(lines, MARGIN + labelW, rowY);
      rowY += lines.length * 5 + 3;
      col = 0;
    } else {
      const x = MARGIN + col * colW;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.DARK_GRAY);
      doc.text(`${f.label} :`, x, rowY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.BLACK);
      const lines = doc.splitTextToSize(String(f.value ?? '—'), colW - labelW - 4);
      doc.text(lines, x + labelW, rowY);
      col++;
      if (col === 2) { col = 0; rowY += rowH; }
    }
  }
  if (col === 1) rowY += rowH;
  return rowY + 2;
}

/**
 * Bande de statistiques (N colonnes avec bordure)
 */
export function addStatsBar(doc, stats, y) {
  y = checkPage(doc, y, 16);
  const colW = CONTENT_W / stats.length;
  doc.setDrawColor(...C.LIGHT_GRAY);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y, CONTENT_W, 13);

  stats.forEach((s, i) => {
    const x = MARGIN + i * colW;
    if (i > 0) doc.line(x, y, x, y + 13);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(s.color || C.BLACK));
    doc.text(String(s.value), x + colW / 2, y + 5.5, { align: 'center' });
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.DARK_GRAY);
    doc.text(s.label, x + colW / 2, y + 10.5, { align: 'center' });
  });
  doc.setTextColor(...C.BLACK);
  return y + 17;
}

/**
 * Badge coloré centré (gravité, priorité…)
 */
export function addBadge(doc, text, color, y) {
  y = checkPage(doc, y, 12);
  const badgeW = 80;
  const x = (PAGE_W - badgeW) / 2;
  doc.setFillColor(...color);
  doc.roundedRect(x, y, badgeW, 9, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.WHITE);
  doc.text(text, PAGE_W / 2, y + 6, { align: 'center' });
  doc.setTextColor(...C.BLACK);
  return y + 13;
}

/**
 * Bloc de texte pleine largeur
 */
export function addTextBlock(doc, text, y) {
  if (!text) return y;
  // Nettoyer le HTML basique
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const lines = doc.splitTextToSize(clean, CONTENT_W);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C.DARK_GRAY);

  for (const line of lines) {
    y = checkPage(doc, y, 7);
    doc.text(line, MARGIN, y);
    y += 5;
  }
  return y + 3;
}

/**
 * Liste à puces
 */
export function addBulletList(doc, items, y) {
  if (!items?.length) return y;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C.DARK_GRAY);
  for (const item of items) {
    y = checkPage(doc, y, 7);
    const lines = doc.splitTextToSize(`• ${item}`, CONTENT_W - 4);
    doc.text(lines, MARGIN + 2, y);
    y += lines.length * 5 + 1;
  }
  return y + 2;
}

/**
 * Vérifie si on doit passer à la page suivante
 */
export function checkPage(doc, y, needed = 10) {
  if (y + needed > FOOTER_Y - 8) {
    doc.addPage();
    addPageHeader(doc, doc.__projetNom || '', doc.__numeroProjet || '', doc.__docTitle || '');
    return CONTENT_START;
  }
  return y;
}

export { MARGIN, PAGE_W, PAGE_H, CONTENT_W, FOOTER_Y, HEADER_H, CONTENT_START, C };