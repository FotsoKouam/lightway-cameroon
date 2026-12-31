import { Response } from 'express';
import { AppController } from './app.controller';
import { Disponibilite, DisponibiliteService } from './sante/disponibilite.service';

const avecEtat = (etat: Disponibilite) =>
  new AppController({ verifier: async () => etat } as unknown as DisponibiliteService);

describe('AppController', () => {
  it('GET /health répond { status: "ok" }', () => {
    expect(avecEtat({} as Disponibilite).health()).toEqual({ status: 'ok' });
  });

  it('GET /health/ready répond 200 tant que la base répond, même en mode dégradé', async () => {
    const res = { status: jest.fn() } as unknown as Response;
    const etat: Disponibilite = { status: 'degrade', dependances: { base: 'ok', redis: 'indisponible', osrm: 'ok' } };

    await expect(avecEtat(etat).ready(res)).resolves.toEqual(etat);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('GET /health/ready répond 503 quand la base ne répond pas', async () => {
    const res = { status: jest.fn() } as unknown as Response;
    const etat: Disponibilite = { status: 'indisponible', dependances: { base: 'indisponible', redis: 'ok', osrm: 'ok' } };

    await avecEtat(etat).ready(res);
    expect(res.status).toHaveBeenCalledWith(503);
  });
});
