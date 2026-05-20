/**
 * pdfCore.js — Moteur PDF Interlag Construction
 * Style : fond blanc, header épuré logo+coordonnées, titre centré gras, stats tableau bordures, sections lignes fines
 * Basé sur le modèle PDF officiel Interlag
 */
import { jsPDF } from 'jspdf';

// ── Palette ────────────────────────────────────────────────────────────────────
export const C = {
  BLACK:       [0, 0, 0],
  DARK:        [30, 30, 30],
  DGRAY:       [80, 80, 80],
  GRAY:        [120, 120, 120],
  LGRAY:       [180, 180, 180],
  BORDER:      [200, 200, 200],
  VLIGHT:      [248, 248, 248],
  WHITE:       [255, 255, 255],
  ORANGE:      [232, 118, 10],
  // Statuts
  RED:         [185, 50, 50],
  RED_LIGHT:   [254, 226, 226],
  GREEN:       [22, 130, 80],
  GREEN_LIGHT: [220, 252, 231],
  BLUE:        [37, 99, 195],
  BLUE_LIGHT:  [219, 234, 254],
  AMBER:       [180, 100, 0],
  AMBER_LIGHT: [254, 243, 199],
  PURPLE:      [109, 40, 217],
};

// ── Mise en page ───────────────────────────────────────────────────────────────
export const MARGIN       = 14;
export const PAGE_W       = 216;   // Letter mm
export const PAGE_H       = 279;
export const CONTENT_W    = PAGE_W - MARGIN * 2;
export const HEADER_H     = 48;
export const FOOTER_Y     = PAGE_H - 10;
export const CONTENT_START = HEADER_H + 8;

// Header image complète (logo + adresse) pour les PDFs
const HEADER_IMG_URL = 'https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/ad9dedc77_headerpdf.png';
let _logoCache = null;

// ── Normalisation données PDF ──────────────────────────────────────────────────
/**
 * resolvePdfMeta — résout automatiquement projet, numéro, révision
 * depuis un objet formulaire avec des clés variées.
 * Usage: const { projet, meta } = resolvePdfMeta(obs, projetNom, numeroProjet);
 */
export function resolvePdfMeta(data = {}, projetNom = '', numeroProjet = '') {
  const projet = {
    numero:
      numeroProjet ||
      data.numero_projet ||
      data.projet_numero ||
      data.projet?.numero ||
      data.projet_id?.numero ||
      data.project?.numero ||
      '',
    nom:
      projetNom ||
      data.projet_nom ||
      data.nom_projet ||
      data.projet?.nom ||
      data.projet_id?.nom ||
      data.project?.nom ||
      '',
  };

  const meta = {
    numero:
      data.numero ||
      data.numero_formulaire ||
      data.formulaire_numero ||
      '',
    revision:
      data.revision ||
      data.numero_revision ||
      data.revision_numero ||
      '',
  };

  return { projet, meta };
}


export async function loadLogo() {
  if (_logoCache) return _logoCache;
  try {
    const res  = await fetch(HEADER_IMG_URL);
    const blob = await res.blob();
    const b64  = await new Promise((ok, ko) => {
      const r = new FileReader();
      r.onloadend = () => ok(r.result);
      r.onerror   = ko;
      r.readAsDataURL(blob);
    });
    _logoCache = b64;
    return b64;
  } catch { return null; }
}

export function newDoc() {
  return new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
}

// ── Header — style PDF officiel ────────────────────────────────────────────────
export function addHeader(doc) {
  const pageNum      = doc.internal.getCurrentPageInfo().pageNumber;
  const projetNom    = doc.__projetNom    || '';
  const numeroProjet = doc.__numeroProjet || '';
  const docTitle     = doc.__docTitle     || '';

  // Fond blanc total
  doc.setFillColor(...C.WHITE);
  doc.rect(0, 0, PAGE_W, HEADER_H, 'F');

  if (pageNum === 1) {
    // Image header complète (logo + adresse) — remplace logo+texte
    if (doc.__logo) {
      try { doc.addImage(doc.__logo, 'PNG', MARGIN, 3, 90, 38); } catch {}
    }

    // Rectangle pastel projet — toujours affiché à droite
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
        doc.setTextColor(...C.DARK);
        doc.text(numeroProjet, PAGE_W - MARGIN - 3, boxY + 16, { align: 'right' });
      }
      if (projetNom) {
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...C.DGRAY);
        const nm = doc.splitTextToSize(projetNom, boxW - 6);
        doc.text(nm.slice(0, 2), PAGE_W - MARGIN - 3, boxY + 24, { align: 'right' });
      }
    }

    // Ligne séparatrice sous header
    doc.setDrawColor(...C.BORDER);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, HEADER_H - 2, PAGE_W - MARGIN, HEADER_H - 2);

  } else {
    // Header compact pages 2+ : titre à gauche, projet à droite
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...C.DARK);
    const ll = doc.splitTextToSize(docTitle, CONTENT_W * 0.55);
    doc.text(ll, MARGIN, 12);

    if (projetNom || numeroProjet) {
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.DGRAY);
      const label = [
        numeroProjet ? `Numéro de projet: ${numeroProjet}` : '',
        projetNom    ? `Nom: ${projetNom}` : '',
      ].filter(Boolean).join(', ');
      const lines = doc.splitTextToSize(`Projet : ${label}`, 80);
      doc.text(lines, PAGE_W - MARGIN, 11, { align: 'right' });
    }

    doc.setDrawColor(...C.BORDER);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, HEADER_H - 2, PAGE_W - MARGIN, HEADER_H - 2);
  }

  doc.setTextColor(...C.DARK);
}

// ── Footer minimaliste ─────────────────────────────────────────────────────────
export function addAllFooters(doc) {
  const total = doc.internal.getNumberOfPages();
  const now = new Date();
  const ds = `${now.toLocaleDateString('fr-CA')} ${now.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);

    doc.setDrawColor(...C.BORDER);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, FOOTER_Y - 5, PAGE_W - MARGIN, FOOTER_Y - 5);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.GRAY);
    doc.text('Construction Interlag', MARGIN, FOOTER_Y);
    doc.text(`Page ${i} sur ${total}`, PAGE_W / 2, FOOTER_Y, { align: 'center' });
    doc.text(`Imprimé le : ${ds}`, PAGE_W - MARGIN, FOOTER_Y, { align: 'right' });
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────
export function checkPage(doc, y, needed = 10) {
  if (y + needed > FOOTER_Y - 14) {
    doc.addPage();
    addHeader(doc);
    return CONTENT_START;
  }
  return y;
}

/** Titre principal centré, gras, sans fond coloré */
export function docTitle(doc, text, y) {
  y = checkPage(doc, y, 18);

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.DARK);
  const lines = doc.splitTextToSize(text, CONTENT_W);
  // Ligne séparatrice avant titre
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y - 2, PAGE_W - MARGIN, y - 2);

  doc.text(lines, PAGE_W / 2, y + lines.length * 6, { align: 'center' });
  y += lines.length * 7 + 4;

  // Ligne séparatrice après titre
  doc.setDrawColor(...C.BORDER);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);

  doc.setTextColor(...C.DARK);
  return y + 6;
}

/** Titre de section : texte gras avec ligne de séparation simple */
export function sectionTitle(doc, text, y) {
  y = checkPage(doc, y, 12);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.DARK);
  doc.text(text, MARGIN, y);
  doc.setTextColor(...C.DARK);
  return y + 7;
}

/** Grille infos 2 colonnes avec lignes séparatrices fines */
export function infoGrid(doc, fields, y) {
  const colW   = CONTENT_W / 2;
  const labelW = 46;
  const rowH   = 8;
  let col = 0, rowY = y;

  for (const f of fields) {
    rowY = checkPage(doc, rowY, 10);

    if (f.fullWidth) {
      if (col === 1) { rowY += rowH; col = 0; }
      // Ligne séparatrice
      doc.setDrawColor(...C.BORDER);
      doc.setLineWidth(0.2);
      doc.line(MARGIN, rowY - 3, PAGE_W - MARGIN, rowY - 3);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.DARK);
      doc.text(`${f.label}`, MARGIN + 1, rowY + 1);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.DGRAY);
      const ls = doc.splitTextToSize(String(f.value ?? ''), CONTENT_W - labelW - 2);
      doc.text(ls, MARGIN + labelW, rowY + 1);
      rowY += ls.length * 5 + 3;
      col = 0;
    } else {
      const x = MARGIN + col * colW;
      if (col === 0) {
        doc.setDrawColor(...C.BORDER);
        doc.setLineWidth(0.2);
        doc.line(MARGIN, rowY - 3, PAGE_W - MARGIN, rowY - 3);
      }

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.DARK);
      doc.text(`${f.label}`, x + 1, rowY + 1);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.DGRAY);
      const ls = doc.splitTextToSize(String(f.value ?? ''), colW - labelW - 4);
      doc.text(ls, x + labelW, rowY + 1);

      col++;
      if (col === 2) { col = 0; rowY += rowH; }
    }
  }
  if (col === 1) rowY += rowH;

  // Ligne bas de grille
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.2);
  doc.line(MARGIN, rowY, PAGE_W - MARGIN, rowY);

  return rowY + 5;
}

/** Barre de stats — tableau avec bordures, style PDF officiel */
export function statsBar(doc, stats, y) {
  y = checkPage(doc, y, 24);
  const colW = CONTENT_W / stats.length;
  const barH = 18;

  // Contour du tableau
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y, CONTENT_W, barH, 'S');

  stats.forEach((s, i) => {
    const x = MARGIN + i * colW;
    // Séparateur vertical
    if (i > 0) {
      doc.setDrawColor(...C.BORDER);
      doc.setLineWidth(0.2);
      doc.line(x, y, x, y + barH);
    }
    // Valeur grande et gras
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...C.DARK);
    doc.text(String(s.value ?? 0), x + colW / 2, y + 9, { align: 'center' });
    // Label petit dessous
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.GRAY);
    doc.text(s.label, x + colW / 2, y + 15, { align: 'center' });
  });

  doc.setTextColor(...C.DARK);
  return y + barH + 6;
}

/** Bande de statut/gravité (fond pastel léger) */
export function colorBand(doc, text, color, y) {
  y = checkPage(doc, y, 10);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...color);
  doc.text(text, MARGIN + 1, y);
  doc.setTextColor(...C.DARK);
  return y + 7;
}

/** Bloc de texte simple */
export function textBlock(doc, text, y) {
  if (!text) return y;
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return y;
  const lines = doc.splitTextToSize(clean, CONTENT_W - 2);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C.DGRAY);
  for (const line of lines) {
    y = checkPage(doc, y, 6);
    doc.text(line, MARGIN + 1, y);
    y += 5;
  }
  return y + 3;
}

/** Liste à puces */
export function bulletList(doc, items, y) {
  if (!items?.length) return y;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C.DGRAY);
  for (const item of items) {
    y = checkPage(doc, y, 7);
    const ls = doc.splitTextToSize(`• ${item}`, CONTENT_W - 6);
    doc.text(ls, MARGIN + 3, y);
    y += ls.length * 5 + 1;
  }
  return y + 2;
}

/** Tableau générique avec en-tête fond gris clair */
export function table(doc, headers, rows, y, colWidths) {
  const n   = headers.length;
  const cw  = colWidths || Array(n).fill(CONTENT_W / n);
  const ROW = 7;

  y = checkPage(doc, y, 14);

  // En-tête fond très léger
  doc.setFillColor(...C.VLIGHT);
  doc.rect(MARGIN, y - 4, CONTENT_W, ROW + 1, 'F');
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y - 4, CONTENT_W, ROW + 1, 'S');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.DARK);
  let cx = MARGIN + 3;
  headers.forEach((h, i) => {
    doc.text(h, cx, y + 2);
    cx += cw[i];
    // Séparateurs colonne
    if (i < headers.length - 1) {
      doc.setDrawColor(...C.BORDER);
      doc.setLineWidth(0.2);
      doc.line(MARGIN + cw.slice(0, i + 1).reduce((a, b) => a + b, 0), y - 4,
               MARGIN + cw.slice(0, i + 1).reduce((a, b) => a + b, 0), y + ROW - 3);
    }
  });
  y += ROW;

  rows.forEach((row, ri) => {
    y = checkPage(doc, y, ROW + 2);
    doc.setDrawColor(...C.BORDER);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y - 2, PAGE_W - MARGIN, y - 2);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...C.DGRAY);
    cx = MARGIN + 3;
    row.forEach((cell, i) => {
      const ls = doc.splitTextToSize(String(cell ?? ''), cw[i] - 4);
      doc.text(ls[0] || '', cx, y + 2);
      cx += cw[i];
    });
    y += ROW;
  });

  // Bordure bas
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y - 1, PAGE_W - MARGIN, y - 1);

  return y + 4;
}

/** Ligne de signature avec boîte bordurée */
export function signatureLine(doc, label, img, y) {
  y = checkPage(doc, y, 26);

  const boxW = CONTENT_W / 2 - 4;
  doc.setDrawColor(...C.BORDER);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y - 2, boxW, 22, 'S');

  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.DARK);
  doc.text(label.toUpperCase(), MARGIN + 2, y + 3);

  if (img) {
    try { doc.addImage(img, 'PNG', MARGIN + 2, y + 5, 50, 12); } catch {}
  } else {
    doc.setDrawColor(...C.LGRAY);
    doc.setLineWidth(0.3);
    doc.setLineDash([1, 1]);
    doc.line(MARGIN + 2, y + 17, MARGIN + boxW - 2, y + 17);
    doc.setLineDash([]);
  }

  doc.setTextColor(...C.DARK);
  return y + 26;
}

/** Badge statut (texte coloré simple, pas de fond) */
export function statusBadge(doc, label, bgColor, textColor, x, y, w = 28) {
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...textColor);
  doc.text(label, x, y);
  doc.setTextColor(...C.DARK);
  return x + w + 2;
}
