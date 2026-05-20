// Design system constants for PDF generation
export const PDF = {
  colors: {
    orange: '#E87722',
    dark: '#1A1A2E',
    textDark: '#1A1A1A',
    textMedium: '#444444',
    borderLight: '#E0E0E0',
    bgTableHead: '#2D2D2D',
    bgTableAlt: '#F9F9F9',
    bgSection: '#F5F5F5',
  },
  page: {
    marginTop: 55,
    marginBot: 30,
    marginL: 20,
    marginR: 20,
  },
};

export const formatDateFR = (d) => {
  if (!d) return '—';
  // Fix UTC offset: parser yyyy-mm-dd localement pour eviter le decalage -1 jour
  let dt;
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, mo, da] = d.split('-').map(Number);
    dt = new Date(y, mo - 1, da); // local, pas UTC
  } else {
    dt = new Date(d);
  }
  if (isNaN(dt.getTime())) return '—';
  const m = [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
  ];
  return `${dt.getDate()} ${m[dt.getMonth()]} ${dt.getFullYear()}`;
};

export const formatMoney = (n) => {
  if (n == null) return '—';
  return new Intl.NumberFormat('fr-CA', {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 2
  }).format(n);
};

export const stripHtml = (html) => {
  if (!html) return '';
  if (typeof html !== 'string') {
    try { html = JSON.stringify(html); } catch (e) { return ''; }
  }
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

export const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
};