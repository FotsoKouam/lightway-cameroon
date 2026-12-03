export function initiales(nom: string): string {
  const mots = nom.trim().split(' ');
  const premiere = mots[0].charAt(0);
  const deuxieme = mots.length > 1 ? mots[1].charAt(0) : '';
  return (premiere + deuxieme).toUpperCase();
}
export function garderChiffres(texte: string): string {
  let resultat = '';
  for (const lettre of texte) {
    if (lettre >= '0' && lettre <= '9') {
      resultat = resultat + lettre;
    }
  }
  return resultat;
}