import { Injectable, Logger } from '@nestjs/common';
import { ClientCommunautaire, ClientPrevention } from '../../integration/autres-services/clients-phases-ulterieures';
import { Itineraire } from '../../integration/itineraire/fournisseur-itineraire';
import { LieuxRepository } from '../../lieux/lieux.repository';
import { Synthese } from '../trajets.types';
import { DonneesReseauSynthese } from './donnees-reseau-synthese';

// Remet les clés dans l'ordre du contrat : la colonne jsonb de PostgreSQL les réordonne.
export function ordonnerSynthese(s: Synthese): Synthese {
  return {
    distanceMetres: s.distanceMetres,
    dureeEstimeeSecondes: s.dureeEstimeeSecondes,
    peages: s.peages,
    zonesDangereuses: s.zonesDangereuses,
    pointsRoutiers: { total: s.pointsRoutiers.total, parFamille: s.pointsRoutiers.parFamille },
    lieux: { stationsService: s.lieux.stationsService, airesRepos: s.lieux.airesRepos, hopitaux: s.lieux.hopitaux, hotels: s.lieux.hotels },
    travaux: s.travaux,
    controlesSignales: s.controlesSignales,
    zonesAccidentogenes: s.zonesAccidentogenes,
    meteo: s.meteo,
    dateCalcul: s.dateCalcul,
  };
}

// Résumé préventif d'un itinéraire (M5, CU07), calculé une fois à la préparation du trajet.
// - Partie statique (base de la cartographie) : toujours présente. Une panne de la base fait
//   échouer la préparation (500), comme pour l'enregistrement du trajet.
// - Phases 2 et 3 (communautaire, prévention) : null si l'information manque ou si le
//   service est en panne ; jamais d'erreur à cause d'eux.
// Toutes les requêtes partent en parallèle.
@Injectable()
export class SyntheseService {
  private readonly logger = new Logger(SyntheseService.name);

  constructor(
    private readonly lieux: LieuxRepository,
    private readonly reseau: DonneesReseauSynthese,
    private readonly communautaire: ClientCommunautaire,
    private readonly prevention: ClientPrevention,
  ) {}

  async calculer(itineraire: Itineraire, maintenant = new Date()): Promise<Synthese> {
    const ligne = itineraire.geometrie;
    const [lieux, parFamille, zonesDangereuses, evenements, prevention] = await Promise.all([
      this.lieux.compterLeLong(ligne),
      this.reseau.pointsRoutiersParFamille(ligne),
      this.reseau.zonesDangereusesLeLong(ligne),
      this.sansErreur('communautaire', () => this.communautaire.evenementsActifsLeLong(ligne)),
      this.sansErreur('prévention', () => this.prevention.informationsLeLong(ligne)),
    ]);

    const familles = [...parFamille].filter((f) => f.nombre > 0).sort((a, b) => b.nombre - a.nombre || a.famille.localeCompare(b.famille));
    return {
      distanceMetres: itineraire.distanceMetres,
      dureeEstimeeSecondes: itineraire.dureeSecondes,
      peages: lieux.peages,
      zonesDangereuses,
      pointsRoutiers: { total: familles.reduce((somme, f) => somme + f.nombre, 0), parFamille: familles },
      lieux: {
        stationsService: lieux.stationsService,
        airesRepos: lieux.airesRepos,
        hopitaux: lieux.hopitaux,
        hotels: lieux.hotels,
      },
      travaux: evenements?.travaux ?? null,
      controlesSignales: evenements?.controlesSignales ?? null,
      zonesAccidentogenes: prevention?.zonesAccidentogenes ?? null,
      meteo: prevention?.meteo ?? null,
      dateCalcul: maintenant.toISOString(),
    };
  }

  // Les services des phases 2 et 3 ne doivent jamais faire échouer la préparation
  private async sansErreur<T>(service: string, appel: () => Promise<T | null>): Promise<T | null> {
    try {
      return await appel();
    } catch (erreur) {
      this.logger.warn(`Synthèse sans le service ${service} : ${erreur instanceof Error ? erreur.message : erreur}`);
      return null;
    }
  }
}
