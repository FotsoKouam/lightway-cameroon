import { ErreursMotDePasse } from '../models/erreurs-mot-de-passe';

export const LONGUEUR_MINIMALE = 8;

export function verifierProfil(nom: string, telephone: string): string {
  if (nom.trim() === '') {
    return 'Le nom est obligatoire.';
  }
  if (telephone.trim() === '') {
    return 'Le téléphone est obligatoire.';
  }
  return '';
}

export function verifierMotDePasse(
  ancien: string,
  nouveau: string,
  confirmation: string,
): ErreursMotDePasse {
  const erreurs: ErreursMotDePasse = { ancien: '', nouveau: '', confirmation: '' };
  if (ancien === '') {
    erreurs.ancien = 'Saisissez votre mot de passe actuel.';
  }
  if (nouveau.length < LONGUEUR_MINIMALE) {
    erreurs.nouveau = '8 caractères minimum.';
  }
  if (nouveau !== confirmation) {
    erreurs.confirmation = 'Les mots de passe ne correspondent pas.';
  }
  return erreurs;
}

export function aDesErreurs(erreurs: ErreursMotDePasse): boolean {
  return erreurs.ancien !== '' || erreurs.nouveau !== '' || erreurs.confirmation !== '';
}

export function forceMotDePasse(motDePasse: string): number {
  if (motDePasse === '') {
    return 0;
  }
  if (motDePasse.length < LONGUEUR_MINIMALE) {
    return 1;
  }
  let aChiffre = false;
  let aMajuscule = false;
  for (const lettre of motDePasse) {
    if (lettre >= '0' && lettre <= '9') {
      aChiffre = true;
    }
    if (lettre >= 'A' && lettre <= 'Z') {
      aMajuscule = true;
    }
  }
  let force = 1;
  if (aChiffre) {
    force = force + 1;
  }
  if (aMajuscule) {
    force = force + 1;
  }
  return force;
}

export function verifierIdentifiants(identifiant: string, motDePasse: string): string {
  if (identifiant.trim() === '' || motDePasse === '') {
    return 'Saisissez votre identifiant et votre mot de passe.';
  }
  return '';
}