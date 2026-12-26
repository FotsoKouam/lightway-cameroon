import { ActionCompte, CompteResume, FiltreComptes, StatutCompte } from '../models/compte-resume';
import { CouleurPastille } from '../models/couleur-pastille';

export function actionPour(compte: Pick<CompteResume, 'statut' | 'nature'>): ActionCompte {
  if (compte.statut === 'En attente') {
    return { type: 'valider', libelle: 'Valider', variante: 'plein' };
  }
  if (compte.statut === 'Bloqué' || compte.statut === 'Verrouillé') {
    return { type: 'debloquer', libelle: 'Débloquer', variante: 'contour' };
  }
  if (compte.nature === 'Administrateur') {
    return { type: 'detail', libelle: 'Voir', variante: 'contour' };
  }
  return { type: 'bloquer', libelle: 'Bloquer', variante: 'danger' };
}

export function couleurStatut(statut: StatutCompte): CouleurPastille {
  switch (statut) {
    case 'Actif':
      return 'vert';
    case 'Bloqué':
      return 'rouge';
    default:
      return 'orange';
  }
}

export function estBloque(statut: StatutCompte): boolean {
  return statut === 'Bloqué' || statut === 'Verrouillé';
}

export function filtrerComptes(comptes: CompteResume[], recherche: string, filtre: FiltreComptes): CompteResume[] {
  const texte = recherche.trim().toLowerCase();
  return comptes.filter((compte) => {
    const correspondTexte =
      texte === '' || compte.nom.toLowerCase().includes(texte) || compte.detail.toLowerCase().includes(texte);
    const correspondFiltre =
      filtre === 'tous' ||
      (filtre === 'attente' && compte.statut === 'En attente') ||
      (filtre === 'bloques' && estBloque(compte.statut));
    return correspondTexte && correspondFiltre;
  });
}
