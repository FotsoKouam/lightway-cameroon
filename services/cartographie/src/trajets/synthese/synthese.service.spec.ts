import { Logger } from '@nestjs/common';
import { ClientCommunautaire, ClientPrevention } from '../../integration/autres-services/clients-phases-ulterieures';
import { Itineraire } from '../../integration/itineraire/fournisseur-itineraire';
import { LieuxRepository } from '../../lieux/lieux.repository';
import { DonneesReseauSynthese } from './donnees-reseau-synthese';
import { SyntheseService } from './synthese.service';

const ITINERAIRE: Itineraire = {
  geometrie: { type: 'LineString', coordinates: [[11.5167, 3.8667], [9.7062, 4.0429]] },
  distanceMetres: 239600,
  dureeSecondes: 10380,
  etapes: [],
};
const MAINTENANT = new Date('2026-12-30T21:00:00.000Z');

describe('SyntheseService', () => {
  let lieux: { compterLeLong: jest.Mock };
  let reseau: { pointsRoutiersParFamille: jest.Mock; zonesDangereusesLeLong: jest.Mock };
  let communautaire: { evenementsActifsLeLong: jest.Mock };
  let prevention: { informationsLeLong: jest.Mock };
  let service: SyntheseService;

  beforeEach(() => {
    lieux = { compterLeLong: jest.fn().mockResolvedValue({ stationsService: 35, airesRepos: 1, hopitaux: 40, hotels: 60, peages: 2 }) };
    reseau = { pointsRoutiersParFamille: jest.fn().mockResolvedValue([]), zonesDangereusesLeLong: jest.fn().mockResolvedValue(0) };
    communautaire = { evenementsActifsLeLong: jest.fn().mockResolvedValue(null) };
    prevention = { informationsLeLong: jest.fn().mockResolvedValue(null) };
    service = new SyntheseService(
      lieux as unknown as LieuxRepository,
      reseau as unknown as DonneesReseauSynthese,
      communautaire as unknown as ClientCommunautaire,
      prevention as unknown as ClientPrevention,
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('remplit la partie statique et laisse null les phases 2 et 3 non réalisées', async () => {
    await expect(service.calculer(ITINERAIRE, MAINTENANT)).resolves.toEqual({
      distanceMetres: 239600,
      dureeEstimeeSecondes: 10380,
      peages: 2,
      zonesDangereuses: 0,
      pointsRoutiers: { total: 0, parFamille: [] },
      lieux: { stationsService: 35, airesRepos: 1, hopitaux: 40, hotels: 60 },
      travaux: null,
      controlesSignales: null,
      zonesAccidentogenes: null,
      meteo: null,
      dateCalcul: '2026-12-30T21:00:00.000Z',
    });
    for (const appel of [lieux.compterLeLong, reseau.pointsRoutiersParFamille, reseau.zonesDangereusesLeLong, communautaire.evenementsActifsLeLong, prevention.informationsLeLong]) {
      expect(appel).toHaveBeenCalledWith(ITINERAIRE.geometrie);
    }
  });

  it('totalise les points routiers et trie les familles (exemple du contrat)', async () => {
    reseau.pointsRoutiersParFamille.mockResolvedValue([
      { famille: 'CONTROLE', nombre: 3 },
      { famille: 'SIGNALISATION', nombre: 5 },
      { famille: 'VIDE', nombre: 0 },
      { famille: 'INFRASTRUCTURE', nombre: 4 },
    ]);
    reseau.zonesDangereusesLeLong.mockResolvedValue(7);

    const synthese = await service.calculer(ITINERAIRE, MAINTENANT);

    expect(synthese.pointsRoutiers).toEqual({
      total: 12,
      parFamille: [
        { famille: 'SIGNALISATION', nombre: 5 },
        { famille: 'INFRASTRUCTURE', nombre: 4 },
        { famille: 'CONTROLE', nombre: 3 },
      ],
    });
    expect(synthese.zonesDangereuses).toBe(7);
  });

  it('reprend les informations des phases 2 et 3 quand elles existent', async () => {
    communautaire.evenementsActifsLeLong.mockResolvedValue({ travaux: 2, controlesSignales: 1 });
    prevention.informationsLeLong.mockResolvedValue({ zonesAccidentogenes: 4, meteo: 'Pluie' });

    await expect(service.calculer(ITINERAIRE, MAINTENANT)).resolves.toMatchObject({
      travaux: 2,
      controlesSignales: 1,
      zonesAccidentogenes: 4,
      meteo: 'Pluie',
    });
  });

  it('met null, sans échouer, si un service des phases 2 ou 3 est en panne', async () => {
    communautaire.evenementsActifsLeLong.mockRejectedValue(new Error('délai dépassé'));
    prevention.informationsLeLong.mockRejectedValue(new Error('connexion refusée'));

    await expect(service.calculer(ITINERAIRE, MAINTENANT)).resolves.toMatchObject({
      travaux: null,
      controlesSignales: null,
      zonesAccidentogenes: null,
      meteo: null,
      peages: 2,
    });
  });

  it('échoue si la base de la cartographie est en panne (partie statique obligatoire)', async () => {
    lieux.compterLeLong.mockRejectedValue(new Error('base en panne'));

    await expect(service.calculer(ITINERAIRE, MAINTENANT)).rejects.toThrow('base en panne');
  });
});
