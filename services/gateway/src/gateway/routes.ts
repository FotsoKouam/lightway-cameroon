// Table de routage de la passerelle : chaque préfixe d'URL publique est servi par un microservice.
// Ajouter un service = déclarer son URL dans SERVICES puis ses préfixes dans REGLES_ROUTAGE.

export type NomService = 'users' | 'carto';

export interface RegleRoutage {
  prefixe: string;
  service: NomService;
  // Route accessible sans jeton d'accès (security: [] dans le contrat du service)
  publique: boolean;
}

export const REGLES_ROUTAGE: readonly RegleRoutage[] = [
  { prefixe: '/api/auth', service: 'users', publique: true },
  { prefixe: '/api/profil', service: 'users', publique: false },
  { prefixe: '/api/admin', service: 'users', publique: false },
  // Service cartographie et navigation : toutes ses routes exigent un jeton d'accès
  { prefixe: '/api/carto', service: 'carto', publique: false },
];

// Routes réservées aux appels entre services : jamais exposées par la passerelle
export const PREFIXE_INTERNE = '/api/internal';

export function lireUrlsServices(env: NodeJS.ProcessEnv = process.env): Record<NomService, string> {
  return {
    users: (env.USERS_SERVICE_URL || 'http://localhost:3001').replace(/\/+$/, ''),
    carto: (env.CARTO_SERVICE_URL || 'http://localhost:3002').replace(/\/+$/, ''),
  };
}

function correspond(chemin: string, prefixe: string): boolean {
  return chemin === prefixe || chemin.startsWith(`${prefixe}/`);
}

export function estInterne(chemin: string): boolean {
  return correspond(chemin, PREFIXE_INTERNE);
}

// Le préfixe le plus long l'emporte, pour qu'une règle précise puisse surcharger une règle large
export function trouverRegle(chemin: string, regles: readonly RegleRoutage[] = REGLES_ROUTAGE): RegleRoutage | undefined {
  return regles
    .filter((regle) => correspond(chemin, regle.prefixe))
    .sort((a, b) => b.prefixe.length - a.prefixe.length)[0];
}
