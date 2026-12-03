import { ActionCompte, CompteResume, FiltreComptes, StatutCompte } from '../models/compte-resume';
import { CouleurPastille } from '../models/couleur-pastille';

export function actionPour(compte: CompteResume): ActionCompte {
  if (compte.statut === 'En attente de droits') {
    return { type: 'attribuer', libelle: 'Attribuer les droits', variante: 'contour' };
  }
  if (compte.statut === 'Bloqué') {
    return { type: 'debloquer', libelle: 'Débloquer', variante: 'contour' };
  }
  if (compte.nature === 'Administrateur') {
    return { type: 'detail', libelle: 'Voir le détail', variante: 'contour' };
  }
  return { type: 'bloquer', libelle: 'Bloquer', variante: 'danger' };
}

export function couleurStatut(statut: StatutCompte): CouleurPastille {
  if (statut === 'Actif') {
    return 'vert';
  }
  if (statut === 'Bloqué') {
    return 'rouge';
  }
  return 'orange';
}

export function filtrerComptes(
  comptes: CompteResume[],
  recherche: string,
  filtre: FiltreComptes,
): CompteResume[] {
  const texte = recherche.trim().toLowerCase();
  return comptes.filter((compte) => {
    const correspondTexte =
      texte === '' ||
      compte.nom.toLowerCase().includes(texte) ||
      compte.identifiant.toLowerCase().includes(texte);
    const correspondFiltre =
      filtre === 'tous' ||
      (filtre === 'attente' && compte.statut === 'En attente de droits') ||
      (filtre === 'bloques' && compte.statut === 'Bloqué');
    return correspondTexte && correspondFiltre;
  });
}