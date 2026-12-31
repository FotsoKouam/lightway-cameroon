import { Injectable } from '@nestjs/common';
import { Prisma, StatutTrajet } from '@prisma/client';
import { PrismaService } from '../db/prisma.service';
import { NouveauTrajet, NouvelItineraire, Synthese, TrajetEnregistre } from './trajets.types';

// Tolérance de simplification du tracé renvoyé au mobile : 0,00005° ≈ 5,5 m.
// Le tracé complet reste en base pour les calculs (synthèse, points le long de l'itinéraire).
export const TOLERANCE_SIMPLIFICATION_DEGRES = 0.00005;

// Changements accompagnant une transition de statut
export interface ChangementStatut {
  dateDebut?: Date;
  dateFin?: Date;
  distanceParcourueMetres?: number | null;
}

interface LigneTrajet {
  id: number;
  compteId: number;
  statut: StatutTrajet;
  departLat: number;
  departLng: number;
  lieuDestinationId: number;
  geometrie: TrajetEnregistre['geometrie'];
  distanceMetres: number;
  dureeEstimeeSecondes: number;
  instructions: TrajetEnregistre['instructions'];
  synthese: Synthese | null;
  nbRecalculs: number;
  distanceParcourueMetres: number | null;
  dateCreation: Date;
  dateDebut: Date | null;
  dateFin: Date | null;
}

const geometrieSql = (ligne: NouvelItineraire['geometrie']) =>
  Prisma.sql`ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(ligne)}), 4326)`;

// Accès à la table « Trajet » (M5). Toute lecture et toute modification sont filtrées par
// compte : le trajet d'un autre compte est traité comme inexistant (404).
// Les colonnes PostGIS imposent du SQL brut pour la création, la lecture et le recalcul ;
// les changements de statut passent par le client Prisma.
@Injectable()
export class TrajetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Enregistre un trajet au statut PREPARE et renvoie son identifiant
  async creer(trajet: NouveauTrajet): Promise<number> {
    const [{ id }] = await this.prisma.$queryRaw<{ id: number }[]>`
      INSERT INTO "Trajet" (
        "compteId", depart, "capDepart", "lieuDestinationId", geometrie,
        "distanceMetres", "dureeEstimeeSecondes", instructions, synthese
      ) VALUES (
        ${trajet.compteId},
        ST_SetSRID(ST_MakePoint(${trajet.depart.lng}, ${trajet.depart.lat}), 4326),
        ${trajet.capDepart}, ${trajet.lieuDestinationId}, ${geometrieSql(trajet.geometrie)},
        ${trajet.distanceMetres}, ${trajet.dureeEstimeeSecondes},
        ${JSON.stringify(trajet.instructions)}::jsonb,
        ${trajet.synthese === null ? null : JSON.stringify(trajet.synthese)}::jsonb
      )
      RETURNING id`;
    return id;
  }

  // Trajet du compte avec son tracé simplifié, ou null (inexistant ou d'un autre compte)
  async trouver(compteId: number, id: number): Promise<TrajetEnregistre | null> {
    const [ligne] = await this.prisma.$queryRaw<LigneTrajet[]>`
      SELECT id, "compteId", statut::text AS statut,
             ST_Y(depart) AS "departLat", ST_X(depart) AS "departLng",
             "lieuDestinationId",
             ST_AsGeoJSON(ST_SimplifyPreserveTopology(geometrie, ${TOLERANCE_SIMPLIFICATION_DEGRES}), 6)::json AS geometrie,
             "distanceMetres", "dureeEstimeeSecondes", instructions, synthese, "nbRecalculs",
             "distanceParcourueMetres", "dateCreation", "dateDebut", "dateFin"
      FROM "Trajet"
      WHERE id = ${id} AND "compteId" = ${compteId}`;
    if (!ligne) return null;
    const { departLat, departLng, ...reste } = ligne;
    return { ...reste, depart: { lat: Number(departLat), lng: Number(departLng) } };
  }

  // Identifiant du dernier trajet PREPARE du compte vers ce lieu, créé depuis « depuis » et
  // parti à moins de distanceMetres du même point ; null s'il n'y en a pas (envoi en double).
  async trouverPrepareRecent(
    compteId: number,
    lieuDestinationId: number,
    depart: { lat: number; lng: number },
    depuis: Date,
    distanceMetres: number,
  ): Promise<number | null> {
    const [ligne] = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Trajet"
      WHERE "compteId" = ${compteId}
        AND "lieuDestinationId" = ${lieuDestinationId}
        AND statut = 'PREPARE'
        AND "dateCreation" >= ${depuis}
        AND ST_DWithin(
          depart::geography,
          ST_SetSRID(ST_MakePoint(${depart.lng}, ${depart.lat}), 4326)::geography,
          ${distanceMetres}
        )
      ORDER BY id DESC
      LIMIT 1`;
    return ligne?.id ?? null;
  }

  // Synthèse seule (sans tracé) ; undefined si le trajet n'existe pas pour ce compte
  async trouverSynthese(compteId: number, id: number): Promise<Synthese | null | undefined> {
    const trajet = await this.prisma.trajet.findFirst({ where: { id, compteId }, select: { synthese: true } });
    return trajet ? (trajet.synthese as unknown as Synthese | null) : undefined;
  }

  // Statut actuel ; null si le trajet n'existe pas pour ce compte
  async trouverStatut(compteId: number, id: number): Promise<StatutTrajet | null> {
    const trajet = await this.prisma.trajet.findFirst({ where: { id, compteId }, select: { statut: true } });
    return trajet?.statut ?? null;
  }

  // Passe de « de » à « vers » seulement si le trajet est encore au statut « de » : deux
  // requêtes simultanées ne peuvent pas réussir toutes les deux. Renvoie false sinon.
  async changerStatut(
    compteId: number,
    id: number,
    de: StatutTrajet,
    vers: StatutTrajet,
    changements: ChangementStatut = {},
  ): Promise<boolean> {
    const { count } = await this.prisma.trajet.updateMany({
      where: { id, compteId, statut: de },
      data: { statut: vers, ...changements },
    });
    return count === 1;
  }

  // Remplace l'itinéraire d'un trajet EN_COURS (recalcul) et compte le recalcul.
  // Renvoie false si le trajet n'existe pas pour ce compte ou n'est pas EN_COURS.
  async remplacerItineraire(compteId: number, id: number, itineraire: NouvelItineraire): Promise<boolean> {
    const modifies = await this.prisma.$executeRaw`
      UPDATE "Trajet" SET
        geometrie = ${geometrieSql(itineraire.geometrie)},
        "distanceMetres" = ${itineraire.distanceMetres},
        "dureeEstimeeSecondes" = ${itineraire.dureeEstimeeSecondes},
        instructions = ${JSON.stringify(itineraire.instructions)}::jsonb,
        "nbRecalculs" = "nbRecalculs" + 1,
        "dateMaj" = now()
      WHERE id = ${id} AND "compteId" = ${compteId} AND statut = 'EN_COURS'`;
    return modifies === 1;
  }

  // Supprime au plus « taille » trajets créés avant « date » ; renvoie le nombre supprimé.
  // Par lots, pour ne jamais verrouiller la table longtemps.
  async supprimerCreesAvant(date: Date, taille: number): Promise<number> {
    return this.prisma.$executeRaw`
      DELETE FROM "Trajet"
      WHERE id IN (SELECT id FROM "Trajet" WHERE "dateCreation" < ${date} ORDER BY id LIMIT ${taille})`;
  }
}
