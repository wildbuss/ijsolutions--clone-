/**
 * lib/pdfExport.js — Export PDF Projet avec style Interlag unifié
 */
import {
  newDoc, loadLogo, addHeader, addAllFooters, checkPage,
  docTitle, sectionTitle, infoGrid, statsBar, textBlock,
  CONTENT_START, MARGIN, PAGE_W, C,
} from './pdf/pdfCore';

export async function exportProjetPDF(projet, counts = {}) {
  const doc = newDoc();
  doc.__logo         = await loadLogo();
  doc.__projetNom    = projet.name    || '';
  doc.__numeroProjet = projet.numero  || '';
  doc.__docTitle     = `Fiche de projet — ${projet.name || ''}`;

  addHeader(doc);
  let y = CONTENT_START;

  y = docTitle(doc, `Fiche de projet — ${projet.name || ''}`, y);

  // Barre de stats modules
  const statItems = [
    { label: 'Livrables',       value: counts.livrables ?? 0, color: C.ORANGE },
    { label: 'ODCP',            value: counts.odcp      ?? 0, color: C.BLUE   },
    { label: 'Bons de travail', value: counts.bt        ?? 0, color: C.GREEN  },
    { label: 'Réunions',        value: counts.reunions  ?? 0, color: C.PURPLE },
  ];
  y = statsBar(doc, statItems, y);
  y += 4;

  // Informations générales
  y = sectionTitle(doc, 'Informations générales', y);
  y = infoGrid(doc, [
    { label: 'Nom du projet',  value: projet.name        || '—' },
    { label: 'Numéro',        value: projet.numero       || '—' },
    { label: 'Client',        value: projet.client       || '—' },
    { label: 'Responsable',   value: projet.responsable  || '—' },
    { label: 'Statut',        value: projet.statut       || '—' },
    { label: 'Date de début', value: projet.date_debut   || '—' },
    { label: 'Date de fin',   value: projet.date_fin     || '—' },
    ...(projet.adresse ? [{ label: 'Adresse', value: projet.adresse, fullWidth: true }] : []),
  ], y);
  y += 4;

  if (projet.description) {
    y = sectionTitle(doc, 'Description', y);
    y = textBlock(doc, projet.description, y);
  }

  addAllFooters(doc);
  doc.save(`Projet-${projet.numero || projet.name?.replace(/\s+/g, '_') || 'export'}.pdf`);
}

export async function exportProjetsPDF(projets) {
  const doc = newDoc();
  doc.__logo         = await loadLogo();
  doc.__projetNom    = '';
  doc.__numeroProjet = '';
  doc.__docTitle     = 'Liste des projets';

  addHeader(doc);
  let y = CONTENT_START;

  y = docTitle(doc, 'Liste des projets', y);

  for (const projet of projets) {
    y = checkPage(doc, y, 30);
    y = sectionTitle(doc, projet.name || '—', y);
    y = infoGrid(doc, [
      { label: 'Numéro',    value: projet.numero    || '—' },
      { label: 'Client',    value: projet.client    || '—' },
      { label: 'Statut',    value: projet.statut    || '—' },
      { label: 'Début',     value: projet.date_debut|| '—' },
      { label: 'Fin',       value: projet.date_fin  || '—' },
    ], y);
    y += 2;
  }

  addAllFooters(doc);
  doc.save(`Projets-${new Date().toISOString().slice(0, 10)}.pdf`);
}