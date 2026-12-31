import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { DonneesInternes } from '../integration/interne/donnees-internes';
import { compresser, construirePaquet, empreinteDonnees, sha256 } from './construction-paquet';
import { HorsligneRepository, MetadonneesPaquet } from './horsligne.repository';
import { DonneesPaquet, ZoneHorsLigneInfo } from './horsligne.types';

// Régénération des paquets : 2 minutes après le démarrage, puis toutes les 6 heures
export const DELAI_PREMIERE_GENERATION_MS = 2 * 60 * 1000;
export const INTERVALLE_GENERATION_MS = 6 * 60 * 60 * 1000;

// Génère les paquets hors ligne. Une version n'est créée que si les données de la zone ont
// changé depuis la précédente : régénérer souvent ne coûte qu'une lecture.
// Sans risque avec plusieurs instances : la contrainte unique (zone, version) ne laisse
// passer qu'une seule création, l'autre instance relit simplement la version enregistrée.
@Injectable()
export class GenerateurPaquetsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('Paquets hors ligne');
  private minuteries: NodeJS.Timeout[] = [];
  // Une seule génération à la fois par zone dans cette instance
  private readonly enCours = new Map<number, Promise<MetadonneesPaquet>>();

  constructor(
    private readonly depot: HorsligneRepository,
    private readonly donneesInternes: DonneesInternes,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get<string>('NODE_ENV') === 'test') return;
    this.minuteries.push(setTimeout(() => void this.genererTout(), DELAI_PREMIERE_GENERATION_MS).unref());
    this.minuteries.push(setInterval(() => void this.genererTout(), INTERVALLE_GENERATION_MS).unref());
  }

  onApplicationShutdown(): void {
    this.minuteries.forEach((minuterie) => clearTimeout(minuterie));
    this.minuteries = [];
  }

  // Toutes les zones, l'une après l'autre (pour ne pas charger la base). Ne lève jamais d'erreur.
  async genererTout(): Promise<number> {
    let nouvelles = 0;
    try {
      for (const zone of await this.depot.listerZones()) {
        const avant = zone.paquet?.version ?? 0;
        const apres = await this.generer(zone);
        if (apres.version !== avant) nouvelles++;
      }
    } catch (erreur) {
      this.logger.warn(`Génération interrompue : ${erreur instanceof Error ? erreur.message : erreur}`);
    }
    if (nouvelles > 0) this.logger.log(`${nouvelles} nouvelle(s) version(s) de paquet générée(s)`);
    return nouvelles;
  }

  // Renvoie la version à jour de la zone (nouvelle, ou la précédente si rien n'a changé)
  generer(zone: ZoneHorsLigneInfo): Promise<MetadonneesPaquet> {
    const existante = this.enCours.get(zone.id);
    if (existante) return existante;
    const generation = this.genererSansDoublon(zone).finally(() => this.enCours.delete(zone.id));
    this.enCours.set(zone.id, generation);
    return generation;
  }

  private async genererSansDoublon(zone: ZoneHorsLigneInfo): Promise<MetadonneesPaquet> {
    const [precedente, donnees] = await Promise.all([this.depot.derniereVersion(zone.id), this.lireDonnees(zone)]);
    const empreinte = empreinteDonnees(donnees);
    if (precedente?.empreinteDonnees === empreinte) return precedente;

    const version = (precedente?.version ?? 0) + 1;
    const date = new Date();
    const contenu = compresser(construirePaquet(zone, version, donnees, date));
    try {
      await this.depot.enregistrer({
        zoneId: zone.id,
        version,
        contenu,
        empreinte: sha256(contenu),
        empreinteDonnees: empreinte,
        nombreLieux: donnees.lieux.length,
        nombrePoints: donnees.pointsRoutiers.length,
        nombreZones: donnees.zonesDangereuses.length,
        dateGeneration: date,
      });
    } catch (erreur) {
      // Une autre instance vient de créer cette version : on garde la sienne
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        const gagnante = await this.depot.derniereVersion(zone.id);
        if (gagnante) return gagnante;
      }
      throw erreur;
    }
    this.logger.log(`Zone ${zone.code} : version ${version} (${contenu.length} octets)`);
    return (await this.depot.derniereVersion(zone.id)) as MetadonneesPaquet;
  }

  private async lireDonnees(zone: ZoneHorsLigneInfo): Promise<DonneesPaquet> {
    const [lieux, pointsRoutiers, zonesDangereuses] = await Promise.all([
      this.depot.lieuxDansEmprise(zone.bbox),
      this.donneesInternes.pointsAlertables({ bbox: zone.bbox }),
      this.donneesInternes.zonesDangereuses(zone.bbox),
    ]);
    return { lieux, pointsRoutiers, zonesDangereuses };
  }
}
