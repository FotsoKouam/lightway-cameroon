import { Injectable } from '@nestjs/common';
import { LigneGeoJson } from '../../common/types/geo.types';

// Ce dont la synthèse préventive a besoin des données du Dev 1 (points routiers, catégories,
// zones dangereuses). Classe abstraite = jeton d'injection, comme les ports de M9 : le Dev 1
// fournit l'implémentation quand ses tables existent, en changeant une ligne de
// trajets.module.ts (« useClass »). Rien d'autre ne change dans la synthèse.
//
// Règles du contrat (docs/api-carto.md, objet Synthese) :
// - points routiers actifs à moins de 50 m de l'itinéraire ET concernant le sens de
//   circulation (cap du point comparé à la direction de l'itinéraire à cet endroit ; un
//   point « deux sens » compte toujours), groupés par code de famille de leur catégorie ;
// - zones dangereuses actives traversées par l'itinéraire ou à moins de 50 m.
export abstract class DonneesReseauSynthese {
  abstract pointsRoutiersParFamille(itineraire: LigneGeoJson): Promise<{ famille: string; nombre: number }[]>;
  abstract zonesDangereusesLeLong(itineraire: LigneGeoJson): Promise<number>;
}

// Version provisoire tant que les tables du Dev 1 n'existent pas : aucun point, aucune zone.
// C'est exact (la base n'en contient pas encore) et la synthèse garde sa forme définitive.
@Injectable()
export class DonneesReseauSyntheseProvisoires extends DonneesReseauSynthese {
  async pointsRoutiersParFamille(): Promise<{ famille: string; nombre: number }[]> {
    return [];
  }

  async zonesDangereusesLeLong(): Promise<number> {
    return 0;
  }
}
