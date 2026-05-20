import {
  newDoc, loadLogo, addHeader, addAllFooters, checkPage,
  docTitle, sectionTitle, infoGrid, statsBar, table, textBlock,
  CONTENT_START, MARGIN, PAGE_W, CONTENT_W, C,
} from './pdf/pdfCore';

const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

export async function exportRapportCompletPDF({ projet, odcps = [], bts = [], reunions = [], livrables = [], budget = null }) {
  const doc = newDoc();
  doc.__logo         = await loadLogo();
  doc.__projetNom    = projet?.name   || '';
  doc.__numeroProjet = projet?.numero || '';
  doc.__docTitle     = `Rapport complet — ${projet?.name || ''}`;

  addHeader(doc);
  let y = CONTENT_START;

  y = docTitle(doc, `Rapport complet — ${projet?.name || ''}`, y);

  // ── Informations projet ──
  y = sectionTitle(doc, '1. Informations du projet', y);
  y = infoGrid(doc, [
    { label: 'Nom',        value: projet?.name        || '—' },
    { label: 'Numéro',    value: projet?.numero       || '—' },
    { label: 'Client',    value: projet?.client       || '—' },
    { label: 'Responsable', value: projet?.responsable || '—' },
    { label: 'Statut',    value: projet?.statut       || '—' },
    { label: 'Début',     value: projet?.date_debut   || '—' },
    { label: 'Fin',       value: projet?.date_fin     || '—' },
    ...(projet?.adresse ? [{ label: 'Adresse', value: projet.adresse, fullWidth: true }] : []),
  ], y);
  y += 4;

  // ── Synthèse financière ──
  const budgetInitial = budget?.budget_initial || 0;
  const montantODCP = odcps.filter(o => o.statut === 'approuve').reduce((s, o) => s + (o.montant_total || 0), 0);
  const montantBT = bts.reduce((s, b) => s + (b.montant_total || 0), 0);
  const totalEngage = montantODCP + montantBT;
  const reste = budgetInitial - totalEngage;

  y = checkPage(doc, y, 30);
  y = sectionTitle(doc, '2. Synthèse financière', y);
  y = statsBar(doc, [
    { label: 'Budget initial',   value: fmt(budgetInitial), color: C.ORANGE },
    { label: 'ODCP approuvés',   value: fmt(montantODCP),   color: C.BLUE   },
    { label: 'Bons de travail',  value: fmt(montantBT),     color: C.GREEN  },
    { label: 'Reste disponible', value: fmt(reste),         color: reste >= 0 ? C.GREEN : C.RED },
  ], y);
  y += 6;

  // ── ODCP ──
  y = checkPage(doc, y, 20);
  y = sectionTitle(doc, '3. Ordres de changement potentiel (ODCP)', y);
  if (odcps.length > 0) {
    y = table(doc,
      ['Numéro', 'Titre', 'Statut', 'Montant'],
      odcps.map(o => [o.numero || '—', o.titre || '—', o.statut || '—', fmt(o.montant_total)]),
      y, [25, 95, 38, 30]);
  } else {
    doc.setFontSize(8); doc.setTextColor(...C.GRAY); doc.text('Aucun ODCP.', MARGIN, y); y += 8;
  }
  y += 4;

  // ── BT ──
  y = checkPage(doc, y, 20);
  y = sectionTitle(doc, '4. Bons de travail', y);
  if (bts.length > 0) {
    y = table(doc,
      ['Numéro', 'Titre', 'Date', 'Statut', 'Montant'],
      bts.map(b => [b.numero || '—', b.titre || '—', b.date_travaux || '—', b.statut || '—', fmt(b.montant_total)]),
      y, [22, 75, 22, 30, 30]);
  } else {
    doc.setFontSize(8); doc.setTextColor(...C.GRAY); doc.text('Aucun BT.', MARGIN, y); y += 8;
  }
  y += 4;

  // ── Livrables ──
  y = checkPage(doc, y, 20);
  y = sectionTitle(doc, '5. Livrables', y);
  if (livrables.length > 0) {
    y = table(doc,
      ['Numéro', 'Titre', 'Type', 'Statut', 'Échéance'],
      livrables.map(l => [l.numero || '—', l.titre || '—', l.type_livrable || '—', l.statut || '—', l.date_echeance || '—']),
      y, [22, 75, 22, 30, 30]);
  } else {
    doc.setFontSize(8); doc.setTextColor(...C.GRAY); doc.text('Aucun livrable.', MARGIN, y); y += 8;
  }
  y += 4;

  // ── Réunions ──
  y = checkPage(doc, y, 20);
  y = sectionTitle(doc, '6. Réunions de chantier', y);
  if (reunions.length > 0) {
    y = table(doc,
      ['Numéro', 'Titre', 'Date/Heure', 'Lieu', 'Statut'],
      reunions.map(r => [
        r.numero || '—',
        r.titre || '—',
        r.date_heure ? new Date(r.date_heure).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }) : '—',
        r.lieu || '—',
        r.statut || '—',
      ]),
      y, [22, 65, 35, 35, 25]);
  } else {
    doc.setFontSize(8); doc.setTextColor(...C.GRAY); doc.text('Aucune réunion.', MARGIN, y); y += 8;
  }

  addAllFooters(doc);
  doc.save(`Rapport_${(projet?.name || 'projet').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
}