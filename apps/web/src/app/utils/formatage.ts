export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  return ((mots[0]?.charAt(0) ?? '') + (mots[1]?.charAt(0) ?? '')).toUpperCase();
}

export function garderChiffres(texte: string): string {
  return texte.replace(/\D/g, '');
}

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const FORMAT_HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function formaterDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : FORMAT_DATE.format(date);
}

// « à l'instant », « il y a 5 min », « hier à 14:02 », « 3 mars 2026 »
export function formaterDateRelative(iso: string, maintenant = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const minutes = Math.floor((maintenant.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) {
    return 'à l’instant';
  }
  if (minutes < 60) {
    return `il y a ${minutes} min`;
  }
  const hier = new Date(maintenant);
  hier.setDate(hier.getDate() - 1);
  if (date.toDateString() === maintenant.toDateString()) {
    return `aujourd’hui à ${FORMAT_HEURE.format(date)}`;
  }
  if (date.toDateString() === hier.toDateString()) {
    return `hier à ${FORMAT_HEURE.format(date)}`;
  }
  return FORMAT_DATE.format(date);
}
