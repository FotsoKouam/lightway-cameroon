import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeLieu } from '@prisma/client';
import { PrismaService } from '../../src/db/prisma.service';
import { decompresser } from '../../src/horsligne/construction-paquet';
import { GenerateurPaquetsService } from '../../src/horsligne/generateur-paquets.service';
import { HorsligneRepository, VERSIONS_CONSERVEES } from '../../src/horsligne/horsligne.repository';
import { HorsligneService } from '../../src/horsligne/horsligne.service';
import { PaquetComplet, PaquetDifferentiel } from '../../src/horsligne/horsligne.types';
import { DonneesInternesProvisoires } from '../../src/integration/provisoires/donnees-internes.provisoire';
import { creerLieu, ouvrirBase, viderTables } from './outils';

// Paquets hors ligne sur une vraie base : zones créées par la migration, lieux par PostGIS
describe('Paquets hors ligne (PostGIS)', () => {
  let prisma: PrismaService;
  let depot: HorsligneRepository;
  let generateur: GenerateurPaquetsService;
  let service: HorsligneService;
  let centreId: number;

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    prisma = await ouvrirBase();
    depot = new HorsligneRepository(prisma);
    generateur = new GenerateurPaquetsService(depot, new DonneesInternesProvisoires(), {
      get: () => 'test',
    } as unknown as ConfigService);
    service = new HorsligneService(depot, generateur);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await viderTables(prisma);
    await prisma.paquetHorsLigne.deleteMany();
    centreId = (await prisma.zoneHorsLigne.findUniqueOrThrow({ where: { code: 'centre' } })).id;
  });

  it('la migration crée les 10 régions, triées par nom, sans paquet', async () => {
    const zones = await depot.listerZones();

    expect(zones.map((z) => z.code)).toEqual([
      'adamaoua',
      'centre',
      'est',
      'extreme-nord',
      'littoral',
      'nord',
      'nord-ouest',
      'ouest',
      'sud',
      'sud-ouest',
    ]);
    expect(zones.every((z) => z.paquet === null)).toBe(true);
    expect(zones.find((z) => z.code === 'centre')?.bbox).toEqual({ ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 });
  });

  it('refuse une emprise inversée (contrainte CHECK)', async () => {
    await expect(
      prisma.zoneHorsLigne.create({ data: { code: 'faux', nom: 'Faux', ouest: 12, sud: 3, est: 11, nord: 4 } }),
    ).rejects.toThrow(/ZoneHorsLigne_emprise_check/);
  });

  it('ne lit que les lieux de l’emprise, par id croissant', async () => {
    const yaounde = await creerLieu(prisma, {
      nom: 'Yaoundé',
      type: TypeLieu.VILLE,
      lat: 3.8667,
      lng: 11.5167,
      importance: 3,
    });
    await creerLieu(prisma, { nom: 'Douala', type: TypeLieu.VILLE, lat: 4.0429, lng: 9.7062, importance: 3 });
    const mbalmayo = await creerLieu(prisma, {
      nom: 'Mbalmayo',
      type: TypeLieu.VILLE,
      lat: 3.5152,
      lng: 11.5031,
      adresse: 'Nyong-et-So’o',
    });

    const lieux = await depot.lieuxDansEmprise({ ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 });

    expect(lieux).toEqual([
      {
        id: yaounde,
        nom: 'Yaoundé',
        type: 'VILLE',
        position: { lat: 3.8667, lng: 11.5167 },
        adresse: null,
        importance: 3,
      },
      {
        id: mbalmayo,
        nom: 'Mbalmayo',
        type: 'VILLE',
        position: { lat: 3.5152, lng: 11.5031 },
        adresse: 'Nyong-et-So’o',
        importance: 0,
      },
    ]);
  });

  it('crée une version seulement quand les données changent, et sert le différentiel', async () => {
    const yaounde = await creerLieu(prisma, { nom: 'Yaoundé', type: TypeLieu.VILLE, lat: 3.8667, lng: 11.5167 });
    const centre = (await depot.trouverZone(centreId))!;

    const v1 = await generateur.generer(centre);
    expect(v1).toMatchObject({ version: 1, nombreLieux: 1 });
    await expect(generateur.generer(centre)).resolves.toMatchObject({ version: 1 });

    await prisma.$executeRaw`UPDATE "Lieu" SET nom = 'Yaoundé Centre' WHERE id = ${yaounde}`;
    const ajoute = await creerLieu(prisma, { nom: 'Obala', type: TypeLieu.VILLE, lat: 4.1667, lng: 11.5333 });
    await expect(generateur.generer(centre)).resolves.toMatchObject({ version: 2, nombreLieux: 2 });

    const complet = decompresser<PaquetComplet>((await service.fichier(centreId)).octets);
    expect(complet.lieux.map((l) => l.nom)).toEqual(['Yaoundé Centre', 'Obala']);

    const differentiel = decompresser<PaquetDifferentiel>((await service.fichier(centreId, 1)).octets);
    expect(differentiel.lieux.ajoutes.map((l) => l.id)).toEqual([yaounde, ajoute]);
    expect(differentiel.lieux.supprimes).toEqual([]);
  });

  it('génère le premier paquet à la demande, et ne garde que les dernières versions', async () => {
    await expect(service.fichier(centreId)).resolves.toMatchObject({ version: 1, type: 'complet' });

    const centre = (await depot.trouverZone(centreId))!;
    for (let i = 0; i < VERSIONS_CONSERVEES + 2; i++) {
      await creerLieu(prisma, { nom: `Village ${i}`, lat: 4 + i / 100, lng: 11.5 });
      await generateur.generer(centre);
    }

    const versions = await prisma.paquetHorsLigne.findMany({
      where: { zoneId: centreId },
      select: { version: true, taille: true },
    });
    expect(versions.map((v) => v.version).sort((a, b) => a - b)).toEqual(
      Array.from({ length: VERSIONS_CONSERVEES }, (_, i) => i + 4),
    );
    expect(versions.every((v) => v.taille > 0)).toBe(true);
    // La version 1 n'est plus gardée : paquet complet
    await expect(service.fichier(centreId, 1)).resolves.toMatchObject({ type: 'complet', version: 13 });
  });

  it('refuse deux fois la même version d’une zone (filet des instances multiples)', async () => {
    const centre = (await depot.trouverZone(centreId))!;
    await generateur.generer(centre);

    await expect(
      depot.enregistrer({
        zoneId: centreId,
        version: 1,
        contenu: Buffer.from('x'),
        empreinte: 'a',
        empreinteDonnees: 'b',
        nombreLieux: 0,
        nombrePoints: 0,
        nombreZones: 0,
        dateGeneration: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
