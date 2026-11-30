import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { NatureCompte } from '@prisma/client';
import { DroitGuard } from './droit.guard';
import { InternalKeyGuard } from './internal-key.guard';
import { NatureGuard } from './nature.guard';

// Construit un contexte d'exécution minimal contenant la requête
function creerContexte(requete: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => requete }),
  } as unknown as ExecutionContext;
}

// Reflector qui renvoie toujours les métadonnées indiquées
function creerReflector(valeur: unknown): Reflector {
  return { getAllAndOverride: () => valeur } as unknown as Reflector;
}

describe('NatureGuard', () => {
  it('laisse passer une route sans @Natures', () => {
    expect(new NatureGuard(creerReflector(undefined)).canActivate(creerContexte({}))).toBe(true);
  });

  it('accepte la bonne nature et refuse les autres', () => {
    const guard = new NatureGuard(creerReflector([NatureCompte.ADMINISTRATEUR]));

    expect(guard.canActivate(creerContexte({ user: { nature: NatureCompte.ADMINISTRATEUR } }))).toBe(true);
    expect(() => guard.canActivate(creerContexte({ user: { nature: NatureCompte.CONDUCTEUR } }))).toThrow(
      ForbiddenException,
    );
  });

  it('exige un compte authentifié', () => {
    const guard = new NatureGuard(creerReflector([NatureCompte.ADMINISTRATEUR]));
    expect(() => guard.canActivate(creerContexte({}))).toThrow(UnauthorizedException);
  });
});

describe('DroitGuard', () => {
  it('exige tous les droits demandés', () => {
    const guard = new DroitGuard(creerReflector(['COMPTES_GERER', 'JOURNAL_CONSULTER']));

    expect(
      guard.canActivate(creerContexte({ user: { droits: ['COMPTES_GERER', 'JOURNAL_CONSULTER', 'AUTRE'] } })),
    ).toBe(true);
    expect(() => guard.canActivate(creerContexte({ user: { droits: ['COMPTES_GERER'] } }))).toThrow(
      'Droits insuffisants : JOURNAL_CONSULTER',
    );
  });
});

describe('InternalKeyGuard', () => {
  const avecCle = (cle?: string) => new InternalKeyGuard({ get: () => cle } as unknown as ConfigService);

  it('accepte la bonne clé', () => {
    expect(avecCle('cle-secrete').canActivate(creerContexte({ headers: { 'x-internal-key': 'cle-secrete' } }))).toBe(
      true,
    );
  });

  it('refuse une clé absente ou fausse', () => {
    expect(() => avecCle('cle-secrete').canActivate(creerContexte({ headers: {} }))).toThrow(UnauthorizedException);
    expect(() =>
      avecCle('cle-secrete').canActivate(creerContexte({ headers: { 'x-internal-key': 'mauvaise' } })),
    ).toThrow(UnauthorizedException);
  });

  it('refuse tout accès si la clé n’est pas configurée', () => {
    expect(() => avecCle(undefined).canActivate(creerContexte({ headers: { 'x-internal-key': '' } }))).toThrow(
      ForbiddenException,
    );
  });
});
