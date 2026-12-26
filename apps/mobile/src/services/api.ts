import * as SecureStore from 'expo-secure-store';
import type { ErreurApi } from '../utils/erreurs';

const GATEWAY_URL = process.env.EXPO_PUBLIC_GATEWAY_URL ?? 'http://localhost:3000';

const KEY_ACCESS = 'lw_access_token';
const KEY_REFRESH = 'lw_refresh_token';

// Cache mémoire (synchrone) pour éviter une lecture de SecureStore à chaque requête
let _accessToken: string | null = null;
let _refreshToken: string | null = null;
let _rafraichissementEnCours: Promise<boolean> | null = null;
let _surSessionExpiree: (() => void) | null = null;

export type NatureCompte = 'UTILISATEUR' | 'CONDUCTEUR' | 'INSTITUTION' | 'ENTREPRISE' | 'ADMINISTRATEUR';
export type Langue = 'FR' | 'EN';

export interface CompteApi {
  idCompte: number;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: NatureCompte;
  langue: Langue;
  statut: string;
}

interface PaireJetons {
  accessToken: string;
  refreshToken: string;
}

export interface DemandeInscription {
  nature: Exclude<NatureCompte, 'ADMINISTRATEUR'>;
  nom: string;
  identifiant: string;
  motDePasse: string;
  langue: Langue;
  consentementPosition?: boolean;
  nomInstitution?: string;
  typeInstitution?: string;
  raisonSociale?: string;
  secteurActivite?: string;
}

/** Charge les jetons depuis le stockage persistant. À appeler au démarrage de l'app. */
export async function chargerTokens(): Promise<void> {
  _accessToken = await SecureStore.getItemAsync(KEY_ACCESS);
  _refreshToken = await SecureStore.getItemAsync(KEY_REFRESH);
}

/** Garde les jetons en mémoire ; « se souvenir de moi » les conserve aussi après fermeture de l'app. */
export async function setTokens(access: string, refresh: string, persister = true): Promise<void> {
  _accessToken = access;
  _refreshToken = refresh;
  if (persister) {
    await SecureStore.setItemAsync(KEY_ACCESS, access);
    await SecureStore.setItemAsync(KEY_REFRESH, refresh);
  } else {
    await SecureStore.deleteItemAsync(KEY_ACCESS);
    await SecureStore.deleteItemAsync(KEY_REFRESH);
  }
}

export async function clearTokens(): Promise<void> {
  _accessToken = null;
  _refreshToken = null;
  await SecureStore.deleteItemAsync(KEY_ACCESS);
  await SecureStore.deleteItemAsync(KEY_REFRESH);
}

export function getAccessToken(): string | null {
  return _accessToken;
}

export function estConnecte(): boolean {
  return _refreshToken !== null;
}

/** Appelé quand la session ne peut plus être renouvelée (déconnexion, compte bloqué…). */
export function definirSurSessionExpiree(rappel: () => void): void {
  _surSessionExpiree = rappel;
}

async function appeler(path: string, options: RequestInit): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (_accessToken) {
    headers['Authorization'] = `Bearer ${_accessToken}`;
  }
  try {
    return await fetch(`${GATEWAY_URL}${path}`, { ...options, headers });
  } catch {
    // Réseau coupé, serveur injoignable ou mauvaise adresse EXPO_PUBLIC_GATEWAY_URL
    throw { status: 0, code: 'NETWORK_ERROR' } satisfies ErreurApi;
  }
}

// Un seul renouvellement à la fois, même si plusieurs requêtes reçoivent un 401 en même temps
function rafraichirSession(): Promise<boolean> {
  if (!_refreshToken) {
    return Promise.resolve(false);
  }
  _rafraichissementEnCours ??= (async () => {
    try {
      const persiste = (await SecureStore.getItemAsync(KEY_REFRESH)) !== null;
      const res = await fetch(`${GATEWAY_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: _refreshToken }),
      });
      if (!res.ok) {
        await clearTokens();
        return false;
      }
      const jetons = (await res.json()) as PaireJetons;
      await setTokens(jetons.accessToken, jetons.refreshToken, persiste);
      return true;
    } catch {
      return false;
    } finally {
      _rafraichissementEnCours = null;
    }
  })();
  return _rafraichissementEnCours;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res = await appeler(path, options);

  const routeAuth = path.startsWith('/api/auth/');
  if (res.status === 401 && !routeAuth && _refreshToken) {
    if (await rafraichirSession()) {
      res = await appeler(path, options);
    } else {
      _surSessionExpiree?.();
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw { status: res.status, ...(body as object) } as ErreurApi;
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const authApi = {
  login: (identifiant: string, motDePasse: string) =>
    request<PaireJetons & { compte: CompteApi }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifiant, motDePasse }),
    }),

  register: (demande: DemandeInscription) =>
    request<CompteApi>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(demande),
    }),

  logout: () =>
    request<void>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: _refreshToken }),
    }),

  demanderCode: (identifiant: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifiant }),
    }),

  reinitialiser: (identifiant: string, code: string, nouveauMotDePasse: string) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ identifiant, code, nouveauMotDePasse }),
    }),
};

export const profilApi = {
  lire: () => request<CompteApi>('/api/profil'),

  modifier: (payload: { nom: string; contact: string; langue: string }) =>
    request<CompteApi>('/api/profil', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  changerMotDePasse: (motDePasseActuel: string, nouveauMotDePasse: string) =>
    request<void>('/api/profil/mot-de-passe', {
      method: 'PATCH',
      body: JSON.stringify({ motDePasseActuel, nouveauMotDePasse }),
    }),
};
