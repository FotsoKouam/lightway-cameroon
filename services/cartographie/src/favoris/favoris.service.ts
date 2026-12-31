import { HttpStatus, Injectable } from '@nestjs/common';
import { Favori, Prisma } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { LieuxRepository } from '../lieux/lieux.repository';
import { Lieu } from '../lieux/lieux.types';
import { CreerFavoriDto } from './dto/creer-favori.dto';
import { FavorisRepository } from './favoris.repository';
import { FavoriReponse } from './favoris.types';

const NOM_DEJA_UTILISE = 'Vous avez déjà un favori portant ce nom.';
const LIEU_DEJA_FAVORI = 'Ce lieu est déjà dans vos favoris.';

function conflit(message: string): ErreurApi {
  return new ErreurApi(HttpStatus.CONFLICT, CodeErreur.CONFLICT, message);
}

function versReponse(favori: Favori, lieu: Lieu): FavoriReponse {
  return { id: favori.id, nom: favori.nom, lieu, dateCreation: favori.dateCreation };
}

// Favoris (M4) : lieux enregistrés par l'utilisateur pour préparer un trajet plus vite.
@Injectable()
export class FavorisService {
  constructor(
    private readonly depot: FavorisRepository,
    private readonly lieux: LieuxRepository,
  ) {}

  async lister(compteId: number): Promise<FavoriReponse[]> {
    const favoris = await this.depot.lister(compteId);
    const lieuxParId = new Map(
      (await this.lieux.trouverParIds([...new Set(favoris.map((favori) => favori.lieuId))])).map((lieu) => [lieu.id, lieu]),
    );
    // La clé étrangère garantit que chaque lieu existe
    return favoris.map((favori) => versReponse(favori, lieuxParId.get(favori.lieuId)));
  }

  async creer(compteId: number, demande: CreerFavoriDto): Promise<FavoriReponse> {
    const lieu = await this.lieux.trouverParId(demande.idLieu);
    if (!lieu) {
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Lieu introuvable.');
    }

    const existant = await this.depot.trouverConflit(compteId, demande.nom, demande.idLieu);
    if (existant) {
      throw conflit(existant.lieuId === demande.idLieu ? LIEU_DEJA_FAVORI : NOM_DEJA_UTILISE);
    }

    try {
      return versReponse(await this.depot.creer(compteId, demande.nom, demande.idLieu), lieu);
    } catch (erreur) {
      // Deux requêtes simultanées : la contrainte unique de la base tranche
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        const champs = (erreur.meta?.target as string[] | undefined) ?? [];
        throw conflit(champs.includes('lieuId') ? LIEU_DEJA_FAVORI : NOM_DEJA_UTILISE);
      }
      throw erreur;
    }
  }

  async supprimer(compteId: number, id: number): Promise<void> {
    if ((await this.depot.supprimer(compteId, id)) === 0) {
      // Même réponse que le favori soit inexistant ou à un autre compte : rien n'est révélé
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Favori introuvable.');
    }
  }
}
