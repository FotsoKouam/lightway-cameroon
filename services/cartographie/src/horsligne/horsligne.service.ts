import { HttpStatus, Injectable } from '@nestjs/common';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { calculerDifferentiel, compresser, decompresser, sha256 } from './construction-paquet';
import { GenerateurPaquetsService } from './generateur-paquets.service';
import { HorsligneRepository, VersionPaquet } from './horsligne.repository';
import { FichierPaquet, PaquetComplet, ZoneHorsLigneInfo, ZoneHorsLigneReponse } from './horsligne.types';

// Différentiels gardés en mémoire : tous les mobiles d'une zone demandent les mêmes
export const DIFFERENTIELS_EN_MEMOIRE = 50;

@Injectable()
export class HorsligneService {
  private readonly differentiels = new Map<string, FichierPaquet>();

  constructor(
    private readonly depot: HorsligneRepository,
    private readonly generateur: GenerateurPaquetsService,
  ) {}

  async lister(): Promise<ZoneHorsLigneReponse[]> {
    const zones = await this.depot.listerZones();
    return zones.map(({ paquet, ...zone }) => ({
      ...zone,
      paquet: paquet && {
        version: paquet.version,
        taille: paquet.taille,
        empreinte: paquet.empreinte,
        dateGeneration: paquet.dateGeneration.toISOString(),
        nombreLieux: paquet.nombreLieux,
        nombrePoints: paquet.nombrePoints,
        nombreZones: paquet.nombreZones,
      },
    }));
  }

  // Sans version : paquet complet de la dernière version.
  // Avec version : différentiel depuis cette version si elle est encore gardée,
  // sinon (trop ancienne, ou inconnue du serveur) paquet complet.
  async fichier(zoneId: number, depuisVersion?: number): Promise<FichierPaquet> {
    const zone = await this.depot.trouverZone(zoneId);
    if (!zone) throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Zone hors ligne introuvable');

    // Aucun paquet encore (service tout juste installé) : on le génère maintenant
    const derniere = (await this.depot.derniereVersion(zoneId)) ?? (await this.generateur.generer(zone));
    const actuelle = await this.lireVersion(zoneId, derniere.version);

    if (depuisVersion !== undefined) {
      const ancienne =
        depuisVersion === actuelle.version ? actuelle : await this.depot.lireVersion(zoneId, depuisVersion);
      if (ancienne) return this.differentiel(zone, ancienne, actuelle);
    }
    return {
      octets: actuelle.contenu,
      empreinte: actuelle.empreinte,
      nomFichier: `lightway-${zone.code}-v${actuelle.version}.json.gz`,
      type: 'complet',
      version: actuelle.version,
    };
  }

  private async lireVersion(zoneId: number, version: number): Promise<VersionPaquet> {
    const paquet = await this.depot.lireVersion(zoneId, version);
    if (!paquet) {
      // Supprimée entre deux lectures (cas extrême) : le mobile réessaie
      throw new ErreurApi(
        HttpStatus.SERVICE_UNAVAILABLE,
        CodeErreur.SERVICE_UNAVAILABLE,
        'Paquet en cours de mise à jour',
        {
          retryAfterSeconds: 5,
        },
      );
    }
    return paquet;
  }

  private differentiel(zone: ZoneHorsLigneInfo, ancienne: VersionPaquet, actuelle: VersionPaquet): FichierPaquet {
    // L'empreinte des deux versions identifie le différentiel (une zone recréée change d'empreinte)
    const cle = `${zone.id}:${ancienne.empreinte}:${actuelle.empreinte}`;
    const memorise = this.differentiels.get(cle);
    if (memorise) return memorise;

    const octets = compresser(
      calculerDifferentiel(
        decompresser<PaquetComplet>(ancienne.contenu),
        decompresser<PaquetComplet>(actuelle.contenu),
      ),
    );
    const fichier: FichierPaquet = {
      octets,
      empreinte: sha256(octets),
      nomFichier: `lightway-${zone.code}-v${ancienne.version}-v${actuelle.version}.json.gz`,
      type: 'differentiel',
      version: actuelle.version,
    };
    if (this.differentiels.size >= DIFFERENTIELS_EN_MEMOIRE) {
      // Le plus ancien d'abord (une Map garde l'ordre d'insertion)
      this.differentiels.delete(this.differentiels.keys().next().value as string);
    }
    this.differentiels.set(cle, fichier);
    return fichier;
  }
}
