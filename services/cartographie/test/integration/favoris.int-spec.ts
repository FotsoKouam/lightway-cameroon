import { Prisma, TypeLieu } from '@prisma/client';
import { PrismaService } from '../../src/db/prisma.service';
import { FavorisRepository } from '../../src/favoris/favoris.repository';
import { creerLieu, ouvrirBase, viderTables } from './outils';

// FavorisRepository et contraintes de la table « Favori » sur une vraie base
describe('FavorisRepository (PostGIS)', () => {
  let prisma: PrismaService;
  let depot: FavorisRepository;
  let maison: number;
  let bureau: number;

  beforeAll(async () => {
    prisma = await ouvrirBase();
    depot = new FavorisRepository(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await viderTables(prisma);
    maison = await creerLieu(prisma, { nom: 'Bastos', type: TypeLieu.QUARTIER, lat: 3.89, lng: 11.51 });
    bureau = await creerLieu(prisma, { nom: 'Hippodrome', type: TypeLieu.QUARTIER, lat: 3.87, lng: 11.5 });
  });

  const codePrisma = async (promesse: Promise<unknown>) =>
    ((await promesse.catch((e: unknown) => e)) as Prisma.PrismaClientKnownRequestError).code;

  it('liste les favoris d’un seul compte, du plus récent au plus ancien', async () => {
    const premier = await depot.creer(7, 'Maison', maison);
    const second = await depot.creer(7, 'Bureau', bureau);
    await depot.creer(8, 'Maison', maison);

    expect((await depot.lister(7)).map((f) => f.id)).toEqual([second.id, premier.id]);
    expect(await depot.lister(9)).toEqual([]);
  });

  it('trouve un conflit de nom sans tenir compte de la casse, ou de lieu, pour ce compte seulement', async () => {
    const favori = await depot.creer(7, 'Maison', maison);

    await expect(depot.trouverConflit(7, 'MAISON', bureau)).resolves.toMatchObject({ id: favori.id });
    await expect(depot.trouverConflit(7, 'Autre', maison)).resolves.toMatchObject({ id: favori.id });
    await expect(depot.trouverConflit(7, 'Bureau', bureau)).resolves.toBeNull();
    await expect(depot.trouverConflit(8, 'Maison', maison)).resolves.toBeNull();
  });

  it('refuse en base un même nom ou un même lieu pour un compte (P2002, filet des requêtes simultanées)', async () => {
    await depot.creer(7, 'Maison', maison);

    await expect(codePrisma(depot.creer(7, 'Maison', bureau))).resolves.toBe('P2002');
    await expect(codePrisma(depot.creer(7, 'Bureau', maison))).resolves.toBe('P2002');
    await expect(depot.creer(8, 'Maison', maison)).resolves.toMatchObject({ compteId: 8 });
  });

  it('ne supprime que le favori du compte', async () => {
    const favori = await depot.creer(7, 'Maison', maison);

    await expect(depot.supprimer(8, favori.id)).resolves.toBe(0);
    await expect(depot.supprimer(7, favori.id)).resolves.toBe(1);
    await expect(depot.supprimer(7, favori.id)).resolves.toBe(0);
  });

  it('empêche de supprimer un lieu encore en favori (clé étrangère RESTRICT)', async () => {
    await depot.creer(7, 'Maison', maison);

    await expect(prisma.$executeRaw`DELETE FROM "Lieu" WHERE id = ${maison}`).rejects.toThrow(/foreign key|clé étrangère/i);
  });
});
