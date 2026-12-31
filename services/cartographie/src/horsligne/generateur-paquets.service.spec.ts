import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { DonneesInternes } from '../integration/interne/donnees-internes';
import { decompresser, empreinteDonnees, sha256 } from './construction-paquet';
import {
  DELAI_PREMIERE_GENERATION_MS,
  GenerateurPaquetsService,
  INTERVALLE_GENERATION_MS,
} from './generateur-paquets.service';
import { HorsligneRepository, MetadonneesPaquet } from './horsligne.repository';
import { PaquetComplet } from './horsligne.types';

const ZONE = { id: 2, code: 'centre', nom: 'Centre', bbox: { ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 } };
const LIEU = {
  id: 1,
  nom: 'Hôpital Central',
  type: 'HOPITAL' as const,
  position: { lat: 3.87, lng: 11.51 },
  adresse: null,
  importance: 0,
};
const meta = (version: number, empreinte: string): MetadonneesPaquet => ({
  version,
  taille: 10,
  empreinte: 'e',
  empreinteDonnees: empreinte,
  dateGeneration: new Date(),
  nombreLieux: 1,
  nombrePoints: 0,
  nombreZones: 0,
});

describe('GenerateurPaquetsService', () => {
  let depot: Record<'listerZones' | 'derniereVersion' | 'enregistrer' | 'lieuxDansEmprise', jest.Mock>;
  let donnees: Record<'pointsAlertables' | 'zonesDangereuses', jest.Mock>;

  const creer = (mode = 'development') =>
    new GenerateurPaquetsService(
      depot as unknown as HorsligneRepository,
      donnees as unknown as DonneesInternes,
      { get: () => mode } as unknown as ConfigService,
    );

  const empreinteActuelle = () => empreinteDonnees({ lieux: [LIEU], pointsRoutiers: [], zonesDangereuses: [] });

  beforeEach(() => {
    depot = {
      listerZones: jest.fn().mockResolvedValue([{ ...ZONE, paquet: null }]),
      derniereVersion: jest.fn().mockResolvedValue(null),
      enregistrer: jest.fn().mockResolvedValue(undefined),
      lieuxDansEmprise: jest.fn().mockResolvedValue([LIEU]),
    };
    donnees = { pointsAlertables: jest.fn().mockResolvedValue([]), zonesDangereuses: jest.fn().mockResolvedValue([]) };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('crée la version 1, avec les données de l’emprise de la zone', async () => {
    depot.derniereVersion.mockResolvedValueOnce(null).mockResolvedValueOnce(meta(1, empreinteActuelle()));

    const resultat = await creer().generer(ZONE);

    expect(resultat.version).toBe(1);
    expect(depot.lieuxDansEmprise).toHaveBeenCalledWith(ZONE.bbox);
    expect(donnees.pointsAlertables).toHaveBeenCalledWith({ bbox: ZONE.bbox });
    expect(donnees.zonesDangereuses).toHaveBeenCalledWith(ZONE.bbox);
    const enregistre = depot.enregistrer.mock.calls[0][0];
    expect(enregistre).toMatchObject({
      zoneId: 2,
      version: 1,
      empreinteDonnees: empreinteActuelle(),
      nombreLieux: 1,
      nombrePoints: 0,
      nombreZones: 0,
    });
    expect(enregistre.empreinte).toBe(sha256(enregistre.contenu));
    expect(decompresser<PaquetComplet>(enregistre.contenu)).toMatchObject({
      type: 'complet',
      version: 1,
      lieux: [LIEU],
    });
  });

  it('ne crée pas de version si les données n’ont pas changé', async () => {
    const precedente = meta(4, empreinteActuelle());
    depot.derniereVersion.mockResolvedValue(precedente);

    await expect(creer().generer(ZONE)).resolves.toBe(precedente);
    expect(depot.enregistrer).not.toHaveBeenCalled();
  });

  it('crée la version suivante si les données ont changé', async () => {
    depot.derniereVersion
      .mockResolvedValueOnce(meta(4, 'ancienne'))
      .mockResolvedValueOnce(meta(5, empreinteActuelle()));

    await expect(creer().generer(ZONE)).resolves.toMatchObject({ version: 5 });
    expect(depot.enregistrer).toHaveBeenCalledWith(expect.objectContaining({ version: 5 }));
  });

  it('garde la version d’une autre instance arrivée avant (P2002)', async () => {
    const autre = meta(1, empreinteActuelle());
    depot.derniereVersion.mockResolvedValueOnce(null).mockResolvedValueOnce(autre);
    depot.enregistrer.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5.22.0' }),
    );

    await expect(creer().generer(ZONE)).resolves.toBe(autre);
  });

  it('propage toute autre erreur d’enregistrement', async () => {
    depot.enregistrer.mockRejectedValue(new Error('base perdue'));

    await expect(creer().generer(ZONE)).rejects.toThrow('base perdue');
  });

  it('propage P2002 si la version gagnante est introuvable', async () => {
    depot.enregistrer.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5.22.0' }),
    );

    await expect(creer().generer(ZONE)).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('ne lance qu’une génération à la fois par zone', async () => {
    depot.derniereVersion.mockResolvedValueOnce(null).mockResolvedValueOnce(meta(1, empreinteActuelle()));
    const service = creer();

    const [a, b] = await Promise.all([service.generer(ZONE), service.generer(ZONE)]);

    expect(a).toBe(b);
    expect(depot.enregistrer).toHaveBeenCalledTimes(1);
  });

  it('génère toutes les zones et compte les nouvelles versions', async () => {
    depot.listerZones.mockResolvedValue([
      { ...ZONE, paquet: meta(4, empreinteActuelle()) },
      { ...ZONE, id: 3, code: 'littoral', paquet: null },
    ]);
    depot.derniereVersion
      .mockResolvedValueOnce(meta(4, empreinteActuelle()))
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(meta(1, empreinteActuelle()));

    await expect(creer().genererTout()).resolves.toBe(1);
    expect(Logger.prototype.log).toHaveBeenCalledWith('1 nouvelle(s) version(s) de paquet générée(s)');
  });

  it('ne lève jamais d’erreur pendant la génération de toutes les zones', async () => {
    depot.listerZones.mockRejectedValue(new Error('connexion perdue'));

    await expect(creer().genererTout()).resolves.toBe(0);
    expect(Logger.prototype.warn).toHaveBeenCalledWith('Génération interrompue : connexion perdue');

    depot.listerZones.mockRejectedValue('panne');
    await creer().genererTout();
    expect(Logger.prototype.warn).toHaveBeenCalledWith('Génération interrompue : panne');
  });

  it('génère 2 minutes après le démarrage puis toutes les 6 heures, jusqu’à l’arrêt', async () => {
    jest.useFakeTimers();
    depot.listerZones.mockResolvedValue([]);
    const service = creer();

    service.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(DELAI_PREMIERE_GENERATION_MS);
    expect(depot.listerZones).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(INTERVALLE_GENERATION_MS);
    expect(depot.listerZones).toHaveBeenCalledTimes(2);

    service.onApplicationShutdown();
    await jest.advanceTimersByTimeAsync(INTERVALLE_GENERATION_MS);
    expect(depot.listerZones).toHaveBeenCalledTimes(2);
  });

  it('ne programme rien pendant les tests', async () => {
    jest.useFakeTimers();
    creer('test').onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(INTERVALLE_GENERATION_MS);
    expect(depot.listerZones).not.toHaveBeenCalled();
  });
});
