import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InternalKeyGuard } from './internal-key.guard';

const CLE = 'k'.repeat(32);

const contexte = (entetes: Record<string, unknown>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers: entetes }) }) }) as unknown as ExecutionContext;

const garde = (cle?: string) => new InternalKeyGuard({ get: () => cle } as unknown as ConfigService);

describe('InternalKeyGuard', () => {
  it('laisse passer la bonne clé', () => {
    expect(garde(CLE).canActivate(contexte({ 'x-service-key': CLE }))).toBe(true);
  });

  it.each([
    ['sans clé', {}],
    ['avec une mauvaise clé', { 'x-service-key': 'mauvaise' }],
    ['avec la clé tronquée', { 'x-service-key': CLE.slice(1) }],
    ['avec un en-tête répété', { 'x-service-key': [CLE, CLE] }],
  ])('refuse un appel %s (401 UNAUTHENTICATED)', (_cas, entetes) => {
    expect(() => garde(CLE).canActivate(contexte(entetes))).toThrow(
      expect.objectContaining({ status: 401, response: expect.objectContaining({ code: 'UNAUTHENTICATED' }) }),
    );
  });

  it('ferme les routes internes quand la clé n’est pas configurée (403)', () => {
    expect(() => garde(undefined).canActivate(contexte({ 'x-service-key': '' }))).toThrow(
      expect.objectContaining({ status: 403, response: expect.objectContaining({ code: 'FORBIDDEN' }) }),
    );
  });
});
