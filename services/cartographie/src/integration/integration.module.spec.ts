import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ClientCommunautaire, ClientPrevention } from './autres-services/clients-phases-ulterieures';
import { Cache } from './cache/cache';
import { NominatimGeocodeur } from './geocodage/nominatim.geocodeur';
import { CacheMemoire } from './provisoires/cache.provisoire';
import { CANAL_PAR_EVENEMENT, creerEvenement, VERSION_FORMAT_EVENEMENT } from './evenements/evenements.types';
import { PublicateurEvenements } from './evenements/publicateur-evenements';
import { Geocodeur } from './geocodage/geocodeur';
import { IntegrationModule } from './integration.module';
import { FournisseurItineraire } from './itineraire/fournisseur-itineraire';
import { OsrmFournisseurItineraire } from './itineraire/osrm.fournisseur-itineraire';
import { distanceMetres as distanceVolOiseauMetres } from '../common/geo';
import { FournisseurItineraireProvisoire } from './provisoires/fournisseur-itineraire.provisoire';
import { ClientUtilisateurs } from './utilisateurs/client-utilisateurs';

const YAOUNDE = { lat: 3.8667, lng: 11.5167 };
const DOUALA = { lat: 4.0511, lng: 9.7043 };

describe('IntegrationModule (M9)', () => {
  let module: Awaited<ReturnType<ReturnType<typeof Test.createTestingModule>['compile']>>;

  beforeAll(async () => {
    const configuration = () => ({
      NODE_ENV: 'test',
      OSRM_URL: 'http://osrm.test:5000',
      OSRM_DELAI_MS: 1000,
      NOMINATIM_URL: 'http://nominatim.test',
      NOMINATIM_USER_AGENT: 'LightWayCameroon-test/0.1',
      NOMINATIM_DELAI_MS: 1000,
    });
    module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [configuration] }), IntegrationModule],
    }).compile();
  });

  it('branche le vrai OSRM pour le calcul d’itinéraire', () => {
    expect(module.get(FournisseurItineraire)).toBeInstanceOf(OsrmFournisseurItineraire);
  });

  it('branche Nominatim pour le géocodage', () => {
    expect(module.get(Geocodeur)).toBeInstanceOf(NominatimGeocodeur);
  });

  it('utilise un cache en mémoire pendant les tests (aucune connexion Redis)', async () => {
    const cache = module.get(Cache);
    expect(cache).toBeInstanceOf(CacheMemoire);
    await cache.ecrire('cle', { a: 1 }, 60);
    await expect(cache.lire('cle')).resolves.toEqual({ a: 1 });
    await expect(cache.lire('absente')).resolves.toBeNull();
  });

  it('fournit une implémentation pour chaque port', () => {
    for (const port of [
      FournisseurItineraire,
      ClientUtilisateurs,
      Geocodeur,
      Cache,
      PublicateurEvenements,
      ClientCommunautaire,
      ClientPrevention,
    ]) {
      expect(module.get(port)).toBeInstanceOf(port);
    }
  });

  describe('itinéraire provisoire (ligne droite)', () => {
    it('relie le départ à l’arrivée avec une étape DEPART et une étape ARRIVEE', async () => {
      const itineraire = await new FournisseurItineraireProvisoire().calculerItineraire({
        depart: YAOUNDE,
        arrivee: DOUALA,
      });

      expect(itineraire.geometrie.coordinates).toEqual([
        [YAOUNDE.lng, YAOUNDE.lat],
        [DOUALA.lng, DOUALA.lat],
      ]);
      expect(itineraire.etapes.map((etape) => etape.typeManoeuvre)).toEqual(['DEPART', 'ARRIVEE']);
      // Yaoundé – Douala à vol d'oiseau : environ 202 km, parcourus à 60 km/h
      expect(itineraire.distanceMetres).toBeGreaterThan(200_000);
      expect(itineraire.distanceMetres).toBeLessThan(205_000);
      expect(itineraire.dureeSecondes).toBe(Math.round(itineraire.distanceMetres / (60_000 / 3600)));
    });

    it('calcule une distance nulle entre deux positions identiques', () => {
      expect(distanceVolOiseauMetres(YAOUNDE, YAOUNDE)).toBe(0);
    });
  });

  it('accorde tout consentement et journalise sans erreur (versions provisoires)', async () => {
    const client = module.get(ClientUtilisateurs);

    await expect(client.consentementAccorde(7, 'COLLECTE_POSITION')).resolves.toBe(true);
    await expect(
      client.journaliser({ auteurId: 1, typeAction: 'CREATION', typeCible: 'PointRoutier', idCible: 42 }),
    ).resolves.toBeUndefined();
  });

  it('ne renvoie rien pour les services des phases 2 et 3', async () => {
    const ligne = { type: 'LineString' as const, coordinates: [] as [number, number][] };

    await expect(module.get(ClientCommunautaire).evenementsActifsLeLong(ligne)).resolves.toBeNull();
    await expect(module.get(ClientPrevention).informationsLeLong(ligne)).resolves.toBeNull();
  });

  it('publie un événement au format définitif', async () => {
    const evenement = await module.get(PublicateurEvenements).publier('point-routier.cree', { id: '42' });

    expect(evenement).toMatchObject({
      type: 'point-routier.cree',
      source: 'cartographie',
      version: VERSION_FORMAT_EVENEMENT,
      donnees: { id: '42' },
    });
  });
});

describe('creerEvenement', () => {
  it('donne un identifiant unique à chaque événement et une date ISO', () => {
    const date = new Date('2026-12-30T19:00:00.000Z');
    const a = creerEvenement('categorie.creee', {}, date);
    const b = creerEvenement('categorie.creee', {}, date);

    expect(a.id).not.toBe(b.id);
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.date).toBe('2026-12-30T19:00:00.000Z');
  });

  it('associe chaque événement publié à un canal Redis', () => {
    expect(CANAL_PAR_EVENEMENT['point-routier.desactive']).toBe('cartographie.points');
    expect(CANAL_PAR_EVENEMENT['zone-dangereuse.validee']).toBe('cartographie.zones');
    expect(CANAL_PAR_EVENEMENT['categorie.modifiee']).toBe('cartographie.categories');
  });
});
