import { base44 } from '@/api/base44Client';

/**
 * Upload PDF vers Azure Blob Storage via la fonction backend Base44.
 * Retourne l'URL publique Azure, ou null si échec.
 */
export async function uploadPDFToAzure(doc, filename, options = {}) {
  const pdfBlob = doc.output('blob');
  const arrayBuffer = await pdfBlob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const base64Data = btoa(binary);

  const res = await base44.functions.invoke('uploadToAzureBlob', {
    base64Data,
    filename,
    contentType: 'application/pdf',
    folder: options?.folder || 'pdfs',
  });

  return res?.data?.url || res?.url || null;
}

/**
 * Sauvegarde PDF:
 *  1. Génère blob URL temporaire pour affichage immédiat
 *  2. Tente upload Azure pour URL permanente
 *  3. Met à jour pdf_url en DB si Azure réussit
 *  4. Retourne toujours une URL (Azure ou blob) → viewer peut s'ouvrir
 */
export async function savePDFToDatabase(doc, filename, Entity, recordId, folder = 'pdfs', options = {}) {
  if (!doc) throw new Error('doc jsPDF est null');

  const pdfBlob = doc.output('blob');
  // Blob URL pour affichage immédiat (valide pendant la session)
  const blobUrl = URL.createObjectURL(pdfBlob);

  let azureUrl = null;

  // Tenter l'upload Azure (optionnel - ne bloque pas le viewer)
  try {
    azureUrl = await uploadPDFToAzure(doc, filename, { folder });
  } catch (e) {
    console.warn('[savePDF] Azure upload failed (viewer utilisera blob URL):', e?.message || e);
  }

  // Sauvegarder l'URL permanente en DB si disponible
  if (azureUrl && Entity && recordId) {
    try {
      await Entity.update(recordId, { pdf_url: azureUrl });
    } catch (e) {
      console.warn('[savePDF] DB update failed:', e?.message || e);
    }
  }

  // Télécharger localement si demandé
  if (!options.noDownload) {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Libérer blob URL après 20 minutes
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1200000);

  // TOUJOURS retourner une URL utilisable (Azure si dispo, sinon blob)
  return azureUrl || blobUrl;
}

/**
 * Génère un blob PDF à partir d'un doc jsPDF pour envoi email.
 * Retourne { blob, blobUrl, base64 }
 */
export function docToBlob(doc) {
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1200000);
  return { blob, blobUrl };
}

/**
 * Upload un blob PDF vers Base44 storage public pour email.
 * Retourne l'URL publique.
 */
export async function uploadBlobForEmail(blob, filename) {
  const file = new File([blob], filename, { type: 'application/pdf' });
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  return file_url;
}

/**
 * Composant modale de prévisualisation PDF (legacy — préférer InAppPdfViewer)
 */
export function PDFPreviewModal({ url, filename, isOpen, onClose }) {
  if (!isOpen || !url) return null;
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-xl w-full max-w-5xl h-[90vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-border shrink-0">
          <h3 className="font-semibold text-foreground">Aperçu du document</h3>
          <div className="flex gap-2">
            <a href={url} download={filename} className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors" onClick={e => e.stopPropagation()}>
              ⬇ Télécharger
            </a>
            <button onClick={onClose} className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-muted transition-colors">✕ Fermer</button>
          </div>
        </div>
        <div className="flex-1 overflow-hidden p-2 bg-muted/30">
          <iframe src={`${url}#toolbar=1&view=FitH`} className="w-full h-full rounded border-0" title="Aperçu PDF" />
        </div>
      </div>
    </div>
  );
}
