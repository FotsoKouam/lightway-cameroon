-- Migration écrite à la main : on renomme l'existant au lieu de le supprimer,
-- afin de conserver les comptes déjà enregistrés.

-- Énumérations existantes
ALTER TYPE "Kind" RENAME TO "NatureCompte";
ALTER TYPE "NatureCompte" RENAME VALUE 'USER' TO 'UTILISATEUR';
ALTER TYPE "NatureCompte" RENAME VALUE 'ADMIN' TO 'ADMINISTRATEUR';
ALTER TYPE "NatureCompte" RENAME VALUE 'ENTERPRISE' TO 'ENTREPRISE';
ALTER TYPE "NatureCompte" RENAME VALUE 'INSTITUTIONAL' TO 'INSTITUTION';
ALTER TYPE "NatureCompte" ADD VALUE 'CONDUCTEUR' AFTER 'UTILISATEUR';

ALTER TYPE "Status" RENAME TO "StatutCompte";
ALTER TYPE "StatutCompte" RENAME VALUE 'ACTIVE' TO 'ACTIF';
ALTER TYPE "StatutCompte" RENAME VALUE 'BLOCKED' TO 'BLOQUE';
ALTER TYPE "StatutCompte" RENAME VALUE 'PENDING' TO 'EN_ATTENTE_DROITS';
ALTER TYPE "StatutCompte" ADD VALUE 'BLOQUE_TEMPORAIREMENT' AFTER 'EN_ATTENTE_DROITS';
ALTER TYPE "StatutCompte" ADD VALUE 'SUPPRIME' AFTER 'BLOQUE_TEMPORAIREMENT';

ALTER TYPE "Language" RENAME TO "Langue";

-- Table Account -> Compte
ALTER TABLE "Account" RENAME TO "Compte";
ALTER TABLE "Compte" RENAME CONSTRAINT "Account_pkey" TO "Compte_pkey";
ALTER TABLE "Compte" RENAME COLUMN "identifier" TO "identifiant";
ALTER TABLE "Compte" RENAME COLUMN "passwordHash" TO "motDePasseHache";
ALTER TABLE "Compte" RENAME COLUMN "name" TO "nom";
ALTER TABLE "Compte" RENAME COLUMN "kind" TO "nature";
ALTER TABLE "Compte" RENAME COLUMN "language" TO "langue";
ALTER TABLE "Compte" RENAME COLUMN "status" TO "statut";
ALTER TABLE "Compte" RENAME COLUMN "failedLoginCount" TO "nbEchecsConnexion";
ALTER TABLE "Compte" RENAME COLUMN "createdAt" TO "dateCreation";
ALTER TABLE "Compte" RENAME COLUMN "updatedAt" TO "dateModification";
ALTER INDEX "Account_identifier_key" RENAME TO "Compte_identifiant_key";

ALTER TABLE "Compte" ALTER COLUMN "nature" SET DEFAULT 'UTILISATEUR';
ALTER TABLE "Compte" ALTER COLUMN "langue" SET DEFAULT 'FR';
ALTER TABLE "Compte" ALTER COLUMN "statut" SET DEFAULT 'ACTIF';

-- L'ancien statut par défaut (PENDING) ne doit plus concerner que les
-- institutions et les entreprises.
UPDATE "Compte"
SET "statut" = 'ACTIF'
WHERE "statut" = 'EN_ATTENTE_DROITS'
  AND "nature" NOT IN ('INSTITUTION', 'ENTREPRISE');

ALTER TABLE "Compte"
  ADD COLUMN "bloqueJusquA" TIMESTAMP(3),
  ADD COLUMN "motifBlocage" TEXT,
  ADD COLUMN "derniereConnexion" TIMESTAMP(3),
  ADD COLUMN "dateSuppression" TIMESTAMP(3),
  ADD COLUMN "reputation" DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE INDEX "Compte_nature_idx" ON "Compte"("nature");
CREATE INDEX "Compte_statut_idx" ON "Compte"("statut");

-- Nouvelles énumérations
CREATE TYPE "TypeAction" AS ENUM ('CONNEXION_ADMIN', 'CREATION', 'MODIFICATION', 'DESACTIVATION', 'VALIDATION', 'REJET', 'ATTRIBUTION_DROITS', 'BLOCAGE');
CREATE TYPE "ObjetConsentement" AS ENUM ('COLLECTE_POSITION', 'DONNEES_CONDUITE', 'PARTAGE_SCORE');
CREATE TYPE "StatutConsentement" AS ENUM ('ACCORDE', 'RETIRE');

-- Nouvelles tables
CREATE TABLE "Institution" (
    "compteId" TEXT NOT NULL,
    "nomInstitution" TEXT NOT NULL,
    "typeInstitution" TEXT NOT NULL,

    CONSTRAINT "Institution_pkey" PRIMARY KEY ("compteId")
);

CREATE TABLE "Entreprise" (
    "compteId" TEXT NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "secteurActivite" TEXT NOT NULL,

    CONSTRAINT "Entreprise_pkey" PRIMARY KEY ("compteId")
);

CREATE TABLE "DroitAcces" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,

    CONSTRAINT "DroitAcces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompteDroit" (
    "compteId" TEXT NOT NULL,
    "droitId" TEXT NOT NULL,
    "dateAttribution" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attribueParId" TEXT,

    CONSTRAINT "CompteDroit_pkey" PRIMARY KEY ("compteId","droitId")
);

CREATE TABLE "Consentement" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "objet" "ObjetConsentement" NOT NULL,
    "statut" "StatutConsentement" NOT NULL DEFAULT 'ACCORDE',
    "dateOctroi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateRetrait" TIMESTAMP(3),
    "entrepriseBeneficiaireId" TEXT,

    CONSTRAINT "Consentement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JournalOperation" (
    "id" TEXT NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auteurId" TEXT,
    "typeAction" "TypeAction" NOT NULL,
    "serviceSource" TEXT NOT NULL DEFAULT 'utilisateurs',
    "typeCible" TEXT NOT NULL,
    "idCible" TEXT,
    "detail" TEXT,

    CONSTRAINT "JournalOperation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "jetonHache" TEXT NOT NULL,
    "appareil" TEXT,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateRevocation" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReinitialisationMotDePasse" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "codeHache" TEXT NOT NULL,
    "nbTentatives" INTEGER NOT NULL DEFAULT 0,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateUtilisation" TIMESTAMP(3),

    CONSTRAINT "ReinitialisationMotDePasse_pkey" PRIMARY KEY ("id")
);

-- Index
CREATE UNIQUE INDEX "Session_jetonHache_key" ON "Session"("jetonHache");
CREATE INDEX "Session_compteId_idx" ON "Session"("compteId");
CREATE INDEX "ReinitialisationMotDePasse_compteId_idx" ON "ReinitialisationMotDePasse"("compteId");
CREATE UNIQUE INDEX "DroitAcces_code_key" ON "DroitAcces"("code");
CREATE INDEX "CompteDroit_droitId_idx" ON "CompteDroit"("droitId");
CREATE INDEX "Consentement_compteId_objet_statut_idx" ON "Consentement"("compteId", "objet", "statut");
CREATE INDEX "Consentement_entrepriseBeneficiaireId_idx" ON "Consentement"("entrepriseBeneficiaireId");
CREATE INDEX "JournalOperation_dateHeure_idx" ON "JournalOperation"("dateHeure");
CREATE INDEX "JournalOperation_auteurId_idx" ON "JournalOperation"("auteurId");
CREATE INDEX "JournalOperation_typeCible_idCible_idx" ON "JournalOperation"("typeCible", "idCible");

-- Clés étrangères
ALTER TABLE "Institution" ADD CONSTRAINT "Institution_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Entreprise" ADD CONSTRAINT "Entreprise_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_droitId_fkey" FOREIGN KEY ("droitId") REFERENCES "DroitAcces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_attribueParId_fkey" FOREIGN KEY ("attribueParId") REFERENCES "Compte"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Consentement" ADD CONSTRAINT "Consentement_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Consentement" ADD CONSTRAINT "Consentement_entrepriseBeneficiaireId_fkey" FOREIGN KEY ("entrepriseBeneficiaireId") REFERENCES "Entreprise"("compteId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JournalOperation" ADD CONSTRAINT "JournalOperation_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Compte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReinitialisationMotDePasse" ADD CONSTRAINT "ReinitialisationMotDePasse_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Un seul consentement ACCORDE par (compte, objet, entreprise bénéficiaire).
-- Trigger plutôt qu'index unique partiel : Prisma ne gère pas ces index et
-- proposerait de le supprimer à chaque « migrate dev ».
CREATE FUNCTION consentement_unique_accorde() RETURNS trigger AS $$
BEGIN
  IF NEW."statut" = 'ACCORDE' THEN
    -- Sérialise les octrois d'un même compte pour éviter deux insertions simultanées
    PERFORM pg_advisory_xact_lock(hashtext(NEW."compteId"));
    IF EXISTS (
      SELECT 1 FROM "Consentement"
      WHERE "compteId" = NEW."compteId"
        AND "objet" = NEW."objet"
        AND "entrepriseBeneficiaireId" IS NOT DISTINCT FROM NEW."entrepriseBeneficiaireId"
        AND "statut" = 'ACCORDE'
        AND "id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'Un consentement % est déjà accordé pour ce compte', NEW."objet"
        USING ERRCODE = 'unique_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER consentement_unique_accorde
BEFORE INSERT OR UPDATE OF "statut", "objet", "entrepriseBeneficiaireId" ON "Consentement"
FOR EACH ROW EXECUTE FUNCTION consentement_unique_accorde();
