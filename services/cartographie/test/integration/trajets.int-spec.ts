import { StatutTrajet, TypeLieu } from '@prisma/client';
import { PrismaService } from '../../src/db/prisma.service';
import { TrajetsRepository } from '../../src/trajets/trajets.repository';
import { Instruction, NouveauTrajet, Synthese } from '../../src/trajets/trajets.types';
import { creerLieu, ouvrirBase, versLeNord, viderTables } from './outils';

const YAOUNDE = { lat: 3.8667, lng: 11.5167 };

const INSTRUCTION: Instruction = {
  ordre: 1,
  type: 'DEPART',
  texteFr: 'Partez sur N3',
  texteEn: 'Head out on N3',
  nomRoute: 'N3',
  position: YAOUNDE,
  sortieRondPoint: null,
  distanceMetres: 5296,
  dureeSecondes: 540,
};

const SYNTHESE: Synthese = {
  distanceMetres: 5296,
  dureeEstimeeSecondes: 540,
  peages: 1,
  zonesDangereuses: 0,
  pointsRoutiers: { total: 0, parFamille: [] },
  lieux: { stationsService: 4, airesRepos: 0, hopitaux: 2, hotels: 3 },
  travaux: null,
  controlesSignales: null,
  zonesAccidentogenes: null,
  meteo: null,
  dateCalcul: '2026-12-30T21:00:00.000Z',
};

// Ligne droite de 200 sommets alignés : la simplification n'en garde que les deux bouts.
// Arrondi à 6 décimales, la précision du GeoJSON renvoyé.
const arrondi = (valeur: number) => Math.round(valeur * 1e6) / 1e6;
const LIGNE = {
  type: 'LineString' as const,
  coordinates: Array.from(
    { length: 200 },
    (_, i) => [arrondi(11.5167 + i * 0.0001), arrondi(3.8667 - i * 0.0002)] as [number, number],
  ),
};

// TrajetsRepository et contraintes de la table « Trajet » sur une vraie base PostGIS
describe('TrajetsRepository (PostGIS)', () => {
  let prisma: PrismaService;
  let depot: TrajetsRepository;
  let destination: number;

  const nouveau = (valeurs: Partial<NouveauTrajet> = {}): NouveauTrajet => ({
    compteId: 7,
    depart: YAOUNDE,
    capDepart: 270,
    lieuDestinationId: destination,
    geometrie: LIGNE,
    distanceMetres: 5296,
    dureeEstimeeSecondes: 540,
    instructions: [INSTRUCTION],
    synthese: SYNTHESE,
    ...valeurs,
  });

  beforeAll(async () => {
    prisma = await ouvrirBase();
    depot = new TrajetsRepository(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await viderTables(prisma);
    destination = await creerLieu(prisma, { nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, lat: 3.8284, lng: 11.5179 });
  });

  describe('creer / trouver', () => {
    it('enregistre un trajet PREPARE et le relit au format attendu, tracé simplifié', async () => {
      const id = await depot.creer(nouveau());

      const trajet = await depot.trouver(7, id);

      expect(trajet).toEqual({
        id,
        compteId: 7,
        statut: StatutTrajet.PREPARE,
        depart: YAOUNDE,
        lieuDestinationId: destination,
        geometrie: { type: 'LineString', coordinates: [LIGNE.coordinates[0], LIGNE.coordinates[199]] },
        distanceMetres: 5296,
        dureeEstimeeSecondes: 540,
        instructions: [INSTRUCTION],
        synthese: SYNTHESE,
        nbRecalculs: 0,
        distanceParcourueMetres: null,
        dateCreation: expect.any(Date),
        dateDebut: null,
        dateFin: null,
      });
      // Le tracé complet reste en base pour les calculs
      const [{ sommets }] = await prisma.$queryRaw<{ sommets: number }[]>`SELECT ST_NPoints(geometrie) AS sommets FROM "Trajet" WHERE id = ${id}`;
      expect(sommets).toBe(200);
    });

    it('garde une synthèse absente à null, et traite le trajet d’un autre compte comme inexistant', async () => {
      const id = await depot.creer(nouveau({ synthese: null }));

      await expect(depot.trouverSynthese(7, id)).resolves.toBeNull();
      await expect(depot.trouverSynthese(7, id + 1)).resolves.toBeUndefined();
      await expect(depot.trouver(8, id)).resolves.toBeNull();
      await expect(depot.trouverSynthese(8, id)).resolves.toBeUndefined();
      await expect(depot.trouverStatut(8, id)).resolves.toBeNull();
      await expect(depot.trouverStatut(7, id)).resolves.toBe(StatutTrajet.PREPARE);
    });

    it('refuse une destination inexistante (clé étrangère)', async () => {
      await expect(depot.creer(nouveau({ lieuDestinationId: 999 }))).rejects.toThrow(/foreign key|clé étrangère/i);
    });
  });

  describe('contraintes CHECK (migration trajets)', () => {
    it.each([
      ['un cap de 360°', { capDepart: 360 }],
      ['un cap négatif', { capDepart: -1 }],
      ['une distance négative', { distanceMetres: -5 }],
      ['une durée négative', { dureeEstimeeSecondes: -1 }],
    ])('refusent %s', async (_cas, valeurs) => {
      await expect(depot.creer(nouveau(valeurs))).rejects.toThrow(/Trajet_(capDepart|mesures)_check/);
    });

    it('refusent un statut sans les dates qui vont avec', async () => {
      const id = await depot.creer(nouveau());

      await expect(depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS)).rejects.toThrow(/Trajet_dates_statut_check/);
      await expect(
        depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.TERMINE, { dateDebut: new Date() }),
      ).rejects.toThrow(/Trajet_dates_statut_check/);
      await expect(
        depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date(), distanceParcourueMetres: -1 }),
      ).rejects.toThrow(/Trajet_mesures_check/);
    });
  });

  describe('changerStatut', () => {
    it('suit le cycle PREPARE → EN_COURS → TERMINE', async () => {
      const id = await depot.creer(nouveau());
      const dateDebut = new Date('2026-12-31T08:00:00.000Z');
      const dateFin = new Date('2026-12-31T11:00:00.000Z');

      await expect(depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut })).resolves.toBe(true);
      await expect(
        depot.changerStatut(7, id, StatutTrajet.EN_COURS, StatutTrajet.TERMINE, { dateFin, distanceParcourueMetres: 238_900 }),
      ).resolves.toBe(true);

      await expect(depot.trouver(7, id)).resolves.toMatchObject({
        statut: StatutTrajet.TERMINE,
        dateDebut,
        dateFin,
        distanceParcourueMetres: 238_900,
      });
    });

    it('ne laisse réussir qu’un seul de plusieurs démarrages simultanés', async () => {
      const id = await depot.creer(nouveau());

      const resultats = await Promise.all(
        Array.from({ length: 5 }, () =>
          depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() }),
        ),
      );

      expect(resultats.filter(Boolean)).toHaveLength(1);
    });

    it('ne touche ni au trajet d’un autre compte ni à un trajet dans un autre statut', async () => {
      const id = await depot.creer(nouveau());

      await expect(depot.changerStatut(8, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() })).resolves.toBe(false);
      await expect(depot.changerStatut(7, id, StatutTrajet.EN_COURS, StatutTrajet.TERMINE, { dateFin: new Date() })).resolves.toBe(false);
      await expect(depot.trouverStatut(7, id)).resolves.toBe(StatutTrajet.PREPARE);
    });
  });

  describe('remplacerItineraire', () => {
    const recalcul = {
      geometrie: { type: 'LineString' as const, coordinates: [[11.44, 3.9], [11.5179, 3.8284]] as [number, number][] },
      distanceMetres: 9000,
      dureeEstimeeSecondes: 800,
      instructions: [{ ...INSTRUCTION, texteFr: 'Reprenez l’itinéraire' }],
    };

    it('remplace l’itinéraire d’un trajet EN_COURS, compte le recalcul et garde la synthèse', async () => {
      const id = await depot.creer(nouveau());
      await depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() });

      await expect(depot.remplacerItineraire(7, id, recalcul)).resolves.toBe(true);
      await expect(depot.remplacerItineraire(7, id, recalcul)).resolves.toBe(true);

      await expect(depot.trouver(7, id)).resolves.toMatchObject({
        geometrie: recalcul.geometrie,
        distanceMetres: 9000,
        dureeEstimeeSecondes: 800,
        instructions: recalcul.instructions,
        nbRecalculs: 2,
        synthese: SYNTHESE,
        depart: YAOUNDE,
      });
    });

    it('refuse un trajet PREPARE ou d’un autre compte', async () => {
      const id = await depot.creer(nouveau());

      await expect(depot.remplacerItineraire(7, id, recalcul)).resolves.toBe(false);
      await depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() });
      await expect(depot.remplacerItineraire(8, id, recalcul)).resolves.toBe(false);
      await expect(depot.trouver(7, id)).resolves.toMatchObject({ nbRecalculs: 0, distanceMetres: 5296 });
    });
  });

  describe('supprimerCreesAvant (purge)', () => {
    it('supprime par lots les trajets créés avant la date, et eux seuls', async () => {
      const anciens = [];
      for (let i = 0; i < 5; i++) anciens.push(await depot.creer(nouveau()));
      const recent = await depot.creer(nouveau());
      await prisma.$executeRaw`UPDATE "Trajet" SET "dateCreation" = now() - interval '13 months' WHERE id = ANY(${anciens}::int[])`;
      const limite = new Date(Date.now() - 365 * 24 * 3600 * 1000);

      await expect(depot.supprimerCreesAvant(limite, 3)).resolves.toBe(3);
      await expect(depot.supprimerCreesAvant(limite, 3)).resolves.toBe(2);
      await expect(depot.supprimerCreesAvant(limite, 3)).resolves.toBe(0);

      await expect(depot.trouverStatut(7, recent)).resolves.toBe(StatutTrajet.PREPARE);
    });
  });

  describe('trouverPrepareRecent (envoi en double)', () => {
    const depuis = () => new Date(Date.now() - 10_000);

    it('retrouve le trajet PREPARE du compte vers ce lieu, parti à moins de 30 m', async () => {
      const id = await depot.creer(nouveau());
      const aVingtMetres = { lat: versLeNord(YAOUNDE.lat, 20), lng: YAOUNDE.lng };

      await expect(depot.trouverPrepareRecent(7, destination, aVingtMetres, depuis(), 30)).resolves.toBe(id);
    });

    it('ignore un autre compte, une autre destination, un départ trop loin, un trajet ancien ou démarré', async () => {
      const autreLieu = await creerLieu(prisma, { nom: 'Bastos', lat: 3.89, lng: 11.51 });
      const id = await depot.creer(nouveau());
      const aCinquanteMetres = { lat: versLeNord(YAOUNDE.lat, 50), lng: YAOUNDE.lng };

      await expect(depot.trouverPrepareRecent(8, destination, YAOUNDE, depuis(), 30)).resolves.toBeNull();
      await expect(depot.trouverPrepareRecent(7, autreLieu, YAOUNDE, depuis(), 30)).resolves.toBeNull();
      await expect(depot.trouverPrepareRecent(7, destination, aCinquanteMetres, depuis(), 30)).resolves.toBeNull();
      await expect(depot.trouverPrepareRecent(7, destination, YAOUNDE, new Date(Date.now() + 1000), 30)).resolves.toBeNull();

      await depot.changerStatut(7, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() });
      await expect(depot.trouverPrepareRecent(7, destination, YAOUNDE, depuis(), 30)).resolves.toBeNull();
    });

    it('renvoie le plus récent quand il y en a plusieurs', async () => {
      await depot.creer(nouveau());
      const dernier = await depot.creer(nouveau());

      await expect(depot.trouverPrepareRecent(7, destination, YAOUNDE, depuis(), 30)).resolves.toBe(dernier);
    });
  });
});
