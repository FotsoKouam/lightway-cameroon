-- CreateTable
CREATE TABLE "Favori" (
    "id" SERIAL NOT NULL,
    "compteId" INTEGER NOT NULL,
    "nom" VARCHAR(50) NOT NULL,
    "lieuId" INTEGER NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favori_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Favori_compteId_dateCreation_idx" ON "Favori"("compteId", "dateCreation" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Favori_compteId_nom_key" ON "Favori"("compteId", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "Favori_compteId_lieuId_key" ON "Favori"("compteId", "lieuId");

-- AddForeignKey
ALTER TABLE "Favori" ADD CONSTRAINT "Favori_lieuId_fkey" FOREIGN KEY ("lieuId") REFERENCES "Lieu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
