import { Injectable, Logger } from '@nestjs/common';
import { Cache } from '../cache/cache';
import { ServiceExterieurIndisponible } from '../erreurs-integration';
import { ClientUtilisateurs, ObjetConsentement } from './client-utilisateurs';

// Durée pendant laquelle la dernière réponse du service users reste utilisable s'il tombe
// en panne (décision d'équipe : 5 minutes, au-delà 503)
export const DUREE_SECOURS_CONSENTEMENT_SECONDES = 300;

const cle = (compteId: number, objet: ObjetConsentement) => `consentement:v1:${compteId}:${objet}`;

// Vérification du consentement (M9), à utiliser plutôt que ClientUtilisateurs directement.
// - Service users disponible : on lui demande à chaque fois (un retrait du consentement
//   s'applique tout de suite) et on garde sa réponse 5 minutes en cache.
// - Service users en panne : on reprend la réponse en cache si elle a moins de 5 minutes,
//   sinon ServiceExterieurIndisponible('utilisateurs') → 503 pour l'appelant.
@Injectable()
export class VerificateurConsentement {
  private readonly logger = new Logger(VerificateurConsentement.name);

  constructor(
    private readonly utilisateurs: ClientUtilisateurs,
    private readonly cache: Cache,
  ) {}

  async estAccorde(compteId: number, objet: ObjetConsentement): Promise<boolean> {
    try {
      const accorde = await this.utilisateurs.consentementAccorde(compteId, objet);
      await this.cache.ecrire(cle(compteId, objet), { accorde }, DUREE_SECOURS_CONSENTEMENT_SECONDES);
      return accorde;
    } catch (erreur) {
      if (!(erreur instanceof ServiceExterieurIndisponible)) throw erreur;
      const memorise = await this.cache.lire<{ accorde: boolean }>(cle(compteId, objet));
      if (memorise === null) throw erreur;
      this.logger.warn(`Service users indisponible : consentement ${objet} du compte ${compteId} repris du cache`);
      return memorise.accorde;
    }
  }
}
