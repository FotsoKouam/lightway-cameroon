import { NatureCompte, PrismaClient, StatutCompte, TypeAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { DROITS, DROITS_ADMINISTRATEUR, TOURS_BCRYPT } from '../src/common/constantes';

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
  if (motDePasse.length < 8 || motDePasse.length > 72) {
    throw new Error('ADMIN_MOT_DE_PASSE doit contenir entre 8 et 72 caractères');
  }

  const droits = await prisma.droitAcces.findMany({ where: { code: { in: DROITS_ADMINISTRATEUR } } });
  const administrateur = await prisma.compte.create({
    data: {
      identifiant,
      motDePasseHache: await bcrypt.hash(motDePasse, TOURS_BCRYPT),
      nom: process.env.ADMIN_NOM?.trim() || 'Administrateur',
      nature: NatureCompte.ADMINISTRATEUR,
      statut: StatutCompte.ACTIF,
      droits: { create: droits.map((droit) => ({ droit: { connect: { id: droit.id } } })) },
    },
  });

  await prisma.journalOperation.create({
    data: {
      typeAction: TypeAction.CREATION,
      typeCible: 'COMPTE',
      idCible: administrateur.id,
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
