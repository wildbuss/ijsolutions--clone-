// Source de vérité unique pour toutes les listes du module Livrable
// v2026-05-07 — Mathis: format dossier D-000-000-001, colonnes AB complètes, Ancrages renommés, AT checkboxes

// Types de livrable exacts selon maquettes (7 valeurs, pas d'autres)
export const TYPES_LIVRABLE = ['AB', 'AI', 'AL', 'AP', 'AT', 'DMT', 'QRT'];

// Préfixes MTQ indépendants par type (chaque type a sa propre séquence)
export const MTQ_TYPES = ['AT', 'AB', 'AI', 'AL', 'AP'];
export const MTQ_PREFIX = 'MTQ';
export const DMT_PREFIX = 'DMT';
export const QRT_PREFIX = 'QRT';
export const DOSSIER_PREFIX = 'D';
export const DOSSIER_FORMAT = 'D-000-000-001'; // Format: D-{seq3}-{seq3}-{seq3}

export const STATUTS_LIVRABLE = [
  'approuve',
  'approuve_commentaires',
  'revise',
  'resoumettre',
  'refuse',
  'annule',
];

export const STATUT_LIVRABLE_LABELS = {
  approuve:              'Approuvé',
  approuve_commentaires: 'Approuvé avec commentaires',
  revise:                'Révisé',
  resoumettre:           'Soumettre de nouveau',
  refuse:                'Refusé',
  annule:                'Annulé',
};

export const STATUT_LIVRABLE_COLORS = {
  approuve:              'bg-green-100 text-green-700',
  approuve_commentaires: 'bg-yellow-100 text-yellow-700',
  revise:                'bg-blue-100 text-blue-700',
  resoumettre:           'bg-orange-100 text-orange-700',
  refuse:                'bg-red-100 text-red-700',
  annule:                'bg-gray-100 text-gray-500',
};

export const ETATS_LIVRABLE = ['initie', 'ferme'];
export const ETAT_LIVRABLE_LABELS = { initie: 'Initié', ferme: 'Fermé' };

export const REPONSES_ATTENTE = ['en_attente', 'finaliser'];
export const REPONSE_ATTENTE_LABELS = { en_attente: 'En attente', finaliser: 'Finaliser' };

// Analyse DMT (choix)
export const ANALYSES_DMT = ['acceptee', 'refusee', 'acceptee_annotee', 'resoumettre'];
export const ANALYSE_DMT_LABELS = {
  acceptee:        'Acceptée',
  refusee:         'Refusée',
  acceptee_annotee:"Acceptée telle qu'annotée",
  resoumettre:     'Soumettre à nouveau',
};

// Vérifications avant travaux — statuts de base
export const VERIFICATION_STATUTS = ['C', 'NC', 'N/A'];
export const VERIFICATION_STATUTS_AVEC_RESP = ['C', 'N/A', 'RESP'];
export const VERIFICATION_STATUTS_AI_FULL = ['C', 'N/A', 'NC', 'RESP'];

export const VERIFICATION_SOUS_SECTIONS_AB = [
  { key: 'preparation_surface',   label: '1 Préparation de surface' },
  { key: 'lignes_niveaux',        label: '2 Lignes et niveaux' },
  { key: 'coffrages',             label: '3 Coffrages' },
  { key: 'armature',              label: '4 Armature' },
  { key: 'pieces_encastres',      label: '5 Pièce à encastrés' },
  { key: 'ancrages_boulons',      label: '6 Ancrages (boulons / goujons)' },
  { key: 'technique_murissement', label: '7 Technique de mûrissement' },
  { key: 'protection_gel',        label: '8 Protection contre gel' },
];

export const VERIFICATION_SOUS_SECTIONS_AI = [
  { key: 'preparation_surface',   label: '1 Préparation de surface' },
  { key: 'lignes_niveaux',        label: '2 Lignes et niveaux' },
  { key: 'coffrages',             label: '3 Coffrages' },
  { key: 'armature',              label: '4 Armature' },
  { key: 'pieces_encastres',      label: '5 Pièce à encastrés' },
  { key: 'ancrages_boulons',      label: '6 Ancrages (boulons / goujons)' },
  { key: 'technique_murissement', label: '7 Technique de mûrissement' },
  { key: 'protection_gel',        label: '8 Protection contre gel' },
];
// Statuts AI: C, N/A, NC, RESP (multi-checkbox)
export const VERIFICATION_STATUTS_AI = ['C', 'N/A', 'NC', 'RESP'];

export const VERIFICATION_SOUS_SECTIONS_AL = [
  { key: 'preparation_surface',   label: 'Préparation de surface' },
  { key: 'lignes_niveaux',        label: 'Lignes et niveaux' },
  { key: 'coffrages',             label: 'Coffrages' },
  { key: 'armature',              label: 'Armature' },
  { key: 'pieces_encastrer',      label: 'Pièces à encastrés' },
  { key: 'ancrages_boulons',      label: 'Ancrages (boulon / goujons)' },
  { key: 'technique_murissement', label: 'Technique de mûrissement' },
  { key: 'protection_gel',        label: 'Protection contre gel' },
];
export const VERIFICATION_STATUTS_AL = ['C', 'N/A', 'RESP'];

export const VERIFICATION_SOUS_SECTIONS_AP = [
  { key: 'preparation_surface',   label: '1 Préparation de surface' },
  { key: 'lignes_niveaux',        label: '2 Lignes et niveaux' },
  { key: 'coffrages',             label: '3 Coffrages' },
  { key: 'armature',              label: '4 Armature' },
  { key: 'pieces_encastres',      label: '5 Pièce à encastrés' },
  { key: 'ancrages_boulons',      label: '6 Ancrages (boulon / goujons)' },
  { key: 'technique_murissement', label: '7 Technique de mûrissement' },
  { key: 'protection_gel',        label: '8 Protection contre gel' },
];
// Statuts AP: C, N/A, RESP uniquement
export const VERIFICATION_STATUTS_AP = ['C', 'N/A', 'RESP'];

// Vérifications avant tensionnement (AT)
export const VERIFICATION_SOUS_SECTIONS_AT = [
  { key: 'verin',              label: '1 Vérin' },
  { key: 'pompe',              label: '2 Pompe' },
  { key: 'manometre',          label: '3 Manomètre' },
  { key: 'cle_dynamometrique', label: '4 Clé dynamométrique' },
];

// Retourne true si la date soumettre_avant est dépassée
export function isSoumettreAvantDepasse(date) {
  if (!date) return false;
  return new Date(date) < new Date(new Date().toDateString());
}
