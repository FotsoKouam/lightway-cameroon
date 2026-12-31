-- CreateTable
CREATE TABLE "ZoneHorsLigne" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "ouest" DOUBLE PRECISION NOT NULL,
    "sud" DOUBLE PRECISION NOT NULL,
    "est" DOUBLE PRECISION NOT NULL,
    "nord" DOUBLE PRECISION NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ZoneHorsLigne_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaquetHorsLigne" (
    "id" SERIAL NOT NULL,
    "zoneId" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "contenu" BYTEA NOT NULL,
    "empreinte" TEXT NOT NULL,
    "empreinteDonnees" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "nombreLieux" INTEGER NOT NULL,
    "nombrePoints" INTEGER NOT NULL,
    "nombreZones" INTEGER NOT NULL,
    "dateGeneration" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaquetHorsLigne_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ZoneHorsLigne_code_key" ON "ZoneHorsLigne"("code");

-- CreateIndex
CREATE UNIQUE INDEX "PaquetHorsLigne_zoneId_version_key" ON "PaquetHorsLigne"("zoneId", "version");

-- AddForeignKey
ALTER TABLE "PaquetHorsLigne" ADD CONSTRAINT "PaquetHorsLigne_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ZoneHorsLigne"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contraintes ajoutées à la main (Prisma ne sait pas les décrire)
ALTER TABLE "ZoneHorsLigne" ADD CONSTRAINT "ZoneHorsLigne_emprise_check"
    CHECK ("ouest" < "est" AND "sud" < "nord"
       AND "ouest" >= -180 AND "est" <= 180 AND "sud" >= -90 AND "nord" <= 90);
ALTER TABLE "PaquetHorsLigne" ADD CONSTRAINT "PaquetHorsLigne_version_check" CHECK ("version" >= 1);
ALTER TABLE "PaquetHorsLigne" ADD CONSTRAINT "PaquetHorsLigne_taille_check" CHECK ("taille" = octet_length("contenu"));

-- Zones téléchargeables : les 10 régions du Cameroun, en rectangles englobants approximatifs
-- (un peu larges, à affiner si besoin). Les paquets sont générés par le service lui-même.
INSERT INTO "ZoneHorsLigne" ("code", "nom", "ouest", "sud", "est", "nord") VALUES
    ('adamaoua',     'Adamaoua',     11.3, 5.8, 15.6,  8.2),
    ('centre',       'Centre',       10.4, 3.0, 13.2,  6.3),
    ('est',          'Est',          12.8, 1.6, 16.2,  6.3),
    ('extreme-nord', 'Extrême-Nord', 13.4, 9.9, 15.7, 13.1),
    ('littoral',     'Littoral',      9.3, 3.3, 10.6,  5.2),
    ('nord',         'Nord',         12.2, 7.6, 15.6, 10.6),
    ('nord-ouest',   'Nord-Ouest',    9.6, 5.6, 11.2,  7.2),
    ('ouest',        'Ouest',         9.7, 4.8, 11.3,  6.1),
    ('sud',          'Sud',           9.7, 2.1, 13.6,  3.6),
    ('sud-ouest',    'Sud-Ouest',     8.4, 3.9, 10.1,  6.7);
