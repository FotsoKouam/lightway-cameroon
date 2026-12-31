// Lecture de l'en-tête Range (RFC 9110, § 14), pour reprendre un téléchargement interrompu.
// Seule une plage unique est servie : « bytes=debut-fin », « bytes=debut- » ou « bytes=-n »
// (les n derniers octets). Plusieurs plages, ou une unité inconnue : on sert le fichier entier,
// ce que la norme autorise.

export interface Plage {
  debut: number;
  // inclus
  fin: number;
}

// null : servir le fichier entier ; 'impossible' : 416 (la plage ne recouvre aucun octet)
export function lirePlage(entete: string | undefined, taille: number): Plage | 'impossible' | null {
  if (!entete) return null;
  const correspondance = /^bytes=(\d*)-(\d*)$/.exec(entete.trim());
  if (!correspondance) return null;
  const [, debutTexte, finTexte] = correspondance;
  if (debutTexte === '' && finTexte === '') return null;

  if (debutTexte === '') {
    // Suffixe : les n derniers octets
    const n = Number(finTexte);
    if (n === 0 || taille === 0) return 'impossible';
    return { debut: Math.max(0, taille - n), fin: taille - 1 };
  }

  const debut = Number(debutTexte);
  const fin = finTexte === '' ? taille - 1 : Math.min(Number(finTexte), taille - 1);
  if (finTexte !== '' && Number(finTexte) < debut) return null;
  if (debut >= taille) return 'impossible';
  return { debut, fin };
}
