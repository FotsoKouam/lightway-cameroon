import { estInterne, lireUrlsServices, RegleRoutage, trouverRegle } from './routes';

describe('trouverRegle', () => {
  it('associe chaque préfixe au bon service', () => {
    expect(trouverRegle('/api/auth/login')).toMatchObject({ service: 'users', publique: true });
    expect(trouverRegle('/api/profil')).toMatchObject({ service: 'users', publique: false });
    expect(trouverRegle('/api/admin/comptes/abc/statut')).toMatchObject({ service: 'users', publique: false });
    expect(trouverRegle('/api/carto/health')).toMatchObject({ service: 'carto', publique: false });
    expect(trouverRegle('/api/carto')).toMatchObject({ service: 'carto', publique: false });
  });

  it("ne confond pas un préfixe avec le début d'un autre mot", () => {
    expect(trouverRegle('/api/authentification')).toBeUndefined();
    expect(trouverRegle('/api/inconnu')).toBeUndefined();
    expect(trouverRegle('/api/cartographie')).toBeUndefined();
  });

  it('retient le préfixe le plus long', () => {
    const regles: RegleRoutage[] = [
      { prefixe: '/api/auth', service: 'users', publique: true },
      { prefixe: '/api/auth/moi', service: 'users', publique: false },
    ];
    expect(trouverRegle('/api/auth/moi', regles)?.publique).toBe(false);
    expect(trouverRegle('/api/auth/login', regles)?.publique).toBe(true);
  });
});

describe('lireUrlsServices', () => {
  it('utilise les valeurs par défaut', () => {
    expect(lireUrlsServices({})).toEqual({ users: 'http://localhost:3001', carto: 'http://localhost:3002' });
  });

  it('lit les variables et retire la barre finale', () => {
    expect(lireUrlsServices({ USERS_SERVICE_URL: 'http://users:3001/', CARTO_SERVICE_URL: 'http://carto:3002/' })).toEqual({
      users: 'http://users:3001',
      carto: 'http://carto:3002',
    });
  });
});

describe('estInterne', () => {
  it('reconnaît les routes internes', () => {
    expect(estInterne('/api/internal')).toBe(true);
    expect(estInterne('/api/internal/comptes/1')).toBe(true);
    expect(estInterne('/api/internals')).toBe(false);
  });
});
