import { EtapeItineraire, TypeManoeuvre } from '../integration/itineraire/fournisseur-itineraire';
import { Instruction } from './trajets.types';

// Rédaction des instructions de guidage en français et en anglais (M5).
// Les deux langues sont toujours fournies : le mobile choisit selon la langue du profil.

// Ordinal français d'une sortie : 1re, 2e, 3e…
export function ordinalFr(n: number): string {
  return n === 1 ? '1re' : `${n}e`;
}

// Ordinal anglais : 1st, 2nd, 3rd, 4th… 11th, 12th, 13th, 21st…
export function ordinalEn(n: number): string {
  const centaine = n % 100;
  if (centaine >= 11 && centaine <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

// Verbe de chaque manœuvre « simple », suivi de « sur <route> » quand la route a un nom
const VERBES: Partial<Record<TypeManoeuvre, { fr: string; en: string }>> = {
  DEPART: { fr: 'Partez', en: 'Head out' },
  TOUT_DROIT: { fr: 'Continuez tout droit', en: 'Continue straight' },
  TOURNER_GAUCHE: { fr: 'Tournez à gauche', en: 'Turn left' },
  TOURNER_DROITE: { fr: 'Tournez à droite', en: 'Turn right' },
  SERRER_GAUCHE: { fr: 'Serrez à gauche', en: 'Keep left' },
  SERRER_DROITE: { fr: 'Serrez à droite', en: 'Keep right' },
  DEMI_TOUR: { fr: 'Faites demi-tour', en: 'Make a U-turn' },
  SORTIE_ROND_POINT: { fr: 'Sortez du rond-point', en: 'Exit the roundabout' },
};

// Options de rédaction : « recalcul » = le conducteur roule déjà (après un écart), le
// départ devient « Reprenez l'itinéraire » au lieu de « Partez »
export interface OptionsRedaction {
  recalcul?: boolean;
}

// Textes d'une étape. « destination » sert à la phrase d'arrivée.
export function rediger(
  etape: EtapeItineraire,
  destination: string,
  options: OptionsRedaction = {},
): { texteFr: string; texteEn: string } {
  const route = etape.nomRoute;
  const surFr = route ? ` sur ${route}` : '';
  const surEn = route ? ` onto ${route}` : '';

  switch (etape.typeManoeuvre) {
    case 'ROND_POINT':
      if (etape.sortieRondPoint) {
        return {
          texteFr: `Au rond-point, prenez la ${ordinalFr(etape.sortieRondPoint)} sortie${surFr}`,
          texteEn: `At the roundabout, take the ${ordinalEn(etape.sortieRondPoint)} exit${surEn}`,
        };
      }
      return { texteFr: `Au rond-point, continuez${surFr}`, texteEn: `At the roundabout, continue${surEn}` };
    case 'PEAGE':
      return { texteFr: 'Péage : préparez votre paiement', texteEn: 'Toll ahead: get ready to pay' };
    case 'ARRIVEE':
      // Formulation sans accord (« arrivé·e ») : le genre du conducteur n'est pas connu
      return { texteFr: `Arrivée à destination : ${destination}`, texteEn: `You have arrived at ${destination}` };
    case 'DEPART':
      if (options.recalcul) {
        return { texteFr: `Reprenez l'itinéraire${surFr}`, texteEn: route ? `Rejoin the route on ${route}` : 'Rejoin the route' };
      }
      return { texteFr: `Partez${surFr}`, texteEn: route ? `Head out on ${route}` : 'Head out' };
    default: {
      const verbe = VERBES[etape.typeManoeuvre] ?? VERBES.TOUT_DROIT;
      return { texteFr: `${verbe.fr}${surFr}`, texteEn: `${verbe.en}${surEn}` };
    }
  }
}

// Retire les instructions redondantes :
// - la sortie d'un rond-point juste après son entrée (« prenez la 2e sortie sur N3 » dit déjà
//   tout) : elle est rattachée à l'entrée, dont elle complète au besoin le nom de route ;
// - un « tout droit » qui ne fait que prolonger la même route que l'étape précédente
//   (OSRM découpe parfois une route en plusieurs étapes).
// Les distances et durées sont additionnées : le total du trajet ne change pas.
export function fusionnerEtapes(etapes: EtapeItineraire[]): EtapeItineraire[] {
  const resultat: EtapeItineraire[] = [];
  for (const etape of etapes) {
    const precedente = resultat[resultat.length - 1];
    const sortieDuRondPoint = precedente?.typeManoeuvre === 'ROND_POINT' && etape.typeManoeuvre === 'SORTIE_ROND_POINT';
    const prolongement =
      precedente &&
      etape.typeManoeuvre === 'TOUT_DROIT' &&
      precedente.typeManoeuvre !== 'ARRIVEE' &&
      etape.nomRoute !== null &&
      etape.nomRoute === precedente.nomRoute;
    if (sortieDuRondPoint || prolongement) {
      resultat[resultat.length - 1] = {
        ...precedente,
        nomRoute: precedente.nomRoute ?? etape.nomRoute,
        distanceMetres: precedente.distanceMetres + etape.distanceMetres,
        dureeSecondes: precedente.dureeSecondes + etape.dureeSecondes,
      };
    } else {
      resultat.push(etape);
    }
  }
  return resultat;
}

const arrondir = (valeur: number) => Math.round(valeur * 1e6) / 1e6;

// Étapes du moteur d'itinéraire → instructions du contrat, numérotées à partir de 1
export function redigerInstructions(
  etapes: EtapeItineraire[],
  destination: string,
  options: OptionsRedaction = {},
): Instruction[] {
  return fusionnerEtapes(etapes).map((etape, index) => ({
    ordre: index + 1,
    type: etape.typeManoeuvre,
    ...rediger(etape, destination, options),
    nomRoute: etape.nomRoute,
    position: { lat: arrondir(etape.position.lat), lng: arrondir(etape.position.lng) },
    sortieRondPoint: etape.sortieRondPoint,
    distanceMetres: etape.typeManoeuvre === 'ARRIVEE' ? 0 : etape.distanceMetres,
    dureeSecondes: etape.typeManoeuvre === 'ARRIVEE' ? 0 : etape.dureeSecondes,
  }));
}
