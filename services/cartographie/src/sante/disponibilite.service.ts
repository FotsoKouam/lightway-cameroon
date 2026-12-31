import { Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { Cache } from '../integration/cache/cache';
import { FournisseurItineraire } from '../integration/itineraire/fournisseur-itineraire';

export type EtatDependance = 'ok' | 'indisponible';

export interface Disponibilite {
  // ok : tout répond ; degrade : Redis ou OSRM en panne (le service répond, en partie) ;
  // indisponible : la base ne répond pas (presque aucune route ne peut aboutir)
  status: 'ok' | 'degrade' | 'indisponible';
  dependances: { base: EtatDependance; redis: EtatDependance; osrm: EtatDependance };
}

// Délai maximal de chaque sonde : la réponse arrive toujours en moins de 2 s
export const DELAI_SONDE_MS = 2000;

const avantDelai = (sonde: Promise<boolean>): Promise<boolean> =>
  Promise.race([
    sonde.catch(() => false),
    new Promise<boolean>((resoudre) => setTimeout(() => resoudre(false), DELAI_SONDE_MS).unref()),
  ]);

// GET /health/ready : état des dépendances, sondées en parallèle.
// Sans Redis, le service marche sans cache ni événements ; sans OSRM, seuls la préparation et
// le recalcul des trajets échouent (503). Sans la base, presque rien ne marche.
@Injectable()
export class DisponibiliteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: Cache,
    private readonly itineraires: FournisseurItineraire,
  ) {}

  async verifier(): Promise<Disponibilite> {
    const [base, redis, osrm] = await Promise.all([
      avantDelai(this.prisma.$queryRaw`SELECT 1`.then(() => true)),
      avantDelai(this.cache.estDisponible()),
      avantDelai(this.itineraires.estDisponible()),
    ]);
    const etat = (ok: boolean): EtatDependance => (ok ? 'ok' : 'indisponible');
    return {
      status: !base ? 'indisponible' : redis && osrm ? 'ok' : 'degrade',
      dependances: { base: etat(base), redis: etat(redis), osrm: etat(osrm) },
    };
  }
}
