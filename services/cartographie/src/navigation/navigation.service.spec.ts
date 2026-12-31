import { HttpStatus } from '@nestjs/common';
import { StatutTrajet, TypeLieu } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { ItineraireIntrouvable, ServiceExterieurIndisponible } from '../integration/erreurs-integration';
import { FournisseurItineraire, Itineraire } from '../integration/itineraire/fournisseur-itineraire';
import { Lieu } from '../lieux/lieux.types';
import { TrajetsRepository } from '../trajets/trajets.repository';
import { TrajetsService } from '../trajets/trajets.service';
import { NavigationService } from './navigation.service';

const COMPTE = 7;
const DOUALA: Lieu = { id: 4901, nom: 'Douala', type: TypeLieu.VILLE, position: { lat: 4.0429, lng: 9.7062 }, adresse: null };
const MBANKOMO = { lat: 3.7836, lng: 11.3836 };
const ITINERAIRE: Itineraire = {
  geometrie: { type: 'LineString', coordinates: [[11.3804, 3.7817], [9.7062, 4.0429]] },
  distanceMetres: 221200,
  dureeSecondes: 9600,
  etapes: [
    { typeManoeuvre: 'DEPART', position: MBANKOMO, nomRoute: 'N3', sortieRondPoint: null, distanceMetres: 221200, dureeSecondes: 9600 },
    { typeManoeuvre: 'ARRIVEE', position: DOUALA.position, nomRoute: null, sortieRondPoint: null, distanceMetres: 0, dureeSecondes: 0 },
  ],
};
const REPONSE = { id: 3, statut: 'EN_COURS' };

async function attendreErreur(promesse: Promise<unknown>, statut: number, code: CodeErreur, message?: string) {
  const erreur = await promesse.catch((e: unknown) => e);
  expect(erreur).toBeInstanceOf(ErreurApi);
  expect((erreur as ErreurApi).getStatus()).toBe(statut);
  expect((erreur as ErreurApi).getResponse()).toMatchObject({ code, ...(message ? { message } : {}) });
}

describe('NavigationService', () => {
  let depot: { trouver: jest.Mock; trouverStatut: jest.Mock; changerStatut: jest.Mock; remplacerItineraire: jest.Mock };
  let trajets: { lire: jest.Mock; destination: jest.Mock };
  let itineraires: { calculerItineraire: jest.Mock };
  let service: NavigationService;

  beforeEach(() => {
    depot = {
      trouver: jest.fn().mockResolvedValue({ id: 3, statut: StatutTrajet.EN_COURS, lieuDestinationId: DOUALA.id }),
      trouverStatut: jest.fn(),
      changerStatut: jest.fn().mockResolvedValue(true),
      remplacerItineraire: jest.fn().mockResolvedValue(true),
    };
    trajets = { lire: jest.fn().mockResolvedValue(REPONSE), destination: jest.fn().mockResolvedValue(DOUALA) };
    itineraires = { calculerItineraire: jest.fn().mockResolvedValue(ITINERAIRE) };
    service = new NavigationService(
      depot as unknown as TrajetsRepository,
      trajets as unknown as TrajetsService,
      itineraires as unknown as FournisseurItineraire,
    );
  });

  describe('demarrer', () => {
    it('passe de PREPARE à EN_COURS avec la date de début et renvoie le trajet', async () => {
      await expect(service.demarrer(COMPTE, 3)).resolves.toBe(REPONSE);

      expect(depot.changerStatut).toHaveBeenCalledWith(COMPTE, 3, 'PREPARE', 'EN_COURS', { dateDebut: expect.any(Date) });
      expect(trajets.lire).toHaveBeenCalledWith(COMPTE, 3);
    });

    it('répond 409 si le trajet n’est plus PREPARE, 404 s’il n’existe pas pour ce compte', async () => {
      depot.changerStatut.mockResolvedValue(false);
      depot.trouverStatut.mockResolvedValueOnce(StatutTrajet.EN_COURS).mockResolvedValueOnce(null);

      await attendreErreur(
        service.demarrer(COMPTE, 3),
        HttpStatus.CONFLICT,
        CodeErreur.CONFLICT,
        'Opération impossible : le trajet est en cours (il doit être préparé).',
      );
      await attendreErreur(service.demarrer(COMPTE, 3), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Trajet introuvable.');
      expect(trajets.lire).not.toHaveBeenCalled();
    });
  });

  describe('terminer', () => {
    it.each([StatutTrajet.TERMINE, StatutTrajet.ABANDONNE] as const)('passe de EN_COURS à %s avec la date de fin', async (statut) => {
      await service.terminer(COMPTE, 3, { statut, distanceParcourueMetres: 238900 });

      expect(depot.changerStatut).toHaveBeenCalledWith(COMPTE, 3, 'EN_COURS', statut, {
        dateFin: expect.any(Date),
        distanceParcourueMetres: 238900,
      });
    });

    it('enregistre une distance parcourue absente comme null', async () => {
      await service.terminer(COMPTE, 3, { statut: StatutTrajet.ABANDONNE });

      expect(depot.changerStatut.mock.calls[0][4].distanceParcourueMetres).toBeNull();
    });

    it('répond 409 si le trajet n’est pas EN_COURS', async () => {
      depot.changerStatut.mockResolvedValue(false);
      depot.trouverStatut.mockResolvedValue(StatutTrajet.TERMINE);

      await attendreErreur(service.terminer(COMPTE, 3, { statut: StatutTrajet.ABANDONNE }), HttpStatus.CONFLICT, CodeErreur.CONFLICT);
    });
  });

  describe('recalculer', () => {
    it('calcule depuis la position et le cap, vers la même destination, et remplace l’itinéraire', async () => {
      await expect(service.recalculer(COMPTE, 3, { position: MBANKOMO, cap: 245 })).resolves.toBe(REPONSE);

      expect(itineraires.calculerItineraire).toHaveBeenCalledWith({ depart: MBANKOMO, arrivee: DOUALA.position, capDepart: 245 });
      const [compte, id, nouveau] = depot.remplacerItineraire.mock.calls[0];
      expect([compte, id]).toEqual([COMPTE, 3]);
      expect(nouveau).toMatchObject({ geometrie: ITINERAIRE.geometrie, distanceMetres: 221200, dureeEstimeeSecondes: 9600 });
      expect(nouveau.instructions[0].texteFr).toBe("Reprenez l'itinéraire sur N3");
      expect(nouveau).not.toHaveProperty('synthese');
    });

    it('refuse un trajet absent (404) ou pas EN_COURS (409) sans appeler OSRM', async () => {
      depot.trouver.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 3, statut: StatutTrajet.PREPARE, lieuDestinationId: DOUALA.id });

      await attendreErreur(service.recalculer(COMPTE, 3, { position: MBANKOMO, cap: 245 }), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND);
      await attendreErreur(service.recalculer(COMPTE, 3, { position: MBANKOMO, cap: 245 }), HttpStatus.CONFLICT, CodeErreur.CONFLICT);
      expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
    });

    it.each<[string, unknown, number]>([
      ['aucun itinéraire', new ItineraireIntrouvable('depart'), HttpStatus.NOT_FOUND],
      ['OSRM en panne', new ServiceExterieurIndisponible('osrm'), HttpStatus.SERVICE_UNAVAILABLE],
    ])('traduit « %s » sans toucher au trajet', async (_cas, erreur, statut) => {
      itineraires.calculerItineraire.mockRejectedValue(erreur);

      const resultat = await service.recalculer(COMPTE, 3, { position: MBANKOMO, cap: 245 }).catch((e: unknown) => e);

      expect((resultat as ErreurApi).getStatus()).toBe(statut);
      expect(depot.remplacerItineraire).not.toHaveBeenCalled();
    });

    it('répond 409 si le trajet a été terminé pendant le calcul', async () => {
      depot.remplacerItineraire.mockResolvedValue(false);
      depot.trouverStatut.mockResolvedValue(StatutTrajet.TERMINE);

      await attendreErreur(service.recalculer(COMPTE, 3, { position: MBANKOMO, cap: 245 }), HttpStatus.CONFLICT, CodeErreur.CONFLICT);
      expect(trajets.lire).not.toHaveBeenCalled();
    });
  });
});
