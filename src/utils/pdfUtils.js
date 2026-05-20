/**
 * Universal PDF Utilities
 * openPdfInTab / downloadPdf
 */

export const openPdfInTab = (pdfSource) => {
  if (!pdfSource) {
    console.warn('openPdfInTab: no PDF source');
    return;
  }
  try {
    if (typeof pdfSource === 'object' && pdfSource.output) {
      // jsPDF doc object
      pdfSource.output('dataurlnewwindow');
      return;
    }
    if (typeof pdfSource === 'string' && pdfSource.startsWith('data:')) {
      const byteString = atob(pdfSource.split(',')[1]);
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
      const blob = new Blob([ab], { type: 'application/pdf' });
      window.open(URL.createObjectURL(blob), '_blank');
    } else {
      window.open(pdfSource, '_blank');
    }
  } catch (err) {
    console.error('openPdfInTab error:', err);
  }
};

export const downloadPdf = async (pdfSource, filename = 'document.pdf') => {
  if (!pdfSource) {
    console.warn('downloadPdf: no PDF source');
    return;
  }
  try {
    // jsPDF doc object
    if (typeof pdfSource === 'object' && pdfSource.save) {
      pdfSource.save(filename);
      return;
    }

    let url;

    if (typeof pdfSource === 'string' && pdfSource.startsWith('data:')) {
      // base64 data URI → blob
      const byteString = atob(pdfSource.split(',')[1]);
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
      url = URL.createObjectURL(new Blob([ab], { type: 'application/pdf' }));
    } else if (typeof pdfSource === 'string' && pdfSource.startsWith('blob:')) {
      url = pdfSource;
    } else {
      // URL externe : fetch pour contourner le CORS et forcer le téléchargement
      try {
        const response = await fetch(pdfSource);
        const blob = await response.blob();
        url = URL.createObjectURL(blob);
      } catch {
        // Fallback : ouvrir dans un onglet si fetch CORS bloqué
        const a = document.createElement('a');
        a.href = pdfSource;
        a.download = filename;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
    }

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    console.error('downloadPdf error:', err);
  }
};

export const buildPdfFilename = (item) => {
  const num = item.numero || item.id?.slice(0, 8) || 'DOC';
  const proj = item.projet_nom || '';
  const date = item.date_reunion || item.date_incident || item.date_inspection || item.created_date?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  return `${num}${proj ? '_' + proj : ''}_${date}.pdf`.replace(/\s+/g, '_');
};