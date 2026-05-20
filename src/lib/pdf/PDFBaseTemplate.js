import { formatDateFR } from './PDFDesignSystem';
// v2026-05-06 — footer INTERLAG (uppercase), formatDateFR UTC-safe

// ─────────────────────────────────────────────────
// PALETTE — Orange pastel + Gris pastel uniquement
// v2026-05-07d — Mathis: numLabel = numéro brut (ODCP-xxx), adresse 2 lignes
// ─────────────────────────────────────────────────
const C = {
  orange:       '#EA580C',
  orangePastel: '#FFF7ED',
  orangeBorder: '#FED7AA',
  grayDark:     '#374151',
  grayMid:      '#6B7280',
  grayPastel:   '#F3F4F6',
  grayBorder:   '#D1D5DB',
  dark:         '#1C1C1C',
  textDark:     '#1F2937',
  textMedium:   '#4B5563',
  textLight:    '#9CA3AF',
  white:        '#FFFFFF',
  borderLight:  '#E5E7EB',
  bgAlt:        '#F9FAFB',
};
const M = { l: 15, r: 15, top: 12, bot: 30 };

// ─────────────────────────────────────────────────
// TAILLES DE POLICE — H1=18 H2=15 H3=12 H4=10.5 Body=10 Small=9
// ─────────────────────────────────────────────────
const FS = {
  h1:         18,
  h2:         15,
  h3:         12,
  h4:         11,    // Mathis 07/05: min 12px (11pt ≈ 14.7px)
  body:       10.5,  // Mathis 07/05: min 12px (10.5pt ≈ 14px)
  small:      9,
  headerText: 9,
  footer:     8,
};

const rgb = (hex) => [
  parseInt(hex.slice(1,3),16),
  parseInt(hex.slice(3,5),16),
  parseInt(hex.slice(5,7),16),
];

export const ENTREPRISE_DEFAUT = {
  nom:    'INTERLAG CONSTRUCTION',
  adresse:'7100, rue Jean-Baptiste-Many, Chambly (QC) J3L 2E3',
  tel:    '514-323-6710',
  fax:    '514-323-3882',
  site:   'interlag.app',
};

// ─────────────────────────────────────────────────
// LOGO — embarqué en base64 (résilience réseau)
// ─────────────────────────────────────────────────
const LOGO_BASE64_EMBEDDED = '';

export const loadLogoBase64 = async () => {
  if (LOGO_BASE64_EMBEDDED) return LOGO_BASE64_EMBEDDED;
  try {
    const res = await fetch('https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/dc7652360_2L-INTERLAG.png');
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
};

// ─────────────────────────────────────────────────
// STRIP HTML (usage interne)
// ─────────────────────────────────────────────────
const stripHtmlInternal = (html) => {
  if (html == null) return '';
  return String(html)
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').trim();
};

// ─────────────────────────────────────────────────
// CHECK PAGE BREAK
// ─────────────────────────────────────────────────
export const checkPageBreak = (doc, y, needed = 20) => {
  const h = doc.internal.pageSize.getHeight();
  if (y + needed > h - M.bot - 10) { doc.addPage(); return M.top + 38; }
  return y;
};

// ─────────────────────────────────────────────────
// RESOLVE PDF META
// ─────────────────────────────────────────────────
export const resolvePdfMeta = (data = {}, projetNom = '', numeroProjet = '') => {
  // Ne jamais utiliser projet_id (UUID) comme numéro de projet
  const projet = {
    numero: numeroProjet || data.numero_projet || data.projet_numero || data.projet?.numero || '',
    nom:    projetNom   || data.projet_nom    || data.nom_projet    || data.projet?.nom    || '',
    lieu:   data.lieu_nom || data.lieu || '',
  };
  // numero = champ "numero" OU "revision" (les deux sont utilisés selon le module)
  // Ne jamais utiliser l'id (UUID 69xxx) comme numéro visible
  const rawNumero   = data.numero   || data.numero_formulaire || data.formulaire_numero || '';
  const rawRevision = data.revision || data.numero_revision   || data.revision_numero   || '';
  const isUUID = (s) => s && s.length > 12 && /^[0-9a-f]{8,}/.test(s);
  const safeNumero   = isUUID(rawNumero)   ? '' : rawNumero;
  const safeRevision = isUUID(rawRevision) ? '' : rawRevision;
  const meta = {
    // numero et revision sont indépendants — pas de fallback croisé
    // pour éviter les badges doublons dans drawH1
    numero:   safeNumero   || '',
    revision: safeRevision || '',
  };
  return { projet, meta };
};

// ─────────────────────────────────────────────────
// HEADER — Logo centré + adresse + cartouche projet
// Paramètres: { entreprise, projet, logoBase64, documentTitle }
// projet peut contenir: { numero, nom, lieu }
// ─────────────────────────────────────────────────
export const drawHeader = (doc, { entreprise = {}, projet = {}, logoBase64 = '', documentTitle = '' } = {}) => {
  const W = doc.internal.pageSize.getWidth();
  const ent = { ...ENTREPRISE_DEFAUT, ...entreprise };
  let y = M.top;

  // ── Logo centré dans son bloc
  const logoH = 28;
  const logoW = 36;
  const logoBlockH = 34;
  const logoX = M.l;
  const logoY = y + (logoBlockH - logoH) / 2;

  if (logoBase64) {
    try {
      const fmt = logoBase64.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(logoBase64, fmt, logoX, logoY, logoW, logoH);
    } catch(e) {
      try { doc.addImage(logoBase64, 'JPEG', logoX, logoY, logoW, logoH); } catch {}
    }
  }

  // ── Adresse sur 2 lignes + Tel/Fax — Mathis 07/05b
  const addrX = logoX;
  const addrY = y + logoBlockH + 2;
  // Séparer l'adresse: ligne1 = rue, ligne2 = Ville + Code postal
  const addrFull = ent.adresse || '';
  const lastComma = addrFull.lastIndexOf(', ');
  const addrRue    = lastComma > 0 ? addrFull.slice(0, lastComma) : addrFull;
  const addrVille  = lastComma > 0 ? addrFull.slice(lastComma + 2) : '';
  // Nath 08/05: taille augmentée (8.5→10) + couleur noire explicite pour lisibilité
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(0, 0, 0);
  doc.text(addrRue, addrX, addrY);
  doc.text(addrVille, addrX, addrY + 5);
  doc.setFontSize(9); doc.setTextColor(0, 0, 0);
  doc.text('Tel : ' + (ent.tel || '') + '  |  Fax : ' + (ent.fax || ''), addrX, addrY + 10.5);

  // ── Zone entreprise centrale (espace entre logo+adresse et cartouche projet)
  // (intentionnellement vide — adresse affichée sous le logo)

  // ── Cartouche PROJET — à droite
  const bW = 62;
  const bX = W - M.r - bW;
  const bY = y;
  const bH = logoBlockH + (projet.lieu ? 16 : 10);

  doc.setFillColor(...rgb(C.orangePastel));
  doc.setDrawColor(...rgb(C.orangeBorder)); doc.setLineWidth(0.6);
  doc.roundedRect(bX, bY, bW, bH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.small - 0.5); doc.setTextColor(...rgb(C.orange));
  doc.text('PROJET', bX + 4, bY + 6);

  let pY = bY + 12;

  // N° projet en gras orange
  if (projet.numero) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.headerText); doc.setTextColor(...rgb(C.orange));
    doc.text('N° ' + projet.numero, bX + 4, pY);
    pY += 5;
  }
  // Nom du projet
  if (projet.nom) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.headerText - 0.5); doc.setTextColor(...rgb(C.textDark));
    const nl = doc.splitTextToSize(projet.nom, bW - 8);
    nl.slice(0, 2).forEach((line, i) => { doc.text(line, bX + 4, pY + i * 4.3); });
    pY += Math.min(nl.length, 2) * 4.3 + 1;
  }
  // Lieu — en bas de la cartouche, préfixe "LIEU:"
  if (projet.lieu) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...rgb(C.orange));
    doc.text('LIEU:', bX + 4, bY + bH - 5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...rgb(C.grayMid));
    const lieuLabel = doc.splitTextToSize(projet.lieu, bW - 18);
    doc.text(lieuLabel[0], bX + 4 + doc.getTextWidth('LIEU:') + 1.5, bY + bH - 5);
  }

  // ── Ligne orange séparation
  const lineY = Math.max(addrY + 13, y + bH) + 2; // +13 pour 3 lignes adresse
  doc.setDrawColor(...rgb(C.orange)); doc.setLineWidth(1.6);
  doc.line(M.l, lineY, W - M.r, lineY);
  y = lineY + 6;

  // ── Titre document (sous la barre)
  if (documentTitle) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h2); doc.setTextColor(...rgb(C.dark));
    const tl = doc.splitTextToSize(documentTitle, W - M.l - M.r);
    doc.text(tl.slice(0, 2), M.l, y);
    y += tl.slice(0, 2).length * (FS.h2 * 0.45) + 3;
  }
  return y + 3;
};

// ─────────────────────────────────────────────────
// H1 — Bloc titre (gris pastel) + badges N° / Rév. + numéro/nom projet intégré
// ─────────────────────────────────────────────────
export const drawH1 = (doc, title, y, { numero = '', revision = '', projetNumero = '', projetNom = '' } = {}) => {
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 30);
  const cleanTitle = stripHtmlInternal(title);
  const showNumero   = !!(numero);
  const showRevision = !!(revision);
  const showProjet   = !!(projetNumero || projetNom);
  const badgeSpacing = 4;

  const estimateBadgeW = (label) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.small);
    return Math.max(doc.getTextWidth(label) + 10, 26);
  };
  // Mathis 07/05c: afficher le numéro tel quel (ODCP-xxx, BT-xxx) sans préfixe N°
  const numLabel  = showNumero ? numero : '';
  const revLabel  = showRevision ? 'Rév. ' + revision : '';
  const numBadgeW = showNumero   ? estimateBadgeW(numLabel)  : 0;
  const revBadgeW = showRevision ? estimateBadgeW(revLabel)  : 0;
  const totalBadgeW = numBadgeW + (showNumero && showRevision ? badgeSpacing : 0) + revBadgeW;

  const cW = W - M.l - M.r;

  // Calcul hauteur dynamique selon présence du projet
  const titleMaxW = totalBadgeW > 0 ? cW - totalBadgeW - 14 : cW - 10;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h1);
  const titleLines = doc.splitTextToSize(cleanTitle, titleMaxW);
  const numTitleLines = Math.min(titleLines.length, 2);

  // Ligne projet sous le titre si présent
  const projetLineH = showProjet ? 7 : 0;
  const boxH = 10 + numTitleLines * (FS.h1 * 0.42) + projetLineH + (showProjet ? 3 : 0);

  doc.setFillColor(...rgb(C.grayPastel));
  doc.setDrawColor(...rgb(C.grayBorder)); doc.setLineWidth(0.4);
  doc.roundedRect(M.l, y, cW, boxH, 3, 3, 'FD');

  // Titre principal
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h1); doc.setTextColor(...rgb(C.grayDark));
  const titleStartY = y + 7;
  titleLines.slice(0, 2).forEach((line, i) => {
    doc.text(line, M.l + 5, titleStartY + i * (FS.h1 * 0.42));
  });

  // Projet : N° + Nom sur la ligne suivante, élégant
  if (showProjet) {
    const projetY = titleStartY + numTitleLines * (FS.h1 * 0.42) + 2;
    // Séparateur fin
    doc.setDrawColor(...rgb(C.borderLight)); doc.setLineWidth(0.2);
    doc.line(M.l + 4, projetY - 1, M.l + cW - 4, projetY - 1);

    let projetText = '';
    if (projetNumero && projetNom) {
      projetText = projetNumero + '  ·  ' + projetNom;
    } else {
      projetText = projetNumero || projetNom;
    }

    // Badge N° projet (orange) suivi du nom en gris
    const numProjetLabel = projetNumero ? projetNumero : '';
    const projetNomLabel = projetNom    ? projetNom    : '';

    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...rgb(C.orange));
    let px = M.l + 5;
    if (numProjetLabel) {
      doc.text(numProjetLabel, px, projetY + 4);
      px += doc.getTextWidth(numProjetLabel) + 3;
      if (projetNomLabel) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...rgb(C.textMedium));
        doc.text('·', px, projetY + 4); px += doc.getTextWidth('·') + 3;
      }
    }
    if (projetNomLabel) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...rgb(C.textMedium));
      const maxNomW = cW - px - totalBadgeW - 10;
      const nomLines = doc.splitTextToSize(projetNomLabel, Math.max(maxNomW, 40));
      doc.text(nomLines[0], px, projetY + 4);
    }
  }

  // Badges N° / Rév. en haut à droite
  const tagH = Math.min(boxH - 6, 10);
  const tagY = y + 3;
  let tagX = W - M.r - 2;
  if (showRevision) {
    tagX -= revBadgeW;
    doc.setFillColor(...rgb(C.grayPastel)); doc.setDrawColor(...rgb(C.grayBorder)); doc.setLineWidth(0.4);
    doc.roundedRect(tagX, tagY, revBadgeW, tagH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.small); doc.setTextColor(...rgb(C.grayMid));
    doc.text(revLabel, tagX + revBadgeW / 2, tagY + tagH * 0.62, { align: 'center' });
    tagX -= badgeSpacing;
  }
  if (showNumero) {
    tagX -= numBadgeW;
    doc.setFillColor(...rgb(C.orangePastel)); doc.setDrawColor(...rgb(C.orangeBorder)); doc.setLineWidth(0.4);
    doc.roundedRect(tagX, tagY, numBadgeW, tagH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.small); doc.setTextColor(...rgb(C.orange));
    doc.text(numLabel, tagX + numBadgeW / 2, tagY + tagH * 0.62, { align: 'center' });
  }

  return y + boxH + 5;
};

// ─────────────────────────────────────────────────
// H2 — Bandeau orange pastel (module)
// ─────────────────────────────────────────────────
export const drawH2 = (doc, title, y) => {
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 16);
  const boxH = 11;
  doc.setFillColor(...rgb(C.orangePastel)); doc.setDrawColor(...rgb(C.orangeBorder)); doc.setLineWidth(0.4);
  doc.roundedRect(M.l, y, W - M.l - M.r, boxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h2); doc.setTextColor(...rgb(C.orange));
  doc.text(stripHtmlInternal(title).toUpperCase(), M.l + 6, y + boxH * 0.73);
  return y + boxH + 5;
};
export const drawModuleBanner = drawH2;

// ─────────────────────────────────────────────────
// H3 — Section gris pastel + accent orange
// ─────────────────────────────────────────────────
export const drawH3 = (doc, title, y) => {
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 16);
  const boxH = 10;
  doc.setFillColor(...rgb(C.grayPastel)); doc.setDrawColor(...rgb(C.grayBorder)); doc.setLineWidth(0.3);
  doc.roundedRect(M.l, y, W - M.l - M.r, boxH, 2, 2, 'FD');
  doc.setFillColor(...rgb(C.orange));
  doc.roundedRect(M.l, y, 3, boxH, 1, 1, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h3); doc.setTextColor(...rgb(C.grayDark));
  doc.text(stripHtmlInternal(title).toUpperCase(), M.l + 7, y + boxH * 0.73);
  return y + boxH + 5;
};
export const drawSectionTitle = drawH3;

// ─────────────────────────────────────────────────
// H4 — Label souligné
// ─────────────────────────────────────────────────
export const drawH4 = (doc, label, y) => {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h4); doc.setTextColor(...rgb(C.textDark));
  const text = stripHtmlInternal(label);
  doc.text(text, M.l, y);
  const tw = doc.getTextWidth(text);
  doc.setDrawColor(...rgb(C.grayBorder)); doc.setLineWidth(0.25);
  doc.line(M.l, y + 1, M.l + tw, y + 1);
  return y + (FS.h4 * 0.5) + 2;
};

// ─────────────────────────────────────────────────
// BANDEAU OBLIGATION ODCP
// Peut être appelé n'importe où (pas obligatoirement après H1)
// ─────────────────────────────────────────────────
export const drawObligationBanner = (doc, y) => {
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 22);
  const bannerH = 18;
  doc.setFillColor(...rgb(C.orangePastel)); doc.setDrawColor(...rgb(C.orangeBorder)); doc.setLineWidth(0.5);
  doc.roundedRect(M.l, y, W - M.l - M.r, bannerH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.small); doc.setTextColor(...rgb(C.orange));
  doc.text('Obligation contractuelle', M.l + 4, y + 5.5);
  const legalText = `Les frais presentes dans le present document n'incluent pas les "frais d'impact" et les frais relies au retard pouvant decouler de cette notification en complement avec d'autres changements au contrat initial, etant donne l'impossibilite de les quantifier actuellement. Construction Interlag se reserve le droit de presenter, le cas echeant, ces frais separement et ulterieurement.`;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.footer); doc.setTextColor(...rgb(C.textDark));
  const textLines = doc.splitTextToSize(legalText, W - M.l - M.r - 8);
  textLines.slice(0, 2).forEach((line, idx) => {
    doc.text(line, M.l + 4, y + 10.5 + idx * 4);
  });
  return y + bannerH + 5;
};

// ─────────────────────────────────────────────────
// DIVIDER
// ─────────────────────────────────────────────────
export const drawSectionDivider = (doc, y) => {
  const W = doc.internal.pageSize.getWidth();
  y = checkPageBreak(doc, y, 8);
  doc.setDrawColor(...rgb(C.borderLight)); doc.setLineWidth(0.2);
  doc.line(M.l, y, W - M.r, y);
  return y + 5;
};

// ─────────────────────────────────────────────────
// FIELD BLOCK — H4 + valeur body
// ─────────────────────────────────────────────────
export const drawFieldBlock = (doc, label, value, y) => {
  const W = doc.internal.pageSize.getWidth();
  const text = stripHtmlInternal(value);
  y = drawH4(doc, label, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.body); doc.setTextColor(...rgb(C.textMedium));
  const lines = doc.splitTextToSize(text || '—', W - M.l - M.r);
  doc.text(lines, M.l, y);
  return y + lines.length * (FS.body * 0.45) + 4;
};

// ─────────────────────────────────────────────────
// INFO GRID — 2 colonnes, labels soulignés
// ─────────────────────────────────────────────────
export const drawInfoGrid = (doc, infos, y) => {
  const W = doc.internal.pageSize.getWidth();
  const cW = (W - M.l - M.r) / 2 - 3;
  const labelH = FS.h4 * 0.52 + 1;
  const valH   = FS.body * 0.52 + 1;
  const rowH   = labelH + valH + 0.5; // Mathis: padding réduit
  const pairs = Math.ceil(infos.length / 2);
  for (let rowIdx = 0; rowIdx < pairs; rowIdx++) {
    y = checkPageBreak(doc, y, rowH + 3);
    for (let col = 0; col < 2; col++) {
      const idx = rowIdx * 2 + col;
      if (idx >= infos.length) break;
      const info = infos[idx];
      const xPos = M.l + col * (cW + 6);
      const label = info.label || '';
      const val   = stripHtmlInternal(info.value || info.val || '') || '—';
      doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.h4); doc.setTextColor(...rgb(C.textDark));
      doc.text(label + ' :', xPos, y);
      const lw = doc.getTextWidth(label + ' :');
      doc.setDrawColor(...rgb(C.grayBorder)); doc.setLineWidth(0.2);
      doc.line(xPos, y + 1, xPos + lw, y + 1);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.body); doc.setTextColor(...rgb(C.textMedium));
      const vl = doc.splitTextToSize(val, cW - 4);
      doc.text(vl.slice(0, 2), xPos, y + labelH + 1);
    }
    y += rowH;
  }
  return y + 3;
};

// ─────────────────────────────────────────────────
// RICH TEXT — parser HTML TipTap (barré désactivé)
// ─────────────────────────────────────────────────
export const drawRichText = (doc, html, startY, { indent = 0 } = {}) => {
  if (!html) return startY;
  const W = doc.internal.pageSize.getWidth();
  let y = startY;
  const decodeEntities = (s) => (s || '').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  const parseColor = (st) => {
    if (!st) return null;
    let m = st.match(/color\s*:\s*#([0-9a-fA-F]{3,6})/);
    if (m) { const h=m[1].length===3?m[1].split('').map(c=>c+c).join(''):m[1]; return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]; }
    m = st.match(/color\s*:\s*rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (m) return [+m[1],+m[2],+m[3]];
    return null;
  };
  const parseAlign = (st) => { if (!st) return 'left'; const m=st.match(/text-align\s*:\s*(left|center|right|justify)/); return m?m[1]:'left'; };
  const parseML = (st) => { if (!st) return 0; const m=st.match(/margin-left\s*:\s*(\d+(?:\.\d+)?)(px|em|rem)/); if (!m) return 0; const v=parseFloat(m[1]),u=m[2]; return u==='px'?Math.round(v/18):Math.round(v*4); };
  const parseInline = (inner) => {
    const segs=[]; const re=/<(\/?)(?:(strong|b|em|i|u|s|strike|del|code|span|mark))([^>]*)>|([^<]+)/gi;
    let bold=false,italic=false,uline=false,strike=false,cstack=[null],m;
    while((m=re.exec(inner))!==null){
      if(m[4]!==undefined){const t=decodeEntities(m[4]);if(t)segs.push({text:t,bold,italic,uline,strike,color:cstack[cstack.length-1]});}
      else{const cl=!!m[1],tag=m[2].toLowerCase(),at=m[3]||'';
        if(!cl){if(tag==='strong'||tag==='b')bold=true;else if(tag==='em'||tag==='i')italic=true;else if(tag==='u')uline=true;else if(tag==='s'||tag==='strike'||tag==='del')strike=false /*disabled*/ /*disabled*/;else if(tag==='mark')cstack.push([234,179,8]);else if(tag==='span'){const sm=at.match(/style="([^"]*)"/);cstack.push(sm?parseColor(sm[1]):null);}}
        else{if(tag==='strong'||tag==='b')bold=false;else if(tag==='em'||tag==='i')italic=false;else if(tag==='u')uline=false;else if(tag==='s'||tag==='strike'||tag==='del')strike=false /*disabled*/;else if(tag==='span'||tag==='mark'){if(cstack.length>1)cstack.pop();}}}
    }
    return segs;
  };
  const drawSegs = (segs, bx, aw, align) => {
    const FS=10,LH=5.5;  // body 10pt harmonisé
    if(!segs.some(s=>s.text.trim()))return;
    const words=[];
    for(const seg of segs){const fs=seg.bold&&seg.italic?'bolditalic':seg.bold?'bold':seg.italic?'italic':'normal';for(const p of seg.text.split(/(\s+)/)){if(p)words.push({text:p,style:fs,color:seg.color,uline:seg.uline,strike:seg.strike});}}
    const buf=[];let cur=[],cw=0;
    for(const w of words){doc.setFont('helvetica',w.style);doc.setFontSize(FS);const ww=doc.getTextWidth(w.text);if(cw+ww>aw+0.5&&cur.length>0){buf.push(cur);cur=[w];cw=ww;}else{cur.push(w);cw+=ww;}}
    if(cur.length)buf.push(cur);
    for(const lw of buf){
      y=checkPageBreak(doc,y,LH+2);
      let tw=0;for(const w of lw){doc.setFont('helvetica',w.style);doc.setFontSize(FS);tw+=doc.getTextWidth(w.text);}
      let cx=align==='center'?bx+(aw-tw)/2:align==='right'?bx+aw-tw:bx;
      for(const w of lw){doc.setFont('helvetica',w.style);doc.setFontSize(FS);doc.setTextColor(...(w.color||rgb(C.textMedium)));doc.text(w.text,cx,y);const ww=doc.getTextWidth(w.text);if(w.uline){doc.setDrawColor(...(w.color||rgb(C.textMedium)));doc.setLineWidth(0.25);doc.line(cx,y+0.9,cx+ww,y+0.9);}/* strike disabled */cx+=ww;}
      y+=LH;
    }
  };
  const procList = (lhtml, ord, xi) => {
    const re=/<li(\s[^>]*)?>([\s\S]*?)<\/li>/gi;let m,idx=1;
    while((m=re.exec(lhtml))!==null){
      y=checkPageBreak(doc,y,8);
      // Nettoyer le contenu du <li> : enlever les <p> imbriqués et les sous-listes
      let li=m[2]||'';
      // Extraire le texte des <p> imbriqués dans le <li>
      li=li.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi,'$1');
      li=li.replace(/<(ul|ol)[\s\S]*?<\/(ul|ol)>/gi,'');
      const bul=ord?idx+++'.':`\u2022`;
      const bx=M.l+indent+xi,tx=bx+(ord?6:5),aw=W-tx-M.r;
      doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(...rgb(C.textMedium));doc.text(bul,bx,y);
      const segs=parseInline(li);
      if(segs.some(s=>s.text.trim()))drawSegs(segs,tx,aw,'left');
      else{const t=decodeEntities(li.replace(/<[^>]+>/g,'')).trim();if(t){doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(...rgb(C.textMedium));const ls=doc.splitTextToSize(t,aw);ls.forEach(l=>{doc.text(l,tx,y);y+=5;});}}
      y+=1;
    }
  };
  const parseBlocks = (s) => {
    const blocks=[],re=/<(p|h[1-4]|ul|ol|blockquote|pre|hr|br)(\s[^>]*)?>([\s\S]*?)<\/\1>|<(hr|br)(\s[^>]*)?\/?>/gi;
    let last=0,m;
    while((m=re.exec(s))!==null){const bef=s.slice(last,m.index).replace(/<[^>]+>/g,'').trim();if(bef)blocks.push({type:'p',inner:bef,attrs:''});last=m.index+m[0].length;blocks.push({type:(m[1]||m[4]||'p').toLowerCase(),inner:m[3]||'',attrs:m[2]||m[5]||''});}
    const aft=s.slice(last).replace(/<br\s*\/?>/gi,'').replace(/<[^>]+>/g,'').trim();if(aft)blocks.push({type:'p',inner:aft,attrs:''});
    if(!blocks.length)blocks.push({type:'p',inner:s,attrs:''});
    return blocks;
  };
  for(const {type,inner,attrs} of parseBlocks(html)){
    const sa=(attrs||'').match(/style="([^"]*)"/)?.[1]||'';const al=parseAlign(sa);const ml=parseML(sa);const bx=M.l+indent+ml*3.5;const aw=W-bx-M.r;
    y=checkPageBreak(doc,y,8);
    if(type==='hr'){doc.setDrawColor(...rgb(C.borderLight));doc.setLineWidth(0.4);doc.line(M.l,y,W-M.r,y);y+=5;continue;}
    if(type==='br'){y+=3;continue;}
    if(type==='h1'){const t=decodeEntities(inner.replace(/<[^>]+>/g,''));doc.setFont('helvetica','bold');doc.setFontSize(16);doc.setTextColor(...rgb(C.dark));doc.splitTextToSize(t,aw).forEach(l=>{y=checkPageBreak(doc,y,8);doc.text(l,bx,y);y+=8;});y+=2;continue;}
    if(type==='h2'){const t=decodeEntities(inner.replace(/<[^>]+>/g,''));doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(...rgb(C.dark));doc.splitTextToSize(t,aw).forEach(l=>{y=checkPageBreak(doc,y,7);doc.text(l,bx,y);y+=7;});y+=2;continue;}
    if(type==='h3'||type==='h4'){const t=decodeEntities(inner.replace(/<[^>]+>/g,''));doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(...rgb(C.textDark));doc.splitTextToSize(t,aw).forEach(l=>{y=checkPageBreak(doc,y,7);doc.text(l,bx,y);y+=7;});y+=1;continue;}
    if(type==='blockquote'){const t=decodeEntities(inner.replace(/<[^>]+>/g,''));doc.setFont('helvetica','italic');doc.setFontSize(9);doc.setTextColor(...rgb(C.textMedium));doc.splitTextToSize(t,aw-5).forEach(l=>{y=checkPageBreak(doc,y,5.5);doc.text(l,bx+5,y);y+=5;});y+=2;continue;}
    if(type==='pre'){const t=decodeEntities(inner.replace(/<[^>]+>/g,''));doc.setFont('courier','normal');doc.setFontSize(8);doc.setTextColor(...rgb(C.textMedium));doc.splitTextToSize(t,aw).forEach(l=>{y=checkPageBreak(doc,y,5);doc.text(l,bx,y);y+=4.5;});y+=2;continue;}
    if(type==='ul'||type==='ol'){procList(inner,type==='ol',ml*3.5);y+=2;continue;}
    const empty=inner.replace(/<[^>]+>/g,'').replace(/&nbsp;/g,'').trim()==='';
    if(empty){y+=3;continue;}
    const segs=parseInline(inner);
    if(segs.some(s=>s.text.trim()))drawSegs(segs,bx,aw,al);
    y+=1;
  }
  doc.setTextColor(...rgb(C.textMedium));doc.setFont('helvetica','normal');doc.setFontSize(10);
  return y+2;
};

// ─────────────────────────────────────────────────
// TABLE (header sombre arrondi, totaux orange pastel)
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// TABLE — headers + rows + totals
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// TABLE
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// TABLE
// ─────────────────────────────────────────────────
export const drawTable = (doc, { headers=[], rows=[], totals=[], startY }) => {
  const W=doc.internal.pageSize.getWidth();const tW=W-M.l-M.r;
  const scale=tW/headers.reduce((s,h)=>s+(h.width||20),0);
  const rH=8;let y=startY;
  y=checkPageBreak(doc,y,rH*2+6);
  // Header
  doc.setFillColor(...rgb(C.grayDark));
  doc.roundedRect(M.l,y,tW,rH,2,2,'F');
  let xp=M.l;
  headers.forEach(h=>{const cw=h.width*scale;doc.setFontSize(8.5);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);h.align==='right'?doc.text(h.label,xp+cw-1.5,y+5,{align:'right'}):h.align==='center'?doc.text(h.label,xp+cw/2,y+5,{align:'center'}):doc.text(h.label,xp+2.5,y+5);xp+=cw;});
  y+=rH;
  // Rows
  rows.forEach((row,ri)=>{
    y=checkPageBreak(doc,y,rH+2);
    if(ri%2===1){doc.setFillColor(...rgb(C.bgAlt));doc.rect(M.l,y,tW,rH,'F');}
    doc.setDrawColor(...rgb(C.borderLight));doc.setLineWidth(0.15);doc.rect(M.l,y,tW,rH,'S');
    xp=M.l;
    row.forEach((cell,ci)=>{const h=headers[ci]||{};const cw=(h.width||20)*scale;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(...rgb(C.textDark));const txt=String(cell??'\u2014');h.align==='right'?doc.text(doc.splitTextToSize(txt,cw-3)[0]||'',xp+cw-1.5,y+5,{align:'right'}):h.align==='center'?doc.text(doc.splitTextToSize(txt,cw-2)[0]||'',xp+cw/2,y+5,{align:'center'}):doc.text(doc.splitTextToSize(txt,cw-3)[0]||'',xp+2.5,y+5);xp+=cw;});
    y+=rH;
  });
  // Totaux orange pastel
  if(totals.length>0){y+=2;totals.forEach(tot=>{y=checkPageBreak(doc,y,10);doc.setFillColor(...rgb(C.orangePastel));doc.setDrawColor(...rgb(C.orangeBorder));doc.setLineWidth(0.4);doc.roundedRect(M.l,y,tW,8,2,2,'FD');doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.setTextColor(...rgb(C.orange));doc.text(tot.label||'',M.l+4,y+5.5);doc.text(String(tot.value||''),W-M.r-3,y+5.5,{align:'right'});y+=10;});}
  return y+4;
};

// ─────────────────────────────────────────────────
// PHOTO GRID
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// PHOTO GRID — grille 2 colonnes
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// PHOTO GRID
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// PHOTO GRID
// ─────────────────────────────────────────────────
export const drawPhotoGrid = async (doc, photos, startY) => {
  if(!photos||photos.length===0)return startY;
  const W=doc.internal.pageSize.getWidth();const cols=3,gap=4,imgW=(W-M.l-M.r-gap*(cols-1))/cols,imgH=45;
  let y=startY,col=0;
  for(const photo of photos){
    const url=typeof photo==='string'?photo:(photo.url||photo.uri||'');
    const name=typeof photo==='object'?(photo.name||photo.filename||''):'';
    if(!url)continue;
    y=checkPageBreak(doc,y,imgH+12);const x=M.l+col*(imgW+gap);
    try{
      const b64=await fetch(url).then(r=>r.blob()).then(b=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(b);}));
      const ext=(url.split('.').pop().split('?')[0]||'png').toUpperCase().replace('JPG','JPEG');
      doc.setDrawColor(...rgb(C.borderLight));doc.setLineWidth(0.3);doc.roundedRect(x,y,imgW,imgH,2,2,'S');
      doc.addImage(b64,ext.includes('PNG')?'PNG':'JPEG',x+1,y+1,imgW-2,imgH-2);
    }catch{doc.setFillColor(...rgb(C.bgAlt));doc.roundedRect(x,y,imgW,imgH,2,2,'F');doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...rgb(C.textLight));doc.text('Image non disponible',x+imgW/2,y+imgH/2,{align:'center'});}
    if(name){doc.setFont('helvetica','italic');doc.setFontSize(6.5);doc.setTextColor(...rgb(C.textLight));doc.text(name.slice(0,35),x,y+imgH+4);}
    col++;if(col>=cols){col=0;y+=imgH+(name?10:6);}
  }
  if(col>0)y+=imgH+8;return y;
};

// ─────────────────────────────────────────────────
// SIGNATURE BLOCK — image visible si signée, placeholder sinon
// ─────────────────────────────────────────────────
export const drawSignatureBlock = (doc, signatures, startY) => {
  if(!signatures||signatures.length===0)return startY;
  const W=doc.internal.pageSize.getWidth();
  // Dimensionnement : 2 colonnes, hauteur suffisante pour l'image
  const cols=2;
  const gap=6;
  const sigW=(W-M.l-M.r-(cols-1)*gap)/cols; // ~86mm sur letter
  const headerH=34;   // Nath 08/05: élargi pour nom+role+entreprise+email+adresse
  const imgAreaH=32;  // Mathis 07/05: zone image agrandie pour lisibilité signature
  const footerH=10;   // date + hash
  const boxH=headerH+imgAreaH+footerH;

  let y=startY,col=0,x=M.l;

  signatures.forEach(sig=>{
    y=checkPageBreak(doc,y,boxH+8);
    const bx=M.l+col*(sigW+gap);

    const name      = sig.personne||sig.nom||sig.name||'Signataire';
    const role      = sig.role||sig.fonction||'';
    const entreprise= sig.entreprise||'';
    const email     = sig.email||'';
    const adresse   = sig.adresse||'';
    const hash   = sig.signature_hash||'';
    const isSigned = !!(sig.signed_at||sig.image||sig.signature);
    const date   = sig.signed_at?formatDateFR(sig.signed_at):(sig.date?formatDateFR(sig.date):'');
    const imgData= sig.image||sig.signature||sig.data||'';

    // ── Fond de la carte
    if(isSigned){
      doc.setFillColor(240,253,244); // vert très léger
    } else {
      doc.setFillColor(250,251,252);
    }
    doc.setDrawColor(...rgb(isSigned?'#86EFAC':C.grayBorder));
    doc.setLineWidth(0.4);
    doc.roundedRect(bx,y,sigW,boxH,3,3,'FD');

    // ── Badge "SIGNÉ" ou "EN ATTENTE"
    if(isSigned){
      doc.setFillColor(...rgb('#16A34A'));
      doc.roundedRect(bx+sigW-26,y+3,24,6,2,2,'F');
      doc.setFont('helvetica','bold');doc.setFontSize(6);doc.setTextColor(255,255,255);
      doc.text('SIGNÉ',bx+sigW-14,y+7,{align:'center'});
    } else {
      doc.setFillColor(...rgb(C.grayBorder));
      doc.roundedRect(bx+sigW-30,y+3,28,6,2,2,'F');
      doc.setFont('helvetica','bold');doc.setFontSize(6);doc.setTextColor(...rgb(C.textMedium));
      doc.text('EN ATTENTE',bx+sigW-16,y+7,{align:'center'});
    }

    // ── Nom (ligne 1)
    doc.setFont('helvetica','bold');doc.setFontSize(9.5);doc.setTextColor(...rgb(C.textDark));
    doc.text(doc.splitTextToSize(name,sigW-34)[0],bx+4,y+7);

    // ── Rôle (ligne 2)
    if(role){
      doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...rgb(C.textMedium));
      doc.text(doc.splitTextToSize(role,sigW-10)[0],bx+4,y+13);
    }

    // ── Entreprise (ligne 3)
    if(entreprise){
      doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(...rgb(C.textMedium));
      doc.text(doc.splitTextToSize(entreprise,sigW-10)[0],bx+4,y+19);
    }

    // ── Email (ligne 4)
    if(email){
      doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(...rgb(C.textMedium));
      doc.text(doc.splitTextToSize(email,sigW-10)[0],bx+4,y+25);
    }

    // ── Adresse (ligne 5) — sur 1 ligne
    if(adresse){
      doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...rgb(C.textMedium));
      const adrLines=doc.splitTextToSize(adresse,sigW-10);
      doc.text(adrLines[0],bx+4,y+31);
    }

    // ── Zone image signature
    const imgZoneY=y+headerH;
    const imgZoneH=imgAreaH;
    // Fond blanc pour la zone image
    doc.setFillColor(255,255,255);
    doc.setDrawColor(...rgb(C.borderLight));doc.setLineWidth(0.2);
    doc.rect(bx+2,imgZoneY,sigW-4,imgZoneH,'FD');

    if(imgData&&imgData.startsWith('data:image')){
      // Détecter format
      const fmt=imgData.startsWith('data:image/jpeg')||imgData.startsWith('data:image/jpg')?'JPEG':'PNG';
      try{
        // Centrer verticalement + conserver ratio
        const imgW=sigW-8; const imgH=imgZoneH-4;
        doc.addImage(imgData,fmt,bx+4,imgZoneY+2,imgW,imgH);
      }catch{
        try{
          const imgW=sigW-8; const imgH=imgZoneH-4;
          doc.addImage(imgData,fmt==='PNG'?'JPEG':'PNG',bx+4,imgZoneY+2,imgW,imgH);
        }catch{
          doc.setFont('helvetica','italic');doc.setFontSize(7.5);doc.setTextColor(...rgb(C.textLight));
          doc.text('Signature',bx+sigW/2,imgZoneY+imgZoneH/2,{align:'center'});
        }
      }
    } else {
      // Pas encore signé — ligne de signature
      doc.setDrawColor(...rgb(C.grayBorder));doc.setLineWidth(0.5);
      doc.line(bx+6,imgZoneY+imgZoneH-5,bx+sigW-6,imgZoneY+imgZoneH-5);
      doc.setFont('helvetica','italic');doc.setFontSize(7);doc.setTextColor(...rgb(C.textLight));
      doc.text('Signature',bx+sigW/2,imgZoneY+imgZoneH/2-1,{align:'center'});
    }

    // ── Pied : date + hash tronqué
    const footY=y+headerH+imgAreaH;
    if(date){
      doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...rgb(C.textMedium));
      doc.text('Date : ',bx+4,footY+5);
      doc.setFont('helvetica','normal');
      doc.text(date,bx+4+doc.getTextWidth('Date : '),footY+5);
    }
    if(hash){
      doc.setFont('helvetica','normal');doc.setFontSize(5.5);doc.setTextColor(...rgb(C.textLight));
      doc.text('Réf : '+hash.slice(0,16)+'…',bx+4,footY+9);
    }

    col++;
    if(col>=cols){col=0;x=M.l;y+=boxH+6;}
  });
  if(col>0)y+=boxH+6;
  return y;
};

// ─────────────────────────────────────────────────
// HEADERS/FOOTERS — toutes les pages
// Footer: texte légal | N/Total | date — PAS d'adresse
// footerLabel: label optionnel avant le texte légal (ex: "Obligation")
// ─────────────────────────────────────────────────
export const applyHeadersFooters = (doc, { footerLabel = 'Obligation' } = {}) => {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const total = doc.getNumberOfPages();

  // Texte légal complet
  const conf = 'Ce document peut contenir des renseignements confidentiels. Toute diffusion non autorisée est interdite.';

  for (let i = 1; i <= total; i++) {
    doc.setPage(i);

    // Ligne orange séparatrice
    doc.setDrawColor(...rgb(C.orange)); doc.setLineWidth(0.8);
    doc.line(M.l, H - M.bot + 2, W - M.r, H - M.bot + 2);

    const bannerH = 16; // Hauteur augmentée pour 2 lignes
    const bannerX = M.l;
    const bannerY = H - M.bot + 4;
    const bannerW = W - M.l - M.r;

    // Fond bannière
    doc.setFillColor(...rgb(C.orangePastel)); doc.setDrawColor(...rgb(C.orangeBorder)); doc.setLineWidth(0.35);
    doc.roundedRect(bannerX, bannerY, bannerW, bannerH, 1.5, 1.5, 'FD');

    // ── LIGNE 1 : [Obligation] texte conf ... [N / Total]
    const lbl = footerLabel || 'Obligation';
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.footer); doc.setTextColor(...rgb(C.orange));
    doc.text(lbl, bannerX + 3.5, bannerY + 5.5);
    const lblW = doc.getTextWidth(lbl);

    // Numéro de page — droite
    const pageStr = String(i) + ' / ' + String(total);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS.footer); doc.setTextColor(...rgb(C.textMedium));
    doc.text(pageStr, W - M.r - 2, bannerY + 5.5, { align: 'right' });
    const pageStrW = doc.getTextWidth(pageStr);

    // Texte conf — entre label et numéro de page sur la ligne 1
    const confMaxW = bannerW - lblW - 8 - pageStrW - 4;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.footer - 0.5); doc.setTextColor(...rgb(C.textLight));
    const confLines = doc.splitTextToSize(conf, confMaxW);
    doc.text(confLines[0], bannerX + lblW + 5, bannerY + 5.5);

    // ── LIGNE 2 : suite texte si débordement + [date | INTERLAG] à droite
    doc.setFont('helvetica', 'normal'); doc.setFontSize(FS.footer - 0.5); doc.setTextColor(...rgb(C.textLight));
    if (confLines.length > 1) {
      doc.text(confLines[1], bannerX + lblW + 5, bannerY + 11.5);
    }
    // Date + INTERLAG toujours à droite ligne 2
    doc.setTextColor(...rgb(C.textMedium));
    doc.text(formatDateFR(new Date().toISOString().slice(0, 10)) + '  |  INTERLAG', W - M.r - 2, bannerY + 11.5, { align: 'right' });
  }
};