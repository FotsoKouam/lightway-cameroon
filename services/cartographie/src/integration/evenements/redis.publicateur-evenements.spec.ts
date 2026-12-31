import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisPublicateurEvenements } from './redis.publicateur-evenements';

// Client ioredis simulé : aucune connexion réelle
const client = {
  on: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  publish: jest.fn(),
};
jest.mock('ioredis', () => ({ __esModule: true, default: jest.fn(() => client) }));

describe('RedisPublicateurEvenements', () => {
  let publicateur: RedisPublicateurEvenements;
  let erreur: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    erreur = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
    // Pauses nulles : les essais s'enchaînent sans attendre
    publicateur = new RedisPublicateurEvenements({ get: () => 'redis://redis.test:6379' } as unknown as ConfigService, [0, 0]);
  });

  afterEach(() => jest.restoreAllMocks());

  it('publie l’enveloppe JSON sur le canal de l’événement', async () => {
    client.publish.mockResolvedValue(1);

    const evenement = await publicateur.publier('point-routier.cree', { id: '42' });

    expect(client.publish).toHaveBeenCalledTimes(1);
    const [canal, message] = client.publish.mock.calls[0];
    expect(canal).toBe('cartographie.points');
    expect(JSON.parse(message)).toEqual(evenement);
    expect(evenement).toMatchObject({ type: 'point-routier.cree', source: 'cartographie', version: 1, donnees: { id: '42' } });
  });

  it('réessaie après un échec, avec le même identifiant', async () => {
    client.publish.mockRejectedValueOnce(new Error('Connection is closed.')).mockResolvedValueOnce(0);

    const evenement = await publicateur.publier('zone-dangereuse.desactivee', { id: '12' });

    expect(client.publish).toHaveBeenCalledTimes(2);
    expect(JSON.parse(client.publish.mock.calls[1][1]).id).toBe(evenement.id);
    expect(erreur).not.toHaveBeenCalled();
  });

  it('journalise après 3 échecs sans jamais lever d’erreur', async () => {
    client.publish.mockRejectedValue(new Error('Connection is closed.'));

    const evenement = await publicateur.publier('categorie.creee', { code: 'PEAGE' });

    expect(evenement.type).toBe('categorie.creee');
    expect(client.publish).toHaveBeenCalledTimes(3);
    expect(erreur).toHaveBeenCalledTimes(1);
    expect(erreur.mock.calls[0][0]).toContain(evenement.id);
  });

  it('démarre même si Redis est injoignable', async () => {
    client.connect.mockRejectedValue(new Error('connect ECONNREFUSED'));

    await expect(publicateur.onModuleInit()).resolves.toBeUndefined();
  });
});
