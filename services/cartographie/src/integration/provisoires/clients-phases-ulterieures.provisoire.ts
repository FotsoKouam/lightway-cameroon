import { Injectable } from '@nestjs/common';
import { LigneGeoJson } from '../../common/types/geo.types';
import {
  ClientCommunautaire,
  ClientPrevention,
  EvenementsActifs,
  InformationsPrevention,
} from '../autres-services/clients-phases-ulterieures';

// PROVISOIRE : les services communautaire (phase 2) et prévention (phase 3) n'existent pas
// encore. Les blocs correspondants de la synthèse valent null.

@Injectable()
export class ClientCommunautaireProvisoire extends ClientCommunautaire {
  async evenementsActifsLeLong(itineraire: LigneGeoJson): Promise<EvenementsActifs | null> {
    void itineraire;
    return null;
  }
}

@Injectable()
export class ClientPreventionProvisoire extends ClientPrevention {
  async informationsLeLong(itineraire: LigneGeoJson): Promise<InformationsPrevention | null> {
    void itineraire;
    return null;
  }
}
