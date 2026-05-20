import { base44 } from '@/api/base44Client';

/**
 * Enregistre une entrée dans l'historique des modifications.
 * Appelable depuis n'importe quel module.
 *
 * @param {object} params
 * @param {string} params.document_type  - 'ODCP' | 'BonTravail' | 'Reunion' | 'Livrable' | 'StockChantier' | 'Projet'
 * @param {string} params.document_id
 * @param {string} params.document_titre
 * @param {string} [params.document_numero]
 * @param {string} params.action         - 'creation' | 'modification' | 'suppression' | 'statut_change' | 'approbation' | 'refus'
 * @param {string} [params.ancien_statut]
 * @param {string} [params.nouveau_statut]
 * @param {string} [params.projet_id]
 * @param {string} [params.projet_nom]
 * @param {string} [params.effectue_par]
 * @param {string} [params.details]
 */
export async function logHistorique(params) {
  try {
    await base44.entities.HistoriqueModification.create({
      document_type: params.document_type,
      document_id: String(params.document_id),
      document_titre: params.document_titre || '',
      document_numero: params.document_numero || '',
      action: params.action,
      ancien_statut: params.ancien_statut || '',
      nouveau_statut: params.nouveau_statut || '',
      projet_id: params.projet_id || '',
      projet_nom: params.projet_nom || '',
      effectue_par: params.effectue_par || '',
      details: params.details || '',
    });
  } catch (e) {
    // Non-bloquant : l'historique ne doit jamais bloquer l'opération principale
    console.warn('logHistorique error:', e);
  }
}