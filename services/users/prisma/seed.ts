import { NatureCompte, PrismaClient, StatutCompte, TypeAction } from '@prisma/client';
import {
  DROITS,
  DROITS_ADMINISTRATEUR,
  LONGUEUR_MAX_MOT_DE_PASSE,
  LONGUEUR_MIN_MOT_DE_PASSE,
} from '../src/common/constantes';
import { hacherMotDePasse } from '../src/common/mot-de-passe';

const prisma = new PrismaClient();

// Crée ou met à jour le catalogue des droits d'accès
async function creerDroits(): Promise<void> {
  for (const [code, libelle] of Object.entries(DROITS)) {
    await prisma.droitAcces.upsert({
      where: { code },
      update: { libelle },
      create: { code, libelle },
    });
  }
  console.log(`${Object.keys(DROITS).length} droits d'accès à jour`);
}

// Crée le premier administrateur, seulement s'il n'existe encore aucun administrateur
async function creerPremierAdministrateur(): Promise<void> {
  const administrateurExistant = await prisma.compte.findFirst({
    where: { nature: NatureCompte.ADMINISTRATEUR, statut: { not: StatutCompte.SUPPRIME } },
  });
  if (administrateurExistant) {
    console.log('Un administrateur existe déjà : aucun compte créé');
    return;
  }

  const identifiant = process.env.ADMIN_IDENTIFIANT?.trim().toLowerCase();
  const motDePasse = process.env.ADMIN_MOT_DE_PASSE;
  if (!identifiant || !motDePasse) {
    throw new Error('Renseignez ADMIN_IDENTIFIANT et ADMIN_MOT_DE_PASSE pour créer le premier administrateur');
  }
  if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE || motDePasse.length > LONGUEUR_MAX_MOT_DE_PASSE) {
    throw new Error(
      `ADMIN_MOT_DE_PASSE doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
    );
  }

  const droits = await prisma.droitAcces.findMany({ where: { code: { in: DROITS_ADMINISTRATEUR } } });
  const administrateur = await prisma.compte.create({
    data: {
      identifiant,
      motDePasseHache: await hacherMotDePasse(motDePasse),
      nom: process.env.ADMIN_NOM?.trim() || 'Administrateur',
      contact: process.env.ADMIN_CONTACT?.trim() || null,
      nature: NatureCompte.ADMINISTRATEUR,
      statut: StatutCompte.ACTIF,
      droits: { create: droits.map((droit) => ({ droit: { connect: { id: droit.id } } })) },
    },
  });

  await prisma.journalOperation.create({
    data: {
      typeAction: TypeAction.CREATION,
      typeCible: 'COMPTE',
      idCible: String(administrateur.id),
      detail: 'Premier administrateur créé par le seed',
    },
  });
  console.log(`Premier administrateur créé : ${identifiant}`);
}

// Point d'entrée du seed
async function principal(): Promise<void> {
  await creerDroits();
  await creerPremierAdministrateur();
}

principal()
  .then(() => prisma.$disconnect())
  .catch(async (erreur) => {
    console.error(erreur);
    await prisma.$disconnect();
    process.exit(1);
  });
