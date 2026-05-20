export const statutColors = {
  brouillon:      { bg: 'bg-gray-100',    text: 'text-gray-600',    dot: 'bg-gray-400'    },
  soumis:         { bg: 'bg-blue-50',     text: 'text-blue-700',    dot: 'bg-blue-500'    },
  approuvé:       { bg: 'bg-green-50',    text: 'text-green-700',   dot: 'bg-green-500'   },
  refusé:         { bg: 'bg-red-50',      text: 'text-red-700',     dot: 'bg-red-500'     },
  annulé:         { bg: 'bg-gray-100',    text: 'text-gray-500',    dot: 'bg-gray-400'    },
  actif:          { bg: 'bg-orange-100',  text: 'text-orange-700',  dot: 'bg-orange-500'  },
  suspendu:       { bg: 'bg-yellow-50',   text: 'text-yellow-700',  dot: 'bg-yellow-500'  },
  terminé:        { bg: 'bg-green-50',    text: 'text-green-700',   dot: 'bg-green-500'   },
  archivé:        { bg: 'bg-gray-100',    text: 'text-gray-500',    dot: 'bg-gray-400'    },
  en_attente:     { bg: 'bg-yellow-50',   text: 'text-yellow-700',  dot: 'bg-yellow-400'  },
  en_cours:       { bg: 'bg-blue-50',     text: 'text-blue-700',    dot: 'bg-blue-500'    },
  ordre_du_jour:  { bg: 'bg-blue-50',     text: 'text-blue-700',    dot: 'bg-blue-400'    },
  'procès-verbal':{ bg: 'bg-orange-50',   text: 'text-orange-700',  dot: 'bg-orange-400'  },
  complété:       { bg: 'bg-green-50',    text: 'text-green-700',   dot: 'bg-green-500'   },
};

export function getStatutClasses(statut) {
  return statutColors[statut] ?? { bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400' };
}