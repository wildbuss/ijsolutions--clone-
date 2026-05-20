import { jsPDF } from 'jspdf';
import {
  loadLogoBase64, drawHeader, drawH1, drawH3,
  drawSectionDivider, drawInfoGrid, drawRichText, drawTable,
  applyHeadersFooters, checkPageBreak, ENTREPRISE_DEFAUT, resolvePdfMeta,
} from './PDFBaseTemplate';
import { formatDateFR, stripHtml } from './PDFDesignSystem';

const METEO_LABEL = {
  soleil:       '\u2600 Ensoleill\u00e9',
  nuageux:      '\u26c5 Nuageux',
  partiellement:'\u26c5 Part. nuageux',
  pluvieux:     '\ud83c\udf27 Pluvieux',
  pluie:        '\ud83c\udf27 Pluie',
  neigeux:      '\u2744 Neigeux',
  neige:        '\u2744 Neige',
  vent:         '\ud83d\udca8 Venteux',
  brouillard:   '\ud83c\udf2b Brouillard',
  ensoleille:   '\u2600 Ensoleill\u00e9',
};

const STATUT_LABEL = {
  brouillon: 'Brouillon',
  soumis:    'Soumis',
  approuve:  'Approuv\u00e9',
};

const fmt = (n) => (n != null && n !== '' ? String(n) : '\u2014');

export function getDailyReportFilename(report) {
  const slug = report.numero || report.id?.slice(0, 8) || 'rj';
  return slug + '.pdf';
}


// Helper: détecter si une URL est une image
function isImageUrl(url) {
  return /\.(png|jpe?g|webp|gif|heic|heif)($|\?)/i.test(url || '');
}

// Helper: charger une URL en base64 — tente fetch d'abord, puis canvas avec crossOrigin
async function urlToBase64(url) {
  if (!url) return null;
  // Méthode 1: fetch direct (fonctionne si CORS permissif)
  try {
    const blob = await fetch(url, { mode: 'cors' }).then(r => r.blob());
    const b64 = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload  = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
    if (b64 && b64.length > 100) return b64;
  } catch { /* essayer méthode 2 */ }
  // Méthode 2: HTMLImageElement + canvas (contourne les CORS navigateur)
  try {
    return await new Promise((res, rej) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width  = img.naturalWidth  || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          res(canvas.toDataURL('image/jpeg', 0.85));
        } catch { rej(new Error('canvas tainted')); }
      };
      img.onerror = () => rej(new Error('img load failed'));
      img.src = url;
    });
  } catch { return null; }
}

export async function exportDailyReportPDF(report, extras = {}) {
  const {
    dossier     = {},
    cards       = [],
    notes       = [],
    delays      = [],
    deliveries  = [],
    attachments = [],
  } = extras;

  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
  const logo = await loadLogoBase64();

  const projetNom    = report.projet_nom    || dossier.projet_nom    || '';
  const numeroProjet = report.numero_projet || dossier.numero_projet || '';
  const dossierTitre = dossier.titre        || report.dossier_titre  || '';
  const redacteur    = report.redacteur_nom || '';
  const temp         = report.temperature != null && String(report.temperature).trim() !== '' && String(report.temperature) !== '0'
    ? String(report.temperature) + ' \u00b0C' : '\u2014';
  const meteoLabel   = METEO_LABEL[report.meteo] || report.meteo || '\u2014';
  const statutLabel  = STATUT_LABEL[report.statut] || report.statut || '\u2014';
  const dateLabel    = report.date_rapport ? formatDateFR(report.date_rapport) : '\u2014';

  const { projet } = resolvePdfMeta(report, projetNom, numeroProjet);

  // ── HEADER ────────────────────────────────────────────────
  let y = drawHeader(doc, {
    entreprise:    ENTREPRISE_DEFAUT,
    projet,
    logoBase64:    logo,
    documentTitle: 'Rapport journalier',
  });

  // ── H1 ────────────────────────────────────────────────────
  y = drawH1(doc, 'Rapport journalier', y, {
    numero:       report.numero || '',
    revision:     null,
    projetNumero: projet.numero,
    projetNom:    projet.nom,
  });

  // ── SECTION 1 — Informations g\u00e9n\u00e9rales ─────────────────────
  y = drawH3(doc, '1. Informations g\u00e9n\u00e9rales', y);
  y = drawInfoGrid(doc, [
    { label: 'Date',        value: dateLabel },
    { label: 'Num\u00e9ro',      value: report.numero || '\u2014' },
    { label: 'Statut',      value: statutLabel },
    { label: 'M\u00e9t\u00e9o',         value: meteoLabel },
    { label: 'Temp\u00e9rature', value: temp },
    { label: 'R\u00e9dacteur',   value: redacteur || '\u2014' },
    { label: 'Projet',      value: projetNom || '\u2014' },
    { label: 'Dossier',     value: dossierTitre || '\u2014' },
  ].filter(f => f.value && f.value !== '\u2014'), y);

  if (report.notes_generales && stripHtml(report.notes_generales).trim()) {
    y = checkPageBreak(doc, y, 20);
    y = drawH3(doc, '2. Notes g\u00e9n\u00e9rales', y);
    y = drawRichText(doc, report.notes_generales, y);
    y += 4;
  }
  y = drawSectionDivider(doc, y);

  // ── SECTION 3 — Cartes de pr\u00e9sence ────────────────────────
  y = checkPageBreak(doc, y, 24);
  y = drawH3(doc, '3. Cartes de pr\u00e9sence (' + cards.length + ')', y);
  if (cards.length > 0) {
    y = drawTable(doc, {
      headers: [
        { label: 'Nom',          width: 42, align: 'left'   },
        { label: 'Code co\u00fbt',    width: 26, align: 'left'   },
        { label: 'Type heure',   width: 24, align: 'left'   },
        { label: 'Heures',       width: 16, align: 'right'  },
        { label: 'Facturable',   width: 18, align: 'center' },
        { label: 'Commentaires', width: 34, align: 'left'   },
      ],
      rows: cards.map(c => [
        c.nom_snapshot || c.nom_manuel || '\u2014',
        c.code_cout    || '\u2014',
        c.type_heure   || '\u2014',
        fmt(c.heures)  + ' h',
        (c.facturable === 'true' || c.facturable === true) ? 'Oui' : 'Non',
        stripHtml(c.commentaires) || '\u2014',
      ]),
      startY: y,
    });
  } else { y = _empty(doc, y); }
  y = drawSectionDivider(doc, y);

  // ── SECTION 4 — Notes de chantier ────────────────────────
  y = checkPageBreak(doc, y, 24);
  const filteredNotes = notes.filter(n => n.contenu && stripHtml(n.contenu).trim());
  y = drawH3(doc, '4. Notes de chantier (' + filteredNotes.length + ')', y);
  if (filteredNotes.length > 0) {
    for (const n of filteredNotes) {
      y = checkPageBreak(doc, y, 16);
      if (n.type_note) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        doc.text((n.type_note.charAt(0).toUpperCase() + n.type_note.slice(1)) + '\u00a0:', 15, y);
        y += 5;
      }
      y = drawRichText(doc, n.contenu, y);
      y += 3;
    }
  } else { y = _empty(doc, y); }
  y = drawSectionDivider(doc, y);

  // ── SECTION 5 — Retards ───────────────────────────────────
  y = checkPageBreak(doc, y, 24);
  y = drawH3(doc, '5. Retards / Interruptions (' + delays.length + ')', y);
  if (delays.length > 0) {
    y = drawTable(doc, {
      headers: [
        { label: 'Type',         width: 32, align: 'left'  },
        { label: 'D\u00e9but',        width: 18, align: 'left'  },
        { label: 'Fin',          width: 18, align: 'left'  },
        { label: 'Dur\u00e9e',        width: 16, align: 'right' },
        { label: 'Lieu',         width: 28, align: 'left'  },
        { label: 'Commentaires', width: 48, align: 'left'  },
      ],
      rows: delays.map(d => [
        d.type_retard || '\u2014',
        d.heure_debut || '\u2014',
        d.heure_fin   || '\u2014',
        fmt(d.duree) !== '\u2014' ? fmt(d.duree) + ' h' : '\u2014',
        d.lieu        || '\u2014',
        stripHtml(d.commentaires) || '\u2014',
      ]),
      startY: y,
    });
  } else { y = _empty(doc, y); }
  y = drawSectionDivider(doc, y);

  // ── SECTION 6 — Livraisons ────────────────────────────────
  y = checkPageBreak(doc, y, 24);
  console.log('[PDF sec6] deliveries reçues:', deliveries.length);
  y = drawH3(doc, '6. Livraisons (' + deliveries.length + ')', y);
  if (deliveries.length > 0) {
    for (const d of deliveries) {
      console.log('[PDF sec6 row]', {
        fournisseur:    d.fournisseur,
        heure:          d.heure,
        description:    d.description,
        pieces_jointes: Array.isArray(d.pieces_jointes)
          ? d.pieces_jointes.length + ' item(s)'
          : typeof d.pieces_jointes + ' (non-array: ' + JSON.stringify(d.pieces_jointes) + ')',
      });
      y = checkPageBreak(doc, y, 20);
      // Ligne livraison — fond alterné léger
      doc.setFillColor(248, 248, 248);
      doc.roundedRect(14, y - 4, 182, 8, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      doc.text(d.fournisseur || '—', 18, y);
      if (d.bon_livraison) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 120);
        doc.text('Bon: ' + d.bon_livraison, 100, y);
      }
      y += 6;
      const heureContenu = [d.heure, d.description].filter(Boolean).join(' — ');
      if (heureContenu) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(80, 80, 80);
        const descLines = doc.splitTextToSize(heureContenu, 160);
        descLines.forEach(ln => { y = checkPageBreak(doc, y, 6); doc.text(ln, 18, y); y += 5; });
      }
      if (d.quantite) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        doc.text('Qté: ' + d.quantite + (d.unite ? ' ' + d.unite : ''), 18, y);
        y += 5;
      }
      if (stripHtml(d.commentaires)) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        const cmtLines = doc.splitTextToSize(stripHtml(d.commentaires), 160);
        cmtLines.forEach(ln => { y = checkPageBreak(doc, y, 5); doc.text(ln, 18, y); y += 4; });
      }
      // PJ de cette livraison
      const pjs = Array.isArray(d.pieces_jointes) ? d.pieces_jointes : [];
      if (pjs.length > 0) {
        y = checkPageBreak(doc, y, 8);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(80, 80, 80);
        doc.text('PJ (' + pjs.length + '):', 20, y);
        y += 5;
        for (const pj of pjs) {
          const pjUrl = pj.url || '';
          const pjNom = pj.nom || 'Fichier';
          if (!pjUrl) continue;
          if (isImageUrl(pjUrl)) {
            // Rendu image compact — 60x42 (même taille section 7)
            const IMG_W = 60; const IMG_H = 42;
            y = checkPageBreak(doc, y, IMG_H + 10);
            const b64 = await urlToBase64(pjUrl);
            const nomSafe = pjNom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 55);
            if (b64) {
              const fmt = b64.startsWith('data:image/png') ? 'PNG' : 'JPEG';
              doc.setDrawColor(220, 220, 220);
              doc.setLineWidth(0.2);
              doc.roundedRect(24, y, IMG_W, IMG_H, 1, 1, 'S');
              try {
                doc.addImage(b64, fmt, 25, y + 1, IMG_W - 2, IMG_H - 2);
              } catch {
                try { doc.addImage(b64, fmt === 'PNG' ? 'JPEG' : 'PNG', 25, y + 1, IMG_W - 2, IMG_H - 2); } catch {}
              }
              y += IMG_H + 2;
              doc.setFont('helvetica', 'italic');
              doc.setFontSize(7.5);
              doc.setTextColor(100, 100, 100);
              doc.text(nomSafe, 24, y);
              y += 5;
            } else {
              // Image non chargeable (CORS): lien texte propre
              y = checkPageBreak(doc, y, 10);
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(9);
              doc.setTextColor(75, 85, 99);
              doc.text('- ' + nomSafe, 24, y);
              y += 4;
              doc.setFontSize(8);
              doc.setTextColor(0, 100, 200);
              doc.textWithLink('Ouvrir le fichier', 26, y, { url: pjUrl });
              doc.setTextColor(75, 85, 99);
              y += 7;
            }
          } else {
            // Fichier non-image: nom + lien cliquable (même style section 7)
            y = checkPageBreak(doc, y, 12);
            const nomSafeNI = pjNom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 55);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(75, 85, 99);
            doc.text('- ' + nomSafeNI, 24, y);
            y += 5;
            doc.setFontSize(8);
            doc.setTextColor(0, 100, 200);
            doc.textWithLink('Ouvrir le fichier', 26, y, { url: pjUrl });
            doc.setTextColor(75, 85, 99);
            y += 8;
          }
        }
      }
      y += 3;
    }
  } else { y = _empty(doc, y); }
  y = drawSectionDivider(doc, y);

  // ── SECTION 7 — Pièces jointes globales ─────────────────────
  if (attachments.length > 0) {
    y = checkPageBreak(doc, y, 24);
    y = drawH3(doc, '7. Pièces jointes (' + attachments.length + ')', y);
    for (const att of attachments) {
      const nom = att.nom || att.name || (att.url ? att.url.split('/').pop() : '') || 'fichier';
      const url = att.url || '';
      if (!url) continue;

      if (isImageUrl(url)) {
        // Rendu image compact — 60x42
        const IMG_W = 60; const IMG_H = 42;
        y = checkPageBreak(doc, y, IMG_H + 10);
        const b64 = await urlToBase64(url);
        const nomSafe7 = nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 55);
        if (b64) {
          const fmt = b64.startsWith('data:image/png') ? 'PNG' : 'JPEG';
          doc.setDrawColor(220, 220, 220);
          doc.setLineWidth(0.2);
          doc.roundedRect(18, y, IMG_W, IMG_H, 1, 1, 'S');
          try {
            doc.addImage(b64, fmt, 19, y + 1, IMG_W - 2, IMG_H - 2);
          } catch {
            try { doc.addImage(b64, fmt === 'PNG' ? 'JPEG' : 'PNG', 19, y + 1, IMG_W - 2, IMG_H - 2); } catch {}
          }
          y += IMG_H + 2;
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.5);
          doc.setTextColor(100, 100, 100);
          doc.text(nomSafe7, 18, y);
          y += 5;
        } else {
          // Image non chargeable (CORS): lien texte propre sans accent
          y = checkPageBreak(doc, y, 10);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(75, 85, 99);
          doc.text('- ' + nomSafe7, 18, y);
          y += 4;
          doc.setFontSize(8);
          doc.setTextColor(0, 100, 200);
          doc.textWithLink('Ouvrir le fichier', 20, y, { url });
          doc.setTextColor(75, 85, 99);
          y += 7;
        }
      } else {
        // Fichier non-image: nom + lien cliquable
        y = checkPageBreak(doc, y, 14);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(75, 85, 99);
        // Nettoyer le nom pour éviter l'espacement jsPDF sur chars spéciaux
        const nomSafe = nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 60);
        doc.text('- ' + nomSafe, 18, y);
        y += 5;
        doc.setFontSize(9);
        doc.setTextColor(0, 100, 200);
        doc.textWithLink('Ouvrir le fichier', 20, y, { url });
        doc.setTextColor(75, 85, 99);
        y += 9;
      }
    }
    y = drawSectionDivider(doc, y);
  }

  applyHeadersFooters(doc, { footerLabel: 'Rapport journalier' });
  return doc;
}

function _empty(doc, y) {
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(156, 163, 175);
  doc.text('Aucune entr\u00e9e', 18, y + 4);
  return y + 12;
}