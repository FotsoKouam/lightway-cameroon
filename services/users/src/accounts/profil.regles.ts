import { HttpStatus } from '@nestjs/common';
import { NatureCompte } from '@prisma/client';
import { CodeErreur, DetailErreur, ErreurApi } from '../common/erreurs';
import { ProfileUpdateDto } from './dto/profile-update.dto';

export const CHAMPS_INSTITUTION = ['nomInstitution', 'typeInstitution'] as const;
export const CHAMPS_ENTREPRISE = ['raisonSociale', 'secteurActivite'] as const;
const CHAMPS_COMMUNS = ['nom', 'contact', 'langue'] as const;

type ChampProfil = (typeof CHAMPS_COMMUNS)[number] | (typeof CHAMPS_INSTITUTION)[number] | (typeof CHAMPS_ENTREPRISE)[number];
type ChampsOptionnels = Partial<Record<ChampProfil, unknown>>;

// Noms des champs réellement fournis (utile pour le journal : jamais les valeurs, qui sont personnelles)
export function champsRenseignes(donnees: ChampsOptionnels): string[] {
  return [...CHAMPS_COMMUNS, ...CHAMPS_INSTITUTION, ...CHAMPS_ENTREPRISE].filter(
    (champ) => donnees[champ] !== undefined,
  );
}

// Détails d'erreur pour les champs qui ne concernent pas la nature du compte
// (ex. raisonSociale sur un conducteur, nomInstitution sur une entreprise)
export function champsNonApplicables(nature: NatureCompte, donnees: ChampsOptionnels): DetailErreur[] {
  const interdits: readonly ChampProfil[] = [
    ...(nature === NatureCompte.INSTITUTION ? [] : CHAMPS_INSTITUTION),
    ...(nature === NatureCompte.ENTREPRISE ? [] : CHAMPS_ENTREPRISE),
  ];
  return interdits
    .filter((champ) => donnees[champ] !== undefined)
    .map((champ) => ({ champ, message: `Ce champ ne s'applique pas à un compte ${nature}` }));
}

// Lève 400 VALIDATION_ERROR si le corps contient des champs étrangers à la nature du compte
export function verifierChampsPourNature(nature: NatureCompte, donnees: ChampsOptionnels): void {
  const details = champsNonApplicables(nature, donnees);
  if (details.length > 0) {
    throw new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
      details,
    });
  }
}

export type MiseAJourProfil = Pick<ProfileUpdateDto, ChampProfil>;
