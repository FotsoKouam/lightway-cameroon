// Mêmes règles que le service users (normaliserTelephone) : 9 chiffres commençant par 6 ou 2

export function chiffresTelephone(saisie: string): string {
  let chiffres = saisie.replace(/\D/g, '');
  if (chiffres.startsWith('00237')) {
    chiffres = chiffres.slice(5);
  } else if (chiffres.startsWith('237') && chiffres.length === 12) {
    chiffres = chiffres.slice(3);
  }
  return chiffres.slice(0, 9);
}

// « 699123456 » → « 6 99 12 34 56 », au fil de la saisie
export function formaterTelephone(saisie: string): string {
  const c = chiffresTelephone(saisie);
  return [c.slice(0, 1), c.slice(1, 3), c.slice(3, 5), c.slice(5, 7), c.slice(7, 9)].filter(Boolean).join(' ');
}

export function telephoneValide(saisie: string): boolean {
  return /^[26]\d{8}$/.test(chiffresTelephone(saisie));
}

export function telephoneInternational(saisie: string): string {
  return `+237${chiffresTelephone(saisie)}`;
}

export function emailValide(saisie: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(saisie.trim());
}
