import { Injectable } from '@nestjs/common';
import { Favori } from '@prisma/client';
import { PrismaService } from '../db/prisma.service';

// Accès à la table « Favori » (client Prisma : aucune colonne PostGIS ici).
// Toutes les lectures et suppressions sont filtrées par compte : un utilisateur ne voit ni ne
// touche jamais les favoris d'un autre.
@Injectable()
export class FavorisRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Du plus récent au plus ancien (id en second critère : deux favoris créés dans la même ms)
  lister(compteId: number): Promise<Favori[]> {
    return this.prisma.favori.findMany({
      where: { compteId },
      orderBy: [{ dateCreation: 'desc' }, { id: 'desc' }],
    });
  }

  // Favori du compte qui porte déjà ce nom (sans tenir compte de la casse) ou ce lieu
  trouverConflit(compteId: number, nom: string, lieuId: number): Promise<Favori | null> {
    return this.prisma.favori.findFirst({
      where: { compteId, OR: [{ nom: { equals: nom, mode: 'insensitive' } }, { lieuId }] },
    });
  }

  creer(compteId: number, nom: string, lieuId: number): Promise<Favori> {
    return this.prisma.favori.create({ data: { compteId, nom, lieuId } });
  }

  // Nombre de favoris supprimés : 0 si le favori n'existe pas ou appartient à un autre compte
  async supprimer(compteId: number, id: number): Promise<number> {
    const { count } = await this.prisma.favori.deleteMany({ where: { id, compteId } });
    return count;
  }
}
