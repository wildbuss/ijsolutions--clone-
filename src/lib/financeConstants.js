/**
 * financeConstants.js
 * Référentiels Finance — types DbLocale + valeurs fixes
 */

// Types DbLocale Finance
export const FINANCE_DBLOCALE_TYPES = {
  PROFESSION:       'Profession',
  ACTIVITY_CATALOG: 'ActivityCatalog',
  PHASE_CATALOG:    'PhaseCatalog',
  WEATHER_CATALOG:  'WeatherCatalog',
};

// Météo fixe
export const WEATHER_OPTIONS = [
  { value: 'ensoleille',    label: 'Ensoleillé',            icon: '☀️' },
  { value: 'nuageux',       label: 'Nuageux',               icon: '☁️' },
  { value: 'partiellement', label: 'Partiellement nuageux', icon: '⛅' },
  { value: 'pluvieux',      label: 'Pluvieux',              icon: '🌧️' },
  { value: 'neigeux',       label: 'Neigeux',               icon: '❄️' },
  { value: 'venteux',       label: 'Venteux',               icon: '💨' },
  { value: 'orageux',       label: 'Orageux',               icon: '⛈️' },
  { value: 'brumeux',       label: 'Brumeux',               icon: '🌫️' },
];

// Statuts dossier Finance
export const FINANCE_DOSSIER_STATUTS = [
  { value: 'actif',    label: 'Actif',    color: 'text-green-600 bg-green-50'   },
  { value: 'archive',  label: 'Archivé',  color: 'text-gray-500 bg-gray-100'    },
  { value: 'suspendu', label: 'Suspendu', color: 'text-orange-500 bg-orange-50' },
];

// Statuts rapport journalier
export const DAILY_REPORT_STATUTS = [
  { value: 'brouillon', label: 'Brouillon', color: 'text-gray-500 bg-gray-100'  },
  { value: 'soumis',    label: 'Soumis',    color: 'text-blue-600 bg-blue-50'   },
  { value: 'valide',    label: 'Validé',    color: 'text-green-600 bg-green-50' },
];

// Seuils jauge activité
export const ACTIVITY_GAUGE = {
  OK:      { max: 0.80,     color: 'bg-green-500',  label: 'Normal'        },
  WARNING: { max: 1.00,     color: 'bg-orange-400', label: 'Proche limite' },
  OVER:    { max: Infinity, color: 'bg-red-500',    label: 'Dépassé'       },
};

export function getGaugeColor(used, max) {
  if (!max || max === 0) return ACTIVITY_GAUGE.OK.color;
  const ratio = used / max;
  if (ratio <= 0.80) return ACTIVITY_GAUGE.OK.color;
  if (ratio <= 1.00) return ACTIVITY_GAUGE.WARNING.color;
  return ACTIVITY_GAUGE.OVER.color;
}

export function getGaugeLabel(used, max) {
  if (!max || max === 0) return ACTIVITY_GAUGE.OK.label;
  const ratio = used / max;
  if (ratio <= 0.80) return ACTIVITY_GAUGE.OK.label;
  if (ratio <= 1.00) return ACTIVITY_GAUGE.WARNING.label;
  return ACTIVITY_GAUGE.OVER.label;
}

export function formatReportNumber(n) {
  return 'RJ-' + String(n).padStart(6, '0');
}

export function formatPhaseNumber(n) {
  return 'Phase ' + n;
}
