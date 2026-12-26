import { estInterne, RegleRoutage, trouverRegle } from './routes';

describe('trouverRegle', () => {
  it('associe chaque préfixe au bon service', () => {
    expect(trouverRegle('/api/auth/login')).toMatchObject({ service: 'users', publique: true });
    expect(trouverRegle('/api/profil')).toMatchObject({ service: 'users', publique: false });
    expect(trouverRegle('/api/admin/comptes/abc/statut')).toMatchObject({ service: 'users', publique: false });
  });

  it("ne confond pas un préfixe avec le début d'un autre mot", () => {
    expect(trouverRegle('/api/authentification')).toBeUndefined();
    expect(trouverRegle('/api/inconnu')).toBeUndefined();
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

describe('estInterne', () => {
  it('reconnaît les routes internes', () => {
    expect(estInterne('/api/internal')).toBe(true);
    expect(estInterne('/api/internal/comptes/1')).toBe(true);
    expect(estInterne('/api/internals')).toBe(false);
  });
});
