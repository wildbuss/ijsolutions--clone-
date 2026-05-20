/**
 * sanitizeForm — nettoyage universel du payload avant save
 * Utilisé par tous les modules (BT, Incident, Observation, Inspection, Reunion, Livrable, ODCP)
 *
 * Règles:
 * - Supprimer les champs undefined
 * - Préserver les tableaux et objets JSON (signatures, lignes, etc.)
 * - Préserver explicitement signatures_securisees
 * - Nettoyer les strings vides OK (laisser en DB)
 */
export function sanitizeForm(form) {
  if (!form || typeof form !== 'object') return form;
  const result = {};
  for (const [key, value] of Object.entries(form)) {
    // Ne jamais supprimer signatures_securisees même si tableau vide
    if (key === 'signatures_securisees') {
      result[key] = Array.isArray(value) ? value : [];
      continue;
    }
    // Supprimer undefined seulement
    if (value === undefined) continue;
    result[key] = value;
  }
  return result;
}
