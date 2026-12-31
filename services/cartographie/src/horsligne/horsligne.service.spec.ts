import { HttpStatus } from '@nestjs/common';
import { ErreurApi } from '../common/erreurs';
import { compresser, construirePaquet, decompresser, sha256 } from './construction-paquet';
import { GenerateurPaquetsService } from './generateur-paquets.service';
import { HorsligneRepository, MetadonneesPaquet, VersionPaquet } from './horsligne.repository';
import { DIFFERENTIELS_EN_MEMOIRE, HorsligneService } from './horsligne.service';
import { LieuHorsLigne, PaquetDifferentiel } from './horsligne.types';

const ZONE = { id: 2, code: 'centre', nom: 'Centre', bbox: { ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 } };
const lieu = (id: number): LieuHorsLigne => ({
  id,
  nom: `Lieu ${id}`,
  type: 'HOTEL',
  position: { lat: 3.8, lng: 11.5 },
  adresse: null,
  importance: 0,
});
const version = (numero: number, lieux: LieuHorsLigne[]): VersionPaquet => {
  const contenu = compresser(
    construirePaquet(
      ZONE,
      numero,
      { lieux, pointsRoutiers: [], zonesDangereuses: [] },
      new Date('2026-12-31T00:00:00Z'),
    ),
  );
  return { version: numero, contenu, empreinte: sha256(contenu) };
};
const meta = (numero: number): MetadonneesPaquet => ({
  version: numero,
  taille: 100,
  empreinte: 'abc',
  empreinteDonnees: 'def',
  dateGeneration: new Date('2026-12-31T00:00:00Z'),
  nombreLieux: 2,
  nombrePoints: 0,
  nombreZones: 0,
});

describe('HorsligneService', () => {
  let depot: Record<'listerZones' | 'trouverZone' | 'derniereVersion' | 'lireVersion', jest.Mock>;
  let generateur: { generer: jest.Mock };
  let service: HorsligneService;
  const versions = new Map<number, VersionPaquet>();

  beforeEach(() => {
    versions.clear();
    versions.set(1, version(1, [lieu(1), lieu(2)]));
    versions.set(2, version(2, [lieu(1), lieu(3)]));
    depot = {
      listerZones: jest.fn(),
      trouverZone: jest.fn().mockResolvedValue(ZONE),
      derniereVersion: jest.fn().mockResolvedValue(meta(2)),
      lireVersion: jest.fn(async (_zone: number, numero: number) => versions.get(numero) ?? null),
    };
    generateur = { generer: jest.fn().mockResolvedValue(meta(1)) };
    service = new HorsligneService(
      depot as unknown as HorsligneRepository,
      generateur as unknown as GenerateurPaquetsService,
    );
  });

  it('liste les zones avec leur dernière version, ou null', async () => {
    depot.listerZones.mockResolvedValue([
      { ...ZONE, paquet: meta(2) },
      { ...ZONE, id: 3, code: 'est', paquet: null },
    ]);

    const zones = await service.lister();

    expect(zones[0]).toEqual({
      ...ZONE,
      paquet: {
        version: 2,
        taille: 100,
        empreinte: 'abc',
        dateGeneration: '2026-12-31T00:00:00.000Z',
        nombreLieux: 2,
        nombrePoints: 0,
        nombreZones: 0,
      },
    });
    expect(zones[1].paquet).toBeNull();
  });

  it('404 pour une zone inconnue', async () => {
    depot.trouverZone.mockResolvedValue(null);

    const erreur = await service.fichier(99).catch((e: ErreurApi) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect((erreur as ErreurApi).getStatus()).toBe(HttpStatus.NOT_FOUND);
  });

  it('sert la dernière version complète', async () => {
    const fichier = await service.fichier(2);

    expect(fichier).toEqual({
      octets: versions.get(2)!.contenu,
      empreinte: versions.get(2)!.empreinte,
      nomFichier: 'lightway-centre-v2.json.gz',
      type: 'complet',
      version: 2,
    });
    expect(generateur.generer).not.toHaveBeenCalled();
  });

  it('génère le premier paquet s’il n’existe pas encore', async () => {
    depot.derniereVersion.mockResolvedValue(null);

    await expect(service.fichier(2)).resolves.toMatchObject({ version: 1, type: 'complet' });
    expect(generateur.generer).toHaveBeenCalledWith(ZONE);
  });

  it('sert le différentiel depuis une version gardée', async () => {
    const fichier = await service.fichier(2, 1);
    const document = decompresser<PaquetDifferentiel>(fichier.octets);

    expect(fichier).toMatchObject({ type: 'differentiel', version: 2, nomFichier: 'lightway-centre-v1-v2.json.gz' });
    expect(fichier.empreinte).toBe(sha256(fichier.octets));
    expect(document).toMatchObject({ depuisVersion: 1, version: 2 });
    expect(document.lieux).toEqual({ ajoutes: [lieu(3)], supprimes: ['2'] });
  });

  it('sert un différentiel vide si le mobile est à jour', async () => {
    const document = decompresser<PaquetDifferentiel>((await service.fichier(2, 2)).octets);

    expect(document.lieux).toEqual({ ajoutes: [], supprimes: [] });
    expect(depot.lireVersion).toHaveBeenCalledTimes(1);
  });

  it('sert le paquet complet si la version n’est plus gardée ou est inconnue', async () => {
    await expect(service.fichier(2, 99)).resolves.toMatchObject({ type: 'complet', version: 2 });
  });

  it('garde les différentiels en mémoire, dans une limite', async () => {
    const premier = await service.fichier(2, 1);
    expect(await service.fichier(2, 1)).toBe(premier);

    for (let i = 3; i < 3 + DIFFERENTIELS_EN_MEMOIRE; i++) {
      versions.set(i, version(i, [lieu(i)]));
      depot.derniereVersion.mockResolvedValue(meta(i));
      await service.fichier(2, 1);
    }
    depot.derniereVersion.mockResolvedValue(meta(2));
    // Le premier différentiel a été écarté : il est recalculé (même contenu, autre objet)
    const recalcule = await service.fichier(2, 1);
    expect(recalcule).not.toBe(premier);
    expect(recalcule.empreinte).toBe(premier.empreinte);
  });

  it('503 si la version annoncée a disparu entre deux lectures', async () => {
    depot.derniereVersion.mockResolvedValue(meta(7));

    const erreur = (await service.fichier(2).catch((e: ErreurApi) => e)) as ErreurApi;
    expect(erreur.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(erreur.getResponse()).toMatchObject({ retryAfterSeconds: 5 });
  });
});
