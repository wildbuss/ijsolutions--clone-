import {
  newDoc, loadLogo, addHeader, addAllFooters, checkPage,
  docTitle, sectionTitle, statsBar, table,
  CONTENT_START, MARGIN, PAGE_W, CONTENT_W, C,
} from './pdf/pdfCore';

const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

export async function exportFinancierPDF(projets, totaux = {}) {
  const doc = newDoc();
  doc.__logo         = await loadLogo();
  doc.__projetNom    = '';
  doc.__numeroProjet = '';
  doc.__docTitle     = 'Tableau de bord financier';

  addHeader(doc);
  let y = CONTENT_START;

  y = docTitle(doc, 'Tableau de bord financier', y);

  // KPIs
  y = statsBar(doc, [
    { label: 'Budget total',    value: fmt(totaux.totalBudget || 0), color: C.ORANGE },
    { label: 'Total engagé',    value: fmt(totaux.totalEngage || 0), color: C.BLUE },
    { label: 'ODCP approuvés',  value: fmt(totaux.totalODCP   || 0), color: C.AMBER },
    { label: 'Bons de travail', value: fmt(totaux.totalBT     || 0), color: C.GREEN },
  ], y);
  y += 6;

  // Tableau détail projets
  y = sectionTitle(doc, 'Détail par projet', y);
  y = table(
    doc,
    ['Projet', 'Numéro', 'Budget initial', 'ODCP', 'BT', 'Total engagé', 'Reste', '% Util.'],
    projets.map(p => [
      p.name || '—',
      p.numero || '—',
      fmt(p.budgetInitial),
      fmt(p.montantODCP),
      fmt(p.montantBT),
      fmt(p.totalEngage),
      fmt(p.resteDisponible),
      `${p.pctUtilise || 0}%`,
    ]),
    y,
    [42, 18, 26, 24, 24, 26, 24, 18],
  );

  addAllFooters(doc);
  doc.save(`Rapport_Financier_${new Date().toISOString().slice(0, 10)}.pdf`);
}