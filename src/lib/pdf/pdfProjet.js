/**
 * lib/pdf/pdfProjet.js — Fiche projet avec style Interlag unifié (pdfCore)
 */
import {
  newDoc, loadLogo, addHeader, addAllFooters, checkPage,
  docTitle, sectionTitle, infoGrid, statsBar, textBlock,
  CONTENT_START, C,
} from './pdfCore';

export async function exportProjetPDF(projet, stats = {}) {
  const doc = newDoc();
  doc.__logo         = await loadLogo();
  doc.__projetNom    = projet.name   || '';
  doc.__numeroProjet = projet.numero || '';
  doc.__docTitle     = `Fiche de projet — ${projet.name || ''}`;

  addHeader(doc);
  let y = CONTENT_START;

  y = docTitle(doc, `Fiche de projet — ${projet.name || ''}`, y);

  // Barre stats modules
  const livrables = stats.livrables?.total ?? stats.livrables ?? 0;
  const odcp      = stats.odcp?.total      ?? stats.odcp      ?? 0;
  const bt        = stats.bt?.total        ?? stats.bt        ?? 0;
  const reunions  = stats.reunions?.total  ?? stats.reunions  ?? 0;

  y = statsBar(doc, [
    { label: 'Livrables',       value: livrables, color: C.ORANGE },
    { label: 'ODCP',            value: odcp,      color: C.BLUE   },
    { label: 'Bons de travail', value: bt,        color: C.GREEN  },
    { label: 'Réunions',        value: reunions,  color: C.PURPLE },
  ], y);
  y += 4;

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