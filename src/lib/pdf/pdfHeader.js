// Utilitaire commun pour les en-têtes/pieds de page Interlag
import { jsPDF } from 'jspdf';

export const COLORS = {
  TEAL:  [13, 148, 136],
  DARK:  [15, 23, 42],
  GRAY:  [100, 116, 139],
  LIGHT: [248, 250, 252],
  WHITE: [255, 255, 255],
};

/**
 * Ajoute l'en-tête Interlag sur la page courante
 * @param {jsPDF} doc
 * @param {string} titre - Titre du document (ex: "BON DE TRAVAIL")
 * @param {string} numero - Numéro du document (ex: "BT-001")
 */
export function addHeader(doc, titre, numero) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Bande TEAL pleine largeur, hauteur 20mm
  doc.setFillColor(...COLORS.TEAL);
  doc.rect(0, 0, pageWidth, 20, 'F');

  // Gauche : "INTERLAG" bold 11pt blanc
  doc.setTextColor(...COLORS.WHITE);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('INTERLAG', 10, 13);

  // Centre : titre du document 9pt blanc
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(titre.toUpperCase(), pageWidth / 2, 13, { align: 'center' });

  // Droite : numéro du document 9pt blanc
  doc.text(numero || '', pageWidth - 10, 13, { align: 'right' });

  // Sous l'en-tête droite : "Généré le JJ/MM/AAAA" 8pt gris
  const today = new Date();
  const dateStr = `Généré le ${String(today.getDate()).padStart(2,'0')}/${String(today.getMonth()+1).padStart(2,'0')}/${today.getFullYear()}`;
  doc.setTextColor(...COLORS.GRAY);
  doc.setFontSize(8);
  doc.text(dateStr, pageWidth - 10, 26, { align: 'right' });

  // Reset couleur texte
  doc.setTextColor(...COLORS.DARK);
}

/**
 * Ajoute le pied de page sur toutes les pages
 * @param {jsPDF} doc
 */
export function addFooters(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    // Ligne TEAL
    doc.setDrawColor(...COLORS.TEAL);
    doc.setLineWidth(0.5);
    doc.line(10, pageHeight - 12, pageWidth - 10, pageHeight - 12);

    // Gauche : "Interlag Construction • Confidentiel"
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.GRAY);
    doc.setFont('helvetica', 'normal');
    doc.text('Interlag Construction • Confidentiel', 10, pageHeight - 7);

    // Droite : "Page X / Y"
    doc.text(`Page ${i} / ${pageCount}`, pageWidth - 10, pageHeight - 7, { align: 'right' });
  }
}

/**
 * Retourne le Y de départ après l'en-tête (30mm)
 */
export function contentStartY() {
  return 32;
}

/**
 * Dessine une ligne séparatrice TEAL
 */
export function drawSeparator(doc, y) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setDrawColor(...COLORS.TEAL);
  doc.setLineWidth(0.3);
  doc.line(10, y, pageWidth - 10, y);
  return y + 4;
}

/**
 * Ajoute un titre de section
 */
export function sectionTitle(doc, text, y) {
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.TEAL);
  doc.text(text.toUpperCase(), 10, y);
  doc.setTextColor(...COLORS.DARK);
  doc.setFont('helvetica', 'normal');
  return y + 6;
}

/**
 * Ajoute une ligne clé/valeur
 */
export function addField(doc, label, value, x, y, labelWidth = 45) {
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.GRAY);
  doc.text(`${label} :`, x, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.DARK);
  doc.text(String(value ?? '—'), x + labelWidth, y);
  return y + 6;
}

/**
 * Vérifie si on doit sauter à une nouvelle page
 */
export function checkNewPage(doc, y, margin = 20) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - margin) {
    doc.addPage();
    addHeader(doc, doc._headerTitre || '', doc._headerNumero || '');
    return contentStartY();
  }
  return y;
}