import { Injectable } from '@nestjs/common';
import { PointAlertable } from '../evenements/evenements.types';
import { DonneesInternes, TronconInterne, ZoneDangereuseInterne } from '../interne/donnees-internes';

// PROVISOIRE : les tables des points routiers, du réseau et des zones (Dev 1) n'existent pas
// encore. Les routes internes répondent donc au format du contrat, mais sans données.
@Injectable()
export class DonneesInternesProvisoires extends DonneesInternes {
  async pointsAlertables(): Promise<PointAlertable[]> {
    return [];
  }

  async troncon(): Promise<TronconInterne | null> {
    return null;
  }

  async zonesDangereuses(): Promise<ZoneDangereuseInterne[]> {
    return [];
  }
}
