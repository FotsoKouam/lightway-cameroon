import { DELAIS_PAR_DEFAUT, VALEURS_LOCALES, validerEnvironnement } from './environnement';

const DEV_MINIMAL = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://lightway:lightway_local@localhost:5432/lightway_carto',
  JWT_SECRET: 'secret-local',
};

const PRODUCTION_COMPLETE = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://u:p@db.neon.tech/carto',
  JWT_SECRET: 'x'.repeat(32),
  REDIS_URL: 'rediss://redis.example.com:6379',
  OSRM_URL: 'https://osrm.example.com',
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org',
  NOMINATIM_USER_AGENT: 'LightWayCameroon/1.0',
  USERS_INTERNAL_URL: 'https://users.example.com',
  INTERNAL_API_KEY: 'k'.repeat(32),
};

describe('validerEnvironnement', () => {
  it('en développement, applique les valeurs locales et les délais par défaut', () => {
    const env = validerEnvironnement(DEV_MINIMAL);

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3002,
      ...VALEURS_LOCALES,
      ...DELAIS_PAR_DEFAUT,
    });
    expect(env.INTERNAL_API_KEY).toBeUndefined();
  });

  it('considère le mode développement si NODE_ENV est absent', () => {
    const { NODE_ENV, ...sansMode } = DEV_MINIMAL;
    void NODE_ENV;
    expect(validerEnvironnement(sansMode).NODE_ENV).toBe('development');
  });

  it('en développement, exige DATABASE_URL et JWT_SECRET', () => {
    expect(() => validerEnvironnement({ NODE_ENV: 'development' })).toThrow(
      /DATABASE_URL est obligatoire[\s\S]*JWT_SECRET est obligatoire/,
    );
  });

  it('en test, n’exige rien (CI sans .env)', () => {
    expect(() => validerEnvironnement({ NODE_ENV: 'test' })).not.toThrow();
  });

  it('convertit les nombres et garde les variables non gérées', () => {
    const env = validerEnvironnement({ ...DEV_MINIMAL, PORT: '4000', OSRM_DELAI_MS: '2500', DIRECT_URL: 'x' });
    expect(env).toMatchObject({ PORT: 4000, OSRM_DELAI_MS: 2500, DIRECT_URL: 'x' });
  });

  it('refuse les formats invalides en listant tous les problèmes', () => {
    const appel = () =>
      validerEnvironnement({
        ...DEV_MINIMAL,
        NODE_ENV: 'prod',
        PORT: 'abc',
        OSRM_URL: 'localhost:5000',
        REDIS_URL: 'http://localhost:6379',
      });

    expect(appel).toThrow(/NODE_ENV doit valoir/);
    expect(appel).toThrow(/PORT doit être un entier/);
    expect(appel).toThrow(/OSRM_URL doit être une URL/);
    expect(appel).toThrow(/REDIS_URL doit être une URL redis: ou rediss:/);
  });

  it('en production, accepte une configuration complète', () => {
    expect(validerEnvironnement(PRODUCTION_COMPLETE)).toMatchObject({
      NODE_ENV: 'production',
      OSRM_URL: 'https://osrm.example.com',
    });
  });

  it('en production, n’applique aucune adresse locale par défaut', () => {
    const { OSRM_URL, REDIS_URL, USERS_INTERNAL_URL, ...incomplet } = PRODUCTION_COMPLETE;
    void [OSRM_URL, REDIS_URL, USERS_INTERNAL_URL];

    expect(() => validerEnvironnement(incomplet)).toThrow(
      /REDIS_URL est obligatoire[\s\S]*OSRM_URL est obligatoire[\s\S]*USERS_INTERNAL_URL est obligatoire/,
    );
  });

  it('en production, exige des secrets d’au moins 32 caractères', () => {
    expect(() => validerEnvironnement({ ...PRODUCTION_COMPLETE, JWT_SECRET: 'court' })).toThrow(
      /JWT_SECRET doit faire au moins 32 caractères/,
    );
  });
});
