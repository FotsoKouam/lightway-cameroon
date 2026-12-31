-- CreateEnum
CREATE TYPE "StatutTrajet" AS ENUM ('PREPARE', 'EN_COURS', 'TERMINE', 'ABANDONNE');

-- CreateTable
CREATE TABLE "Trajet" (
    "id" SERIAL NOT NULL,
    "compteId" INTEGER NOT NULL,
    "statut" "StatutTrajet" NOT NULL DEFAULT 'PREPARE',
    "depart" geometry(Point, 4326) NOT NULL,
    "capDepart" INTEGER,
    "lieuDestinationId" INTEGER NOT NULL,
    "geometrie" geometry(LineString, 4326) NOT NULL,
    "distanceMetres" INTEGER NOT NULL,
    "dureeEstimeeSecondes" INTEGER NOT NULL,
    "instructions" JSONB NOT NULL,
    "synthese" JSONB,
    "nbRecalculs" INTEGER NOT NULL DEFAULT 0,
    "distanceParcourueMetres" INTEGER,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateDebut" TIMESTAMP(3),
    "dateFin" TIMESTAMP(3),
    "dateMaj" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trajet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Trajet_compteId_dateCreation_idx" ON "Trajet"("compteId", "dateCreation" DESC);

-- CreateIndex
CREATE INDEX "Trajet_dateCreation_idx" ON "Trajet"("dateCreation");

-- AddForeignKey
ALTER TABLE "Trajet" ADD CONSTRAINT "Trajet_lieuDestinationId_fkey" FOREIGN KEY ("lieuDestinationId") REFERENCES "Lieu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Garde-fous ajoutés à la main (Prisma ne décrit pas les contraintes CHECK et les ignore
-- dans ses comparaisons : aucune dérive). Le service fait déjà ces vérifications ; la base
-- refuse en plus toute donnée incohérente, quelle que soit son origine.
ALTER TABLE "Trajet"
  ADD CONSTRAINT "Trajet_capDepart_check" CHECK ("capDepart" BETWEEN 0 AND 359),
  ADD CONSTRAINT "Trajet_mesures_check" CHECK (
    "distanceMetres" >= 0 AND "dureeEstimeeSecondes" >= 0 AND "nbRecalculs" >= 0
    AND ("distanceParcourueMetres" IS NULL OR "distanceParcourueMetres" >= 0)),
  -- Dates cohérentes avec le statut : démarré ⇔ dateDebut, terminé ou abandonné ⇔ dateFin
  ADD CONSTRAINT "Trajet_dates_statut_check" CHECK (
    ("dateDebut" IS NOT NULL) = ("statut" <> 'PREPARE')
    AND ("dateFin" IS NOT NULL) = ("statut" IN ('TERMINE', 'ABANDONNE')));