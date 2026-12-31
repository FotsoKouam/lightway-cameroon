import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheMemoire } from '../provisoires/cache.provisoire';
import { GestionnaireEvenementsRecus } from './gestionnaire-evenements-recus';
import { cleIdempotence, DUREE_MEMOIRE_IDEMPOTENCE_S, RecepteurEvenements } from './recepteur-evenements';

const enveloppe = (surcharge: object = {}) =>
  JSON.stringify({
    id: 'evt-1',
    type: 'evenement.danger-durable',
    source: 'communautaire',
    date: '2026-12-30T19:00:00.000Z',
    version: 1,
    donnees: { codeCategorie: 'NID_DE_POULE' },
    ...surcharge,
  });

describe('RecepteurEvenements', () => {
  let cache: CacheMemoire;
  let gestionnaire: jest.Mocked<GestionnaireEvenementsRecus>;
  let recepteur: RecepteurEvenements;
  let journaux: jest.SpyInstance[];

  beforeEach(() => {
    journaux = (['log', 'warn', 'error', 'debug'] as const).map((niveau) =>
      jest.spyOn(Logger.prototype, niveau).mockImplementation(() => undefined),
    );
    cache = new CacheMemoire();
    gestionnaire = {
      dangerDurable: jest.fn().mockResolvedValue(undefined),
      pointConfirme: jest.fn().mockResolvedValue(undefined),
      zoneProposee: jest.fn().mockResolvedValue(undefined),
    };
    recepteur = new RecepteurEvenements({ get: () => 'test' } as unknown as ConfigService, cache, gestionnaire);
  });

  afterEach(() => journaux.forEach((espion) => espion.mockRestore()));

  it('transmet chaque type reçu à la méthode correspondante', async () => {
    await recepteur.recevoir('communautaire.evenements', enveloppe());
    await recepteur.recevoir('communautaire.evenements', enveloppe({ id: 'evt-2', type: 'point-routier.confirme' }));
    await recepteur.recevoir('prevention.zones', enveloppe({ id: 'evt-3', type: 'zone.proposee', source: 'prevention' }));

    expect(gestionnaire.dangerDurable).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt-1' }));
    expect(gestionnaire.pointConfirme).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt-2' }));
    expect(gestionnaire.zoneProposee).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt-3' }));
  });

  it('ne traite qu’une fois un événement reçu deux fois (idempotence par id)', async () => {
    const ajouter = jest.spyOn(cache, 'ajouterSiAbsente');

    await recepteur.recevoir('communautaire.evenements', enveloppe());
    await recepteur.recevoir('communautaire.evenements', enveloppe());

    expect(gestionnaire.dangerDurable).toHaveBeenCalledTimes(1);
    expect(ajouter).toHaveBeenCalledWith(cleIdempotence('evt-1'), 'evenement.danger-durable', DUREE_MEMOIRE_IDEMPOTENCE_S);
  });

  it('traite une seule fois deux réceptions simultanées du même événement', async () => {
    await Promise.all([
      recepteur.recevoir('communautaire.evenements', enveloppe()),
      recepteur.recevoir('communautaire.evenements', enveloppe()),
    ]);

    expect(gestionnaire.dangerDurable).toHaveBeenCalledTimes(1);
  });

  it('ignore un message mal formé sans rien traiter ni lever d’erreur', async () => {
    await expect(recepteur.recevoir('communautaire.evenements', '{')).resolves.toBeUndefined();
    await expect(recepteur.recevoir('communautaire.evenements', enveloppe({ version: 2 }))).resolves.toBeUndefined();

    expect(gestionnaire.dangerDurable).not.toHaveBeenCalled();
    await expect(cache.lire(cleIdempotence('evt-1'))).resolves.toBeNull();
  });

  it('libère l’identifiant quand le traitement échoue, pour accepter une republication', async () => {
    gestionnaire.dangerDurable.mockRejectedValueOnce(new Error('base indisponible'));

    await expect(recepteur.recevoir('communautaire.evenements', enveloppe())).resolves.toBeUndefined();
    await expect(cache.lire(cleIdempotence('evt-1'))).resolves.toBeNull();

    await recepteur.recevoir('communautaire.evenements', enveloppe());
    expect(gestionnaire.dangerDurable).toHaveBeenCalledTimes(2);
  });

  it('n’ouvre aucune connexion Redis pendant les tests', async () => {
    recepteur.onModuleInit();
    await expect(recepteur.onModuleDestroy()).resolves.toBeUndefined();
  });
});
