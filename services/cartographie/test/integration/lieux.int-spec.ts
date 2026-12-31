import { TypeLieu } from '@prisma/client';
import { PrismaService } from '../../src/db/prisma.service';
import { LieuxRepository } from '../../src/lieux/lieux.repository';
import { creerLieu, ouvrirBase, versLEst, versLeNord, viderTables } from './outils';

// LieuxRepository sur une vraie base PostGIS : recherche par trigrammes (pg_trgm, unaccent,
// normaliser_texte), lieux le long d'un itinéraire (ST_Subdivide, ST_DWithin), géocodage.
describe('LieuxRepository (PostGIS)', () => {
  let prisma: PrismaService;
  let depot: LieuxRepository;

  beforeAll(async () => {
    prisma = await ouvrirBase();
    depot = new LieuxRepository(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(() => viderTables(prisma));

  describe('normaliser_texte (migration lieux)', () => {
    it('met en minuscules, retire les accents et réduit les espaces', async () => {
      const [{ texte }] = await prisma.$queryRaw<{ texte: string }[]>`
        SELECT normaliser_texte(${'  Lycée   Général  LECLERC '}) AS texte`;
      expect(texte).toBe('lycee general leclerc');
    });
  });

  describe('rechercher', () => {
    it('tolère les fautes, la casse et les accents', async () => {
      await creerLieu(prisma, { nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, lat: 3.8284, lng: 11.5179 });
      await creerLieu(prisma, { nom: 'Yaoundé', type: TypeLieu.VILLE, lat: 3.8667, lng: 11.5167, importance: 3 });
      await creerLieu(prisma, { nom: 'Bafoussam', type: TypeLieu.VILLE, lat: 5.4778, lng: 10.4176, importance: 3 });

      for (const texte of ['mvan', 'MVAN', 'mvn', 'total mvan']) {
        const [premier] = await depot.rechercher(texte, 5);
        expect(premier?.nom).toBe('Total Mvan');
      }
      expect((await depot.rechercher('yaounde', 5)).map((l) => l.nom)).toEqual(['Yaoundé']);
      expect(await depot.rechercher('garoua', 5)).toEqual([]);
    });

    it('place la ville avant les villages homonymes (importance)', async () => {
      await creerLieu(prisma, { nom: 'Douala', type: TypeLieu.QUARTIER, lat: 6.1, lng: 13.1, importance: 1 });
      const ville = await creerLieu(prisma, { nom: 'Douala', type: TypeLieu.VILLE, lat: 4.0429, lng: 9.7062, importance: 3 });
      await creerLieu(prisma, { nom: 'Douala', type: TypeLieu.QUARTIER, lat: 5.2, lng: 12.4, importance: 1 });

      const resultats = await depot.rechercher('douala', 3);

      expect(resultats[0].id).toBe(ville);
      expect(resultats).toHaveLength(3);
    });

    it('départage les noms identiques par la distance à la position donnée', async () => {
      const yaounde = { lat: 3.8667, lng: 11.5167 };
      const loin = await creerLieu(prisma, { nom: 'Pharmacie du Centre', lat: 4.05, lng: 9.7 });
      const proche = await creerLieu(prisma, { nom: 'Pharmacie du Centre', lat: 3.87, lng: 11.52 });

      expect((await depot.rechercher('pharmacie du centre', 2, yaounde)).map((l) => l.id)).toEqual([proche, loin]);
      // Sans position : ordre stable par identifiant
      expect((await depot.rechercher('pharmacie du centre', 2)).map((l) => l.id)).toEqual([loin, proche]);
    });

    it('respecte la limite, arrondit les coordonnées à 6 décimales et donne la pertinence', async () => {
      for (let i = 0; i < 4; i++) {
        await creerLieu(prisma, { nom: `Hôtel Mont Fébé ${i}`, type: TypeLieu.HOTEL, lat: 3.8999999999, lng: 11.4912345678 });
      }

      const resultats = await depot.rechercher('hotel mont febe', 2);

      expect(resultats).toHaveLength(2);
      expect(resultats[0]).toMatchObject({ type: 'HOTEL', position: { lat: 3.9, lng: 11.491235 }, adresse: null });
      expect(resultats[0].pertinence).toBeGreaterThan(0.5);
      expect(resultats[0].pertinence).toBeLessThanOrEqual(1);
    });

    it('n’abaisse le seuil de ressemblance que pour la recherche (SET LOCAL)', async () => {
      await depot.rechercher('mvan', 5);

      const [{ seuil }] = await prisma.$queryRaw<{ seuil: string }[]>`SELECT current_setting('pg_trgm.word_similarity_threshold') AS seuil`;
      expect(Number(seuil)).toBe(0.6);
    });
  });

  describe('trouverParIds / trouverParId', () => {
    it('renvoie les lieux connus et ignore les identifiants inconnus', async () => {
      const a = await creerLieu(prisma, { nom: 'Aéroport de Nsimalen', lat: 3.7226, lng: 11.5533, adresse: 'Yaoundé' });
      const b = await creerLieu(prisma, { nom: 'Gare de Bessengue', lat: 4.0573, lng: 9.7058 });

      const lieux = await depot.trouverParIds([b, 999, a]);

      expect(lieux.map((l) => l.id).sort()).toEqual([a, b].sort());
      expect(lieux.find((l) => l.id === a)).toEqual({
        id: a,
        nom: 'Aéroport de Nsimalen',
        type: 'AUTRE',
        position: { lat: 3.7226, lng: 11.5533 },
        adresse: 'Yaoundé',
      });
      await expect(depot.trouverParIds([])).resolves.toEqual([]);
      await expect(depot.trouverParId(999)).resolves.toBeNull();
    });
  });

  describe('enregistrerGeocodes', () => {
    const geocode = (idOsm: string, nom: string) => ({
      idOsm,
      nom,
      type: TypeLieu.AUTRE,
      position: { lat: 3.86, lng: 11.5 },
      adresse: 'Yaoundé',
      importance: 0,
    });

    it('enregistre les lieux de Nominatim et les renvoie dans l’ordre reçu, avec leur pertinence', async () => {
      const lieux = await depot.enregistrerGeocodes(
        [geocode('W12', 'Université de Yaoundé I'), geocode('N34', 'Lycée Général Leclerc')],
        'lycee leclerc',
      );

      expect(lieux.map((l) => l.nom)).toEqual(['Université de Yaoundé I', 'Lycée Général Leclerc']);
      expect(lieux[1].pertinence).toBeGreaterThan(lieux[0].pertinence);
      // Retrouvés ensuite par la recherche locale
      expect((await depot.rechercher('universite yaounde', 5)).map((l) => l.id)).toEqual([lieux[0].id]);
    });

    it('garde tel quel un lieu déjà connu par son identifiant OSM (pas de doublon)', async () => {
      const [premier] = await depot.enregistrerGeocodes([geocode('N34', 'Lycée Général Leclerc')], 'leclerc');

      const [revu] = await depot.enregistrerGeocodes([geocode('N34', 'Nom changé')], 'leclerc');

      expect(revu).toMatchObject({ id: premier.id, nom: 'Lycée Général Leclerc' });
      const [{ nombre }] = await prisma.$queryRaw<{ nombre: bigint }[]>`SELECT count(*) AS nombre FROM "Lieu"`;
      expect(Number(nombre)).toBe(1);
    });
  });

  describe('compterLeLong', () => {
    // Route est-ouest à la latitude de Yaoundé, sur environ 22 km, en 60 sommets
    // (donc découpée en plusieurs morceaux par ST_Subdivide)
    const LAT = 3.85;
    const route = {
      type: 'LineString' as const,
      coordinates: Array.from({ length: 60 }, (_, i) => [11.3 + i * 0.0033, LAT] as [number, number]),
    };

    it('compte les services à moins de 2 km et les péages à moins de 30 m de l’itinéraire', async () => {
      const lng = 11.35;
      await creerLieu(prisma, { nom: 'Station à 1,5 km', type: TypeLieu.STATION_SERVICE, lat: versLeNord(LAT, 1500), lng });
      await creerLieu(prisma, { nom: 'Station à 3 km', type: TypeLieu.STATION_SERVICE, lat: versLeNord(LAT, 3000), lng });
      await creerLieu(prisma, { nom: 'Hôpital à 500 m', type: TypeLieu.HOPITAL, lat: versLeNord(LAT, -500), lng });
      await creerLieu(prisma, { nom: 'Hôtel', type: TypeLieu.HOTEL, lat: LAT, lng: 11.4 });
      await creerLieu(prisma, { nom: 'Aire de repos', type: TypeLieu.AIRE_REPOS, lat: versLeNord(LAT, 1900), lng: 11.45 });
      await creerLieu(prisma, { nom: 'Péage sur la route', type: TypeLieu.PEAGE, lat: versLeNord(LAT, 20), lng: 11.42 });
      await creerLieu(prisma, { nom: 'Péage à 100 m', type: TypeLieu.PEAGE, lat: versLeNord(LAT, 100), lng: 11.43 });
      await creerLieu(prisma, { nom: 'Quartier sur la route', type: TypeLieu.QUARTIER, lat: LAT, lng: 11.41 });
      // Au-delà du bout de la route (environ 3 km à l'est du dernier sommet)
      await creerLieu(prisma, { nom: 'Station après la fin', type: TypeLieu.STATION_SERVICE, lat: LAT, lng: versLEst(11.4947, LAT, 3000) });

      await expect(depot.compterLeLong(route)).resolves.toEqual({
        stationsService: 1,
        airesRepos: 1,
        hopitaux: 1,
        hotels: 1,
        peages: 1,
      });
    });

    it('ne compte qu’une fois un lieu proche de plusieurs morceaux de l’itinéraire', async () => {
      // Sur la route même : à moins de 2 km de plusieurs morceaux à la fois
      await creerLieu(prisma, { nom: 'Station centrale', type: TypeLieu.STATION_SERVICE, lat: LAT, lng: 11.399 });

      await expect(depot.compterLeLong(route)).resolves.toMatchObject({ stationsService: 1 });
    });

    it('renvoie des zéros sans aucun lieu', async () => {
      await expect(depot.compterLeLong(route)).resolves.toEqual({ stationsService: 0, airesRepos: 0, hopitaux: 0, hotels: 0, peages: 0 });
    });
  });
});
