// Catalogue des droits d'accès (table DroitAcces), créé par le seed
export const DROITS = {
  COMPTES_GERER: 'Gérer les comptes',
  DROITS_ATTRIBUER: 'Attribuer et retirer des droits',
  JOURNAL_CONSULTER: 'Consulter le journal des opérations',
  POINTS_ROUTIERS_GERER: 'Gérer les points routiers',
  CATEGORIES_GERER: 'Gérer les catégories de points routiers',
  ZONES_DANGEREUSES_GERER: 'Gérer les zones dangereuses',
  DISTANCES_ALERTE_GERER: "Définir les distances d'alerte par défaut",
  EVENEMENTS_MODERER: 'Valider ou rejeter les événements',
  ROUTES_SURVEILLER: 'Surveiller les routes',
  STATISTIQUES_CONSULTER: 'Consulter les statistiques',
  DONNEES_OFFICIELLES_TRANSMETTRE: 'Transmettre des données officielles',
  SCORES_CONDUITE_CONSULTER: 'Consulter les scores de conduite partagés',
} as const;

export type CodeDroit = keyof typeof DROITS;

// Droits attribués au premier administrateur par le seed
export const DROITS_ADMINISTRATEUR: CodeDroit[] = [
  'COMPTES_GERER',
  'DROITS_ATTRIBUER',
  'JOURNAL_CONSULTER',
  'POINTS_ROUTIERS_GERER',
  'CATEGORIES_GERER',
  'ZONES_DANGEREUSES_GERER',
  'DISTANCES_ALERTE_GERER',
  'EVENEMENTS_MODERER',
  'ROUTES_SURVEILLER',
  'STATISTIQUES_CONSULTER',
];

// Coût du hachage bcrypt (mots de passe et codes de réinitialisation)
export const TOURS_BCRYPT = 10;

// Longueur d'un mot de passe, fixée par le contrat d'API
export const LONGUEUR_MIN_MOT_DE_PASSE = 8;
export const LONGUEUR_MAX_MOT_DE_PASSE = 128;

// BF-S16 : blocage temporaire après ce nombre d'échecs consécutifs
export const MAX_ECHECS_CONNEXION = 5;

export const DUREE_CODE_REINITIALISATION_MINUTES = 15;
export const MAX_TENTATIVES_CODE = 5;
// Nombre maximal de codes de réinitialisation demandés par heure et par compte
export const MAX_CODES_PAR_HEURE = 3;
