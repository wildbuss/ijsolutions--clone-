// Sections et articles de l'Inspection journalière — v2026-05-08 Nath corrections complètes
// 72 articles au total (était 79), libellés corrigés avec accents, items retirés/ajoutés

export const SECTIONS_DEFAUT = [
  {
    id: 's1', nom: 'Documents', ordre: 1, inclure_dans_pdf: true,
    articles: [
      { id: 's1a1', numero: '1.1', titre: 'AST (revu par tous)' },
      { id: 's1a2', numero: '1.2', titre: 'Réunion SST' },
      { id: 's1a3', numero: '1.3', titre: 'Permis (à chaud, espace clos, etc)' },
      { id: 's1a4', numero: '1.4', titre: 'Autre' },
    ],
  },
  {
    id: 's2', nom: 'EPI - Équipement de Protection individuelle', ordre: 2, inclure_dans_pdf: true,
    articles: [
      { id: 's2a1', numero: '2.1', titre: 'EPI obligatoires : casque, bottes, dossard, lunettes, gants' },
      { id: 's2a2', numero: '2.2', titre: 'Protection contre les chutes appropriée : harnais, longe, corde de vie' },
      { id: 's2a3', numero: '2.3', titre: 'Autre : visière, protection auditive, protection respiratoire' },
    ],
  },
  {
    id: 's3', nom: 'Tenue des lieux', ordre: 3, inclure_dans_pdf: true,
    articles: [
      { id: 's3a1',  numero: '3.1',  titre: 'Aires de travail propres et dégagées' },
      { id: 's3a2',  numero: '3.2',  titre: 'Accès et voies de circulation libres en tout temps' },
      { id: 's3a3',  numero: '3.3',  titre: 'Ouverture de planchers protégées ou grade corps' },
      { id: 's3a4',  numero: '3.4',  titre: 'Présence de glace ou de sable' },
      { id: 's3a5',  numero: '3.5',  titre: 'Matériaux entreposés convenablement' },
      { id: 's3a6',  numero: '3.6',  titre: 'Éclairage adéquat' },
      { id: 's3a7',  numero: '3.7',  titre: 'Équipements et outillage en bon état' },
      { id: 's3a8',  numero: '3.8',  titre: 'Fils à souder et rallonges électriques suspendus ou protégés' },
      { id: 's3a9',  numero: '3.9',  titre: "Cabinets d'aisance accessibles et propres" },
      { id: 's3a10', numero: '3.10', titre: 'Clous en saillies abattus ou retirés' },
      { id: 's3a11', numero: '3.11', titre: 'Rebuts dans une poubelle avec couvercle' },
      { id: 's3a12', numero: '3.12', titre: 'Local pour les repas propre et en bon état' },
      { id: 's3a13', numero: '3.13', titre: 'Équipement électrique mis à la terre' },
      { id: 's3a14', numero: '3.14', titre: 'Bidons de carburant fermés' },
    ],
  },
  {
    id: 's4', nom: 'Protection incendie', ordre: 4, inclure_dans_pdf: true,
    articles: [
      { id: 's4a1', numero: '4.1', titre: 'Permis de travail à chaud' },
      { id: 's4a2', numero: '4.2', titre: 'Extincteurs sur les lieux en quantité suffisant et en bon état' },
      { id: 's4a3', numero: '4.3', titre: 'Bouteilles pour oxycoupage tenues debout et attachées' },
      { id: 's4a4', numero: '4.4', titre: 'Autre' },
    ],
  },
  {
    id: 's5', nom: 'Échafaudage, échelles, escabeaux et escaliers', ordre: 5, inclure_dans_pdf: true,
    articles: [
      { id: 's5a1', numero: '5.1', titre: 'Échafaudage conforme tel que le plan ingénieur, escaliers conforme' },
      { id: 's5a2', numero: '5.2', titre: 'Échelles et escabeaux de type industriel, utilisation conforme' },
      { id: 's5a3', numero: '5.3', titre: 'Appui sur base solide' },
      { id: 's5a4', numero: '5.4', titre: "Échelle dépassant le palier d'au moins 900mm, fixée solidement" },
      { id: 's5a5', numero: '5.5', titre: 'Autre' },
    ],
  },
  {
    id: 's6', nom: 'Travaux en hauteur', ordre: 6, inclure_dans_pdf: true,
    articles: [
      { id: 's6a1', numero: '6.1', titre: "Protection contre les chutes utilisée correctement (Harnais, lignes de vie, point d'ancrage, absorbeur d'énergie)" },
      { id: 's6a2', numero: '6.2', titre: 'Périmètre de sécurité' },
      { id: 's6a3', numero: '6.3', titre: 'Aucun travaux superposés' },
      { id: 's6a4', numero: '6.4', titre: 'Garde corps en bon état et sans ouverture' },
      { id: 's6a5', numero: '6.5', titre: "Ligne d'avertissement conforme selon CSTC art. 2.9.4.1" },
      { id: 's6a6', numero: '6.6', titre: 'Ancrage conforme, résistance suffisante' },
      { id: 's6a7', numero: '6.7', titre: 'Plan de sauvetage établi, équipement dispo au besoin' },
      { id: 's6a8', numero: '6.8', titre: 'Autre' },
    ],
  },
  {
    id: 's7', nom: "Travaux sur l'eau, au-dessus ou à proximité", ordre: 7, inclure_dans_pdf: true,
    articles: [
      { id: 's7a1', numero: '7.1', titre: 'Gilet de sauvetage' },
      { id: 's7a2', numero: '7.2', titre: "Procédure de sauvetage connue, équipe de sauvetage présente" },
      { id: 's7a3', numero: '7.3', titre: 'Moyen de communication' },
      { id: 's7a4', numero: '7.4', titre: 'Embarcation de sauvetage, équipée de façon conforme, docs obligatoires présents' },
      { id: 's7a5', numero: '7.5', titre: 'Barges, conformes avec équipement obligatoire' },
      { id: 's7a6', numero: '7.6', titre: 'Radio VHF' },
      { id: 's7a7', numero: '7.7', titre: 'Autre' },
    ],
  },
  {
    id: 's8', nom: 'Équipement de levage et levage de matériaux', ordre: 8, inclure_dans_pdf: true,
    articles: [
      { id: 's8a1', numero: '8.1', titre: 'Inspection journalière completée (Machinerie)' },
      { id: 's8a2', numero: '8.2', titre: 'Système de communication' },
      { id: 's8a3', numero: '8.3', titre: 'Signaleurs, caméra de recul fonctionnelle' },
      { id: 's8a4', numero: '8.4', titre: 'Élingues appropriées, inspectées et conformes' },
      { id: 's8a5', numero: '8.5', titre: 'Matériaux empilage sécuritaire' },
      { id: 's8a6', numero: '8.6', titre: "Délimitation de l'aire de levage, aucun travailleur dans la zone de levage ou sous la charge" },
      { id: 's8a7', numero: '8.7', titre: 'Câble de guidage' },
      { id: 's8a8', numero: '8.8', titre: 'Évaluation du poids des charges à soulever' },
      { id: 's8a9', numero: '8.9', titre: 'Autre' },
    ],
  },
  {
    id: 's9', nom: 'Excavation et tranchées', ordre: 9, inclure_dans_pdf: true,
    articles: [
      { id: 's9a1', numero: '9.1', titre: "Respect des parois, ou étantionnement conforme, échelles d'accès si requis" },
      { id: 's9a2', numero: '9.2', titre: 'Barrières ou garde-corps si nécessaire' },
      { id: 's9a3', numero: '9.3', titre: 'Matériaux à 1,2m de la parois' },
      { id: 's9a4', numero: '9.4', titre: 'Circulation des véhicules à minimum 3m des parois' },
      { id: 's9a5', numero: '9.5', titre: 'Surveillance constante pour détecter les dangers' },
      { id: 's9a6', numero: '9.6', titre: 'Autre' },
    ],
  },
  {
    id: 's10', nom: 'Environnement', ordre: 10, inclure_dans_pdf: true,
    articles: [
      { id: 's10a1', numero: '10.1', titre: 'Respect des milieux hydrique et humide' },
      { id: 's10a2', numero: '10.2', titre: 'Prévention de la contamination des sols' },
      { id: 's10a3', numero: '10.3', titre: 'Trousses de déversement' },
      { id: 's10a4', numero: '10.4', titre: "Respect de la distance d'un milieu aquatique pour ravitaillement et entretien de la machinerie" },
      { id: 's10a5', numero: '10.5', titre: 'Bac de récupération de capacité 110% du volume du réservoir' },
      { id: 's10a6', numero: '10.6', titre: 'Protection sonore, respect de exigences du devis' },
      { id: 's10a7', numero: '10.7', titre: 'Contrôle des poussières' },
    ],
  },
  {
    id: 's11', nom: "Mesures d'urgences", ordre: 11, inclure_dans_pdf: true,
    articles: [
      { id: 's11a1', numero: '11.1', titre: 'Trousse de premier soins accessible et complète, douche oculaire, secouristes' },
      { id: 's11a2', numero: '11.2', titre: 'SIMDUT vérifié : FDS disponibles, produits identifiés' },
      { id: 's11a3', numero: '11.3', titre: "Point de rassemblement, Procédure d'évacuation" },
      { id: 's11a4', numero: '11.4', titre: 'Autre' },
    ],
  },
  {
    id: 's12', nom: 'Varia', ordre: 12, inclure_dans_pdf: true,
    articles: [
      { id: 's12a1', numero: '12.1', titre: 'Sécurité du public' },
      { id: 's12a2', numero: '12.2', titre: 'Autre' },
    ],
  },
];

// Fonctions exportees requises par InspectionFormComplete

export function initSections(existingSections) {
  if (existingSections && existingSections.length > 0) {
    // Preserver les donnees existantes, ajouter les champs manquants
    return existingSections.map(s => ({
      ...s,
      inclure_dans_pdf: s.inclure_dans_pdf !== false,
      articles: (s.articles || []).map(a => ({
        ...a,
        action_corrective: a.action_corrective || '',
        pieces_jointes: a.pieces_jointes || [],
      })),
    }));
  }
  return SECTIONS_DEFAUT.map(section => ({
    ...section,
    inclure_dans_pdf: true,
    articles: section.articles.map(art => ({
      ...art,
      reponse: '',
      action_corrective: '',
      commentaires: [],
      pieces_jointes: [],
      photos: [],
      activite_log: [],
    })),
  }));
}

// Valeurs réelles enregistrées par ReponseButtons: 'conforme', 'non_conforme', 'so'
export function calcStats(sections) {
  let total = 0, conforme = 0, deficient = 0, so = 0, neutre = 0;
  (sections || []).forEach(s => {
    (s.articles || []).forEach(a => {
      total++;
      if (a.reponse === 'conforme') conforme++;
      else if (a.reponse === 'non_conforme') deficient++;
      else if (a.reponse === 'so') so++;
      else neutre++;
    });
  });
  return { total, conforme, deficient, so, neutre };
}

export function calcSectionStats(section) {
  let total = 0, conforme = 0, deficient = 0, so = 0, neutre = 0;
  (section?.articles || []).forEach(a => {
    total++;
    if (a.reponse === 'conforme') conforme++;
    else if (a.reponse === 'non_conforme') deficient++;
    else if (a.reponse === 'so') so++;
    else neutre++;
  });
  return { total, conforme, deficient, so, neutre };
}
