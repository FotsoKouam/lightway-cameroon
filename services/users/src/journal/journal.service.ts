import { Injectable } from '@nestjs/common';
import { Prisma, TypeAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface EntreeJournal {
  // Null pour une action du système (ex. blocage automatique)
  auteurId?: string | null;
  typeAction: TypeAction;
  typeCible: string;
  idCible?: string | null;
  detail?: string | null;
  serviceSource?: string;
}

@Injectable()
export class JournalService {
  constructor(private readonly prisma: PrismaService) {}

  // Enregistre une opération sensible ; accepte un client de transaction pour l'écrire avec l'opération
  async journaliser(entree: EntreeJournal, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.journalOperation.create({
      data: {
        auteurId: entree.auteurId ?? null,
        typeAction: entree.typeAction,
        typeCible: entree.typeCible,
        idCible: entree.idCible ?? null,
        detail: entree.detail ?? null,
        serviceSource: entree.serviceSource ?? 'utilisateurs',
      },
    });
  }
}
