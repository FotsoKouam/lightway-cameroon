import { HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { estBaseIndisponible, FiltreExceptions } from './filtre-exceptions.filter';

const erreurConnue = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(`Erreur ${code}`, { code, clientVersion: '5.22.0' });

describe('FiltreExceptions', () => {
  const filtre = new FiltreExceptions();
  let journaux: jest.SpyInstance[];

  beforeEach(() => {
    journaux = (['warn', 'error'] as const).map((niveau) =>
      jest.spyOn(Logger.prototype, niveau).mockImplementation(() => undefined),
    );
  });

  afterEach(() => journaux.forEach((espion) => espion.mockRestore()));

  it.each(['P1001', 'P1002', 'P1008', 'P1017', 'P2024'])('traduit une base indisponible (%s) en 503 avec un délai', (code) => {
    expect(filtre.construireReponse(erreurConnue(code))).toEqual({
      statut: 503,
      corps: { code: 'SERVICE_UNAVAILABLE', message: expect.any(String), retryAfterSeconds: 5 },
    });
  });

  it('traduit une base injoignable au démarrage de Prisma en 503', () => {
    const erreur = new Prisma.PrismaClientInitializationError("Can't reach database server", '5.22.0');

    expect(estBaseIndisponible(erreur)).toBe(true);
    expect(filtre.construireReponse(erreur).statut).toBe(503);
  });

  it('garde les autres erreurs Prisma en 500 (erreur du code, pas une panne)', () => {
    expect(estBaseIndisponible(erreurConnue('P2002'))).toBe(false);
    expect(filtre.construireReponse(erreurConnue('P2002'))).toEqual({
      statut: 500,
      corps: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur' },
    });
  });

  it('traduit un corps trop volumineux refusé par Express en 413 VALIDATION_ERROR', () => {
    const erreur = Object.assign(new Error('request entity too large'), { status: 413, type: 'entity.too.large' });

    expect(filtre.construireReponse(erreur)).toEqual({
      statut: 413,
      corps: { code: 'VALIDATION_ERROR', message: 'Le corps de la requête est trop volumineux.' },
    });
  });

  it('donne le code TOO_MANY_REQUESTS à un 429 standard', () => {
    expect(filtre.construireReponse(new HttpException('Too Many Requests', 429)).corps.code).toBe('TOO_MANY_REQUESTS');
  });

  it('ajoute l’en-tête Retry-After quand le corps porte un délai', () => {
    const reponse = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
    const hote = { switchToHttp: () => ({ getResponse: () => reponse }) };

    filtre.catch(erreurConnue('P1001'), hote as never);

    expect(reponse.setHeader).toHaveBeenCalledWith('Retry-After', '5');
    expect(reponse.status).toHaveBeenCalledWith(503);
  });
});
