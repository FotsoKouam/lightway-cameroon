import * as SecureStore from 'expo-secure-store';

const GATEWAY_URL = process.env.EXPO_PUBLIC_GATEWAY_URL ?? 'http://localhost:3000';

const KEY_ACCESS  = 'lw_access_token';
const KEY_REFRESH = 'lw_refresh_token';

// Cache mémoire (synchrone) pour éviter une attente à chaque requête
let _accessToken: string | null = null;
let _refreshToken: string | null = null;

/** Charge les tokens depuis le stockage persistant. À appeler au démarrage de l'app. */
export async function chargerTokens(): Promise<void> {
  _accessToken  = await SecureStore.getItemAsync(KEY_ACCESS);
  _refreshToken = await SecureStore.getItemAsync(KEY_REFRESH);
}

/** Stocke les tokens en mémoire ET dans SecureStore. */
export async function setTokens(access: string, refresh: string): Promise<void> {
  _accessToken  = access;
  _refreshToken = refresh;
  await SecureStore.setItemAsync(KEY_ACCESS,  access);
  await SecureStore.setItemAsync(KEY_REFRESH, refresh);
}

/** Efface les tokens des deux endroits. */
export async function clearTokens(): Promise<void> {
  _accessToken  = null;
  _refreshToken = null;
  await SecureStore.deleteItemAsync(KEY_ACCESS);
  await SecureStore.deleteItemAsync(KEY_REFRESH);
}

export function getAccessToken(): string | null {
  return _accessToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (_accessToken) {
    headers['Authorization'] = `Bearer ${_accessToken}`;
  }

  const res = await fetch(`${GATEWAY_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw { status: res.status, ...(body as object) };
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// Auth
export const authApi = {
  login: (identifiant: string, motDePasse: string) =>
    request<{
      accessToken: string;
      refreshToken: string;
      compte: { idCompte: number; identifiant: string; nom: string; nature: string };
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifiant, motDePasse }),
    }),

  register: (payload: {
    nature: string;
    nom: string;
    identifiant: string;
    motDePasse: string;
    contact: string;
    langue: string;
    consentementPosition?: boolean;
  }) =>
    request<{ idCompte: number; identifiant: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<void>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: _refreshToken }),
    }),
};

// Profil
export const profilApi = {
  lire: () =>
    request<{
      idCompte: number;
      identifiant: string;
      nom: string;
      contact: string | null;
      nature: string;
      langue: string;
      statut: string;
    }>('/api/profil'),

  modifier: (payload: { nom: string; contact: string; langue: string }) =>
    request<{ idCompte: number; nom: string; contact: string | null; langue: string }>('/api/profil', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  changerMotDePasse: (motDePasseActuel: string, nouveauMotDePasse: string) =>
    request<void>('/api/profil/mot-de-passe', {
      method: 'PATCH',
      body: JSON.stringify({ motDePasseActuel, nouveauMotDePasse }),
    }),
};
