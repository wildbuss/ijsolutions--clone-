/**
 * Hook pour accéder aux paramètres d'administration
 * Utilisé pour contrôler les comportements sensibles dans toute l'app
 */
export function useAdminSettings() {
  const settings = localStorage.getItem('adminSettings');
  const parsed = settings ? JSON.parse(settings) : {};
  
  return {
    allowDeleteSignedDocuments: parsed.allow_delete_signed_documents === true,
  };
}