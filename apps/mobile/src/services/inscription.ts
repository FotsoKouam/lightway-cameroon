import { authApi, DemandeInscription, setTokens } from './api';
import { estOrganisation, signupStore } from '../stores/signup-store';

export type ResultatInscription = { connecte: boolean };

// Crée le compte avec les données des étapes. Un particulier est connecté aussitôt ;
// une organisation attend la validation d'un administrateur et se connectera plus tard.
export async function creerCompte(consentementPosition: boolean): Promise<ResultatInscription> {
  const data = signupStore.getData();
  const nature = data.nature ?? 'UTILISATEUR';
  const organisation = estOrganisation(nature);

  const demande: DemandeInscription = {
    nature,
    nom: data.nom ?? '',
    identifiant: data.identifiant ?? '',
    motDePasse: data.motDePasse ?? '',
    langue: data.langue ?? 'FR',
    ...(organisation ? {} : { consentementPosition }),
    ...(nature === 'INSTITUTION' ? { nomInstitution: data.nomInstitution, typeInstitution: data.typeInstitution } : {}),
    ...(nature === 'ENTREPRISE' ? { raisonSociale: data.raisonSociale, secteurActivite: data.secteurActivite } : {}),
  };

  await authApi.register(demande);

  if (organisation) {
    return { connecte: false };
  }

  try {
    const session = await authApi.login(demande.identifiant, demande.motDePasse);
    await setTokens(session.accessToken, session.refreshToken);
    return { connecte: true };
  } catch {
    // Le compte existe : l'utilisateur pourra se connecter depuis l'écran de connexion
    return { connecte: false };
  }
}

// Étape à rouvrir pour corriger un champ refusé par le serveur
export function etapePourChamp(champ: string): '/signup/info' | '/signup/organisation' | null {
  if (['nom', 'identifiant', 'motDePasse', 'langue', 'contact'].includes(champ)) {
    return '/signup/info';
  }
  if (['nomInstitution', 'typeInstitution', 'raisonSociale', 'secteurActivite'].includes(champ)) {
    return '/signup/organisation';
  }
  return null;
}
