// Vérification des variables d'environnement au démarrage (ConfigModule.forRoot({ validate })).
// Le service refuse de démarrer si une variable obligatoire manque ou est mal formée, avec la
// liste de tous les problèmes. Trois modes, selon NODE_ENV :
// - test        : aucune variable obligatoire (Jest, CI), mais les formats sont contrôlés ;
// - development : DATABASE_URL et JWT_SECRET obligatoires, le reste vaut par défaut
//                 l'infrastructure locale (docker-compose.yml) et le Nominatim public ;
// - production  : tout est obligatoire, sans adresse par défaut (jamais de localhost en ligne).

export type ModeExecution = 'development' | 'test' | 'production';

const MODES: ModeExecution[] = ['development', 'test', 'production'];

// Valeurs par défaut hors production : infrastructure locale de docker-compose.yml
export const VALEURS_LOCALES = {
  REDIS_URL: 'redis://localhost:6379',
  OSRM_URL: 'http://localhost:5000',
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org',
  NOMINATIM_USER_AGENT: 'LightWayCameroon-dev/0.1',
  USERS_INTERNAL_URL: 'http://localhost:3001',
} as const;

// Délais d'attente des appels externes (ms), choisis pour tenir les temps de réponse du
// cahier : trajet < 3 s, recalcul < 2 s, recherche < 2 s avec Nominatim.
export const DELAIS_PAR_DEFAUT = {
  OSRM_DELAI_MS: 2000,
  NOMINATIM_DELAI_MS: 1500,
  USERS_DELAI_MS: 1500,
} as const;

const LONGUEUR_MIN_SECRET_PRODUCTION = 32;

export interface EnvironnementCarto {
  NODE_ENV: ModeExecution;
  PORT: number;
  CORS_ORIGINS: string;
  DATABASE_URL?: string;
  JWT_SECRET?: string;
  REDIS_URL: string;
  OSRM_URL: string;
  OSRM_DELAI_MS: number;
  NOMINATIM_URL: string;
  NOMINATIM_USER_AGENT: string;
  NOMINATIM_DELAI_MS: number;
  USERS_INTERNAL_URL: string;
  USERS_DELAI_MS: number;
  // Clé partagée des routes /internal (en-tête X-Service-Key), dans les deux sens
  INTERNAL_API_KEY?: string;
}

// Lecture d'une variable : chaîne non vide, sinon undefined
function lire(brut: Record<string, unknown>, nom: string): string | undefined {
  const valeur = brut[nom];
  if (typeof valeur !== 'string') return undefined;
  const nettoyee = valeur.trim();
  return nettoyee === '' ? undefined : nettoyee;
}

function estUrl(valeur: string, protocoles: string[]): boolean {
  try {
    return protocoles.includes(new URL(valeur).protocol);
  } catch {
    return false;
  }
}

// Valide et normalise l'environnement. Lève une erreur listant tous les problèmes.
export function validerEnvironnement(brut: Record<string, unknown>): Record<string, unknown> {
  const problemes: string[] = [];

  const modeLu = lire(brut, 'NODE_ENV') ?? 'development';
  const mode: ModeExecution = MODES.includes(modeLu as ModeExecution)
    ? (modeLu as ModeExecution)
    : 'development';
  if (!MODES.includes(modeLu as ModeExecution)) {
    problemes.push(`NODE_ENV doit valoir ${MODES.join(', ')} (reçu : « ${modeLu} »)`);
  }
  const production = mode === 'production';

  // Variable obligatoire selon le mode ; « defaut » ne s'applique jamais en production
  const texte = (nom: string, obligatoire: boolean, defaut?: string): string | undefined => {
    const valeur = lire(brut, nom) ?? (production ? undefined : defaut);
    if (valeur === undefined && obligatoire) problemes.push(`${nom} est obligatoire`);
    return valeur;
  };

  const url = (nom: string, protocoles: string[], obligatoire: boolean, defaut?: string): string | undefined => {
    const valeur = texte(nom, obligatoire, defaut);
    if (valeur !== undefined && !estUrl(valeur, protocoles)) {
      problemes.push(`${nom} doit être une URL ${protocoles.join(' ou ')} (reçu : « ${valeur} »)`);
    }
    return valeur;
  };

  const entier = (nom: string, defaut: number, min: number, max: number): number => {
    const valeur = lire(brut, nom);
    if (valeur === undefined) return defaut;
    const nombre = Number(valeur);
    if (!Number.isInteger(nombre) || nombre < min || nombre > max) {
      problemes.push(`${nom} doit être un entier entre ${min} et ${max} (reçu : « ${valeur} »)`);
      return defaut;
    }
    return nombre;
  };

  const requisHorsTest = mode !== 'test';

  const environnement: EnvironnementCarto = {
    NODE_ENV: mode,
    PORT: entier('PORT', 3002, 1, 65535),
    CORS_ORIGINS: lire(brut, 'CORS_ORIGINS') ?? 'http://localhost:3000',
    DATABASE_URL: url('DATABASE_URL', ['postgres:', 'postgresql:'], requisHorsTest),
    JWT_SECRET: texte('JWT_SECRET', requisHorsTest),
    REDIS_URL: url('REDIS_URL', ['redis:', 'rediss:'], production, VALEURS_LOCALES.REDIS_URL) ?? '',
    OSRM_URL: url('OSRM_URL', ['http:', 'https:'], production, VALEURS_LOCALES.OSRM_URL) ?? '',
    OSRM_DELAI_MS: entier('OSRM_DELAI_MS', DELAIS_PAR_DEFAUT.OSRM_DELAI_MS, 100, 30000),
    NOMINATIM_URL: url('NOMINATIM_URL', ['http:', 'https:'], production, VALEURS_LOCALES.NOMINATIM_URL) ?? '',
    NOMINATIM_USER_AGENT: texte('NOMINATIM_USER_AGENT', production, VALEURS_LOCALES.NOMINATIM_USER_AGENT) ?? '',
    NOMINATIM_DELAI_MS: entier('NOMINATIM_DELAI_MS', DELAIS_PAR_DEFAUT.NOMINATIM_DELAI_MS, 100, 30000),
    USERS_INTERNAL_URL:
      url('USERS_INTERNAL_URL', ['http:', 'https:'], production, VALEURS_LOCALES.USERS_INTERNAL_URL) ?? '',
    USERS_DELAI_MS: entier('USERS_DELAI_MS', DELAIS_PAR_DEFAUT.USERS_DELAI_MS, 100, 30000),
    INTERNAL_API_KEY: texte('INTERNAL_API_KEY', production),
  };

  if (production) {
    for (const nom of ['JWT_SECRET', 'INTERNAL_API_KEY'] as const) {
      const secret = environnement[nom];
      if (secret !== undefined && secret.length < LONGUEUR_MIN_SECRET_PRODUCTION) {
        problemes.push(`${nom} doit faire au moins ${LONGUEUR_MIN_SECRET_PRODUCTION} caractères en production`);
      }
    }
  }

  if (problemes.length > 0) {
    throw new Error(
      `Configuration invalide du service cartographie (mode ${mode}) :\n- ${problemes.join('\n- ')}`,
    );
  }

  // On garde les autres variables (DIRECT_URL, etc.) et on remplace celles qui sont normalisées
  return { ...brut, ...environnement };
}
