-- Passage des identifiants UUID (texte) à des entiers auto-incrémentés, comme l'exige
-- le contrat d'API (idCompte, idDroit… en int64).
-- ATTENTION : les tables sont recréées et LEUR CONTENU EST PERDU (décision d'équipe :
-- la base ne contient que des données de test). Relancer « npm run seed » ensuite.
-- Les énumérations sont conservées telles quelles.

-- Suppression de l'existant
DROP TRIGGER IF EXISTS consentement_unique_accorde ON "Consentement";
DROP FUNCTION IF EXISTS consentement_unique_accorde();

DROP TABLE IF EXISTS "JournalOperation" CASCADE;
DROP TABLE IF EXISTS "Consentement" CASCADE;
DROP TABLE IF EXISTS "CompteDroit" CASCADE;
DROP TABLE IF EXISTS "DroitAcces" CASCADE;
DROP TABLE IF EXISTS "Entreprise" CASCADE;
DROP TABLE IF EXISTS "Institution" CASCADE;
DROP TABLE IF EXISTS "ReinitialisationMotDePasse" CASCADE;
DROP TABLE IF EXISTS "Session" CASCADE;
DROP TABLE IF EXISTS "Compte" CASCADE;

-- Tables
CREATE TABLE "Compte" (
    "id" SERIAL NOT NULL,
    "identifiant" TEXT NOT NULL,
    "motDePasseHache" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "contact" TEXT,
    "nature" "NatureCompte" NOT NULL DEFAULT 'UTILISATEUR',
    "langue" "Langue" NOT NULL DEFAULT 'FR',
    "statut" "StatutCompte" NOT NULL DEFAULT 'ACTIF',
    "nbEchecsConnexion" INTEGER NOT NULL DEFAULT 0,
    "bloqueJusquA" TIMESTAMP(3),
    "motifBlocage" TEXT,
    "derniereConnexion" TIMESTAMP(3),
    "dateSuppression" TIMESTAMP(3),
    "reputation" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateModification" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Compte_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
    "id" SERIAL NOT NULL,
    "compteId" INTEGER NOT NULL,
    "jetonHache" TEXT NOT NULL,
    "appareil" TEXT,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateRevocation" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReinitialisationMotDePasse" (
    "id" SERIAL NOT NULL,
    "compteId" INTEGER NOT NULL,
    "codeHache" TEXT NOT NULL,
    "nbTentatives" INTEGER NOT NULL DEFAULT 0,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateUtilisation" TIMESTAMP(3),

    CONSTRAINT "ReinitialisationMotDePasse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Institution" (
    "compteId" INTEGER NOT NULL,
    "nomInstitution" TEXT NOT NULL,
    "typeInstitution" TEXT NOT NULL,

    CONSTRAINT "Institution_pkey" PRIMARY KEY ("compteId")
);

CREATE TABLE "Entreprise" (
    "compteId" INTEGER NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "secteurActivite" TEXT NOT NULL,

    CONSTRAINT "Entreprise_pkey" PRIMARY KEY ("compteId")
);

CREATE TABLE "DroitAcces" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,

    CONSTRAINT "DroitAcces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompteDroit" (
    "compteId" INTEGER NOT NULL,
    "droitId" INTEGER NOT NULL,
    "dateAttribution" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attribueParId" INTEGER,

    CONSTRAINT "CompteDroit_pkey" PRIMARY KEY ("compteId","droitId")
);

CREATE TABLE "Consentement" (
    "id" SERIAL NOT NULL,
    "compteId" INTEGER NOT NULL,
    "objet" "ObjetConsentement" NOT NULL,
    "statut" "StatutConsentement" NOT NULL DEFAULT 'ACCORDE',
    "dateOctroi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateRetrait" TIMESTAMP(3),
    "entrepriseBeneficiaireId" INTEGER,

    CONSTRAINT "Consentement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JournalOperation" (
    "id" SERIAL NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auteurId" INTEGER,
    "typeAction" "TypeAction" NOT NULL,
    "serviceSource" TEXT NOT NULL DEFAULT 'utilisateurs',
    "typeCible" TEXT NOT NULL,
    "idCible" TEXT,
    "detail" TEXT,

    CONSTRAINT "JournalOperation_pkey" PRIMARY KEY ("id")
);

-- Index
CREATE UNIQUE INDEX "Compte_identifiant_key" ON "Compte"("identifiant");
CREATE INDEX "Compte_nature_idx" ON "Compte"("nature");
CREATE INDEX "Compte_statut_idx" ON "Compte"("statut");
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
ALTER TABLE "Session" ADD CONSTRAINT "Session_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReinitialisationMotDePasse" ADD CONSTRAINT "ReinitialisationMotDePasse_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Institution" ADD CONSTRAINT "Institution_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Entreprise" ADD CONSTRAINT "Entreprise_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_droitId_fkey" FOREIGN KEY ("droitId") REFERENCES "DroitAcces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompteDroit" ADD CONSTRAINT "CompteDroit_attribueParId_fkey" FOREIGN KEY ("attribueParId") REFERENCES "Compte"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Consentement" ADD CONSTRAINT "Consentement_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "Compte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Consentement" ADD CONSTRAINT "Consentement_entrepriseBeneficiaireId_fkey" FOREIGN KEY ("entrepriseBeneficiaireId") REFERENCES "Entreprise"("compteId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JournalOperation" ADD CONSTRAINT "JournalOperation_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Compte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Un seul consentement ACCORDE par (compte, objet, entreprise bénéficiaire).
-- Trigger plutôt qu'index unique partiel : Prisma ne gère pas ces index et
-- proposerait de le supprimer à chaque « migrate dev ».
CREATE FUNCTION consentement_unique_accorde() RETURNS trigger AS $$
BEGIN
  IF NEW."statut" = 'ACCORDE' THEN
    -- Sérialise les octrois d'un même compte pour éviter deux insertions simultanées
    PERFORM pg_advisory_xact_lock(NEW."compteId");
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
