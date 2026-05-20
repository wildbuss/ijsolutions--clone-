/**
 * Universal Icon Action Handlers
 * handleViewPdf / handleDownloadPdf / handleEditForm
 */
import { openPdfInTab, downloadPdf, buildPdfFilename } from './pdfUtils';

export const handleViewPdf = (item, openViewer) => {
  const pdfUrl = item.pdf_url || item.pdfUrl || item.pdf || null;
  if (!pdfUrl) return;
  if (openViewer) {
    openViewer(pdfUrl, item.numero || item.titre || 'PDF');
    return;
  }
  // Fallback: visionneur global via CustomEvent
  window.dispatchEvent(new CustomEvent('openPdfViewer', {
    detail: { url: pdfUrl, title: item.numero || item.titre || 'PDF' }
  }));
};

export const handleDownloadPdf = async (item) => {
  const pdfUrl = item.pdf_url || item.pdfUrl || item.pdf || null;
  if (!pdfUrl) return;
  const filename = [item.numero || 'DOC', item.titre || '']
    .filter(Boolean).join('_')
    .replace(/[^a-zA-Z0-9_\-]/g, '_') + '.pdf';
  try {
    const response = await fetch(pdfUrl);
    if (!response.ok) throw new Error('fetch failed');
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } catch {
    // Fallback CORS
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};

export const handleEditForm = (item, navigate) => {
  if (!navigate) return;
  // Open modal on parent by setting URL param
  const formType = (item._type || item.form_type || '').toLowerCase();
  if (formType === 'incident') navigate(`/incidents?edit=${item.id}`);
  else if (formType === 'inspection') navigate(`/inspections?edit=${item.id}`);
  else if (formType === 'observation') navigate(`/observations?edit=${item.id}`);
  else if (formType === 'reunion') navigate(`/reunions?edit=${item.id}`);
  else if (formType === 'odcp') navigate(`/odcp?edit=${item.id}`);
  else if (formType === 'bontravail' || formType === 'bt') navigate(`/bt?edit=${item.id}`);
  else if (formType === 'livrable') navigate(`/livrables?edit=${item.id}`);
  else {
    console.warn('handleEditForm: unknown type', formType);
  }
};