export type Langue = 'Français' | 'English';

export interface Compte {
  nom: string;
  telephone: string;
  identifiant: string;
  langue: Langue;
  type: string;
  statut: string;
  creeLe: string;
  derniereConnexion: string;
}

export interface DonneesProfil {
  nom: string;
  telephone: string;
  langue: Langue;
}

export interface DonneesMotDePasse {
  ancien: string;
  nouveau: string;
  confirmation: string;
}