import { Module } from '@nestjs/common';
import { GestionnaireEvenementsRecus } from '../evenements/gestionnaire-evenements-recus';
import { RecepteurEvenements } from '../evenements/recepteur-evenements';
import { DonneesInternesProvisoires } from '../provisoires/donnees-internes.provisoire';
import { GestionnaireEvenementsRecusProvisoire } from '../provisoires/gestionnaire-evenements-recus.provisoire';
import { DonneesInternes } from './donnees-internes';
import { RoutesInternesController } from './routes-internes.controller';

// M9 — Ce que les autres services demandent à la cartographie : routes internes (lecture) et
// événements reçus par Redis (écriture).
// Séparé d'IntegrationModule parce que les vraies implémentations des deux ports viendront
// des modules du Dev 1 (points, réseau, zones) : il faudra importer ces modules ici et
// changer les deux lignes « useClass ». IntegrationModule, global, ne peut pas en dépendre.
@Module({
  controllers: [RoutesInternesController],
  providers: [
    { provide: DonneesInternes, useClass: DonneesInternesProvisoires }, // tables du Dev 1
    { provide: GestionnaireEvenementsRecus, useClass: GestionnaireEvenementsRecusProvisoire }, // contenu à fixer
    RecepteurEvenements,
  ],
  // Les paquets hors ligne lisent les mêmes données du Dev 1
  exports: [DonneesInternes],
})
export class InterneModule {}
