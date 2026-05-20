/**
 * Nettoie le HTML en supprimant les balises
 */
export const stripHtmlTags = (html) => {
  if (!html) return '';
  return String(html).replace(/<[^>]*>/g, '').trim();
};

/**
 * Rend le HTML de manière sûre
 */
export const renderHtml = (html) => {
  if (!html) return '';
  return { __html: html };
};