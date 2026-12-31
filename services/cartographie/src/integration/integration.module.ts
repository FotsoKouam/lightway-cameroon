import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientCommunautaire, ClientPrevention } from './autres-services/clients-phases-ulterieures';
import { Cache } from './cache/cache';
import { RedisCache } from './cache/redis.cache';
import { PublicateurEvenements } from './evenements/publicateur-evenements';
import { RedisPublicateurEvenements } from './evenements/redis.publicateur-evenements';
import { Geocodeur } from './geocodage/geocodeur';
import { NominatimGeocodeur } from './geocodage/nominatim.geocodeur';
import { FournisseurItineraire } from './itineraire/fournisseur-itineraire';
import { OsrmFournisseurItineraire } from './itineraire/osrm.fournisseur-itineraire';
import { CacheMemoire } from './provisoires/cache.provisoire';
import {
  ClientCommunautaireProvisoire,
  ClientPreventionProvisoire,
} from './provisoires/clients-phases-ulterieures.provisoire';
import { ClientUtilisateursProvisoire } from './provisoires/client-utilisateurs.provisoire';
import { PublicateurEvenementsProvisoire } from './provisoires/publicateur-evenements.provisoire';
import { ClientUtilisateurs } from './utilisateurs/client-utilisateurs';
import { VerificateurConsentement } from './utilisateurs/verificateur-consentement';

// M9 — Intégration inter-services (Dev 2).
// Seul module autorisé à parler à l'extérieur du service (OSRM, Nominatim, service users,
// Redis, services communautaire et prévention). Les autres modules ne connaissent que les
// classes abstraites (ports) et les reçoivent par injection, par exemple :
//   constructor(private readonly journal: ClientUtilisateurs) {}
//
// Chaque port est relié ici à son implémentation. Pour passer d'une version provisoire à la
// vraie (ou d'un appel REST à un événement), seule la ligne « useClass » change.
// Global : disponible dans tous les modules sans import.
@Global()
@Module({
  providers: [
    { provide: FournisseurItineraire, useClass: OsrmFournisseurItineraire }, // OSRM (OSRM_URL)
    // Provisoire tant que le service users n'expose pas ses routes internes (consentement, journal)
    { provide: ClientUtilisateurs, useClass: ClientUtilisateursProvisoire },
    // Consentement avec secours de 5 minutes en cache (décision d'équipe n° 5)
    VerificateurConsentement,
    { provide: Geocodeur, useClass: NominatimGeocodeur }, // Nominatim (NOMINATIM_URL)
    // Redis (REDIS_URL) ; en mémoire pendant les tests, pour ne laisser aucune connexion ouverte
    {
      provide: Cache,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get<string>('NODE_ENV') === 'test' ? new CacheMemoire() : new RedisCache(config),
    },
    // Redis pub/sub (REDIS_URL) ; écrit dans les logs pendant les tests
    {
      provide: PublicateurEvenements,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get<string>('NODE_ENV') === 'test'
          ? new PublicateurEvenementsProvisoire()
          : new RedisPublicateurEvenements(config),
    },
    { provide: ClientCommunautaire, useClass: ClientCommunautaireProvisoire }, // phase 2
    { provide: ClientPrevention, useClass: ClientPreventionProvisoire }, // phase 3
  ],
  exports: [
    FournisseurItineraire,
    ClientUtilisateurs,
    VerificateurConsentement,
    Geocodeur,
    Cache,
    PublicateurEvenements,
    ClientCommunautaire,
    ClientPrevention,
  ],
})
export class IntegrationModule {}
