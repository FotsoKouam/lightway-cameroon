import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AdminGuard } from './admin.guard';

function creerContexte(requete: Record<string, unknown>): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => requete }) } as unknown as ExecutionContext;
}

describe('AdminGuard', () => {
  const guard = new AdminGuard();

  it('accepte un administrateur', () => {
    expect(guard.canActivate(creerContexte({ user: { nature: 'ADMINISTRATEUR' } }))).toBe(true);
  });

  it('refuse les autres natures', () => {
    expect(() => guard.canActivate(creerContexte({ user: { nature: 'CONDUCTEUR' } }))).toThrow(ForbiddenException);
  });

  it('exige un compte authentifié', () => {
    expect(() => guard.canActivate(creerContexte({}))).toThrow(UnauthorizedException);
  });
});
