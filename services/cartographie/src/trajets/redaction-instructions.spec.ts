import { EtapeItineraire, TypeManoeuvre } from '../integration/itineraire/fournisseur-itineraire';
import { fusionnerEtapes, ordinalEn, ordinalFr, rediger, redigerInstructions } from './redaction-instructions';

function etape(typeManoeuvre: TypeManoeuvre, nomRoute: string | null = null, valeurs: Partial<EtapeItineraire> = {}): EtapeItineraire {
  return { typeManoeuvre, position: { lat: 3.8667, lng: 11.5167 }, nomRoute, sortieRondPoint: null, distanceMetres: 100, dureeSecondes: 10, ...valeurs };
}

describe('ordinaux', () => {
  it.each([
    [1, '1re', '1st'],
    [2, '2e', '2nd'],
    [3, '3e', '3rd'],
    [4, '4e', '4th'],
    [11, '11e', '11th'],
    [12, '12e', '12th'],
    [13, '13e', '13th'],
    [21, '21e', '21st'],
  ])('%i → %s / %s', (n, fr, en) => {
    expect(ordinalFr(n)).toBe(fr);
    expect(ordinalEn(n)).toBe(en);
  });
});

describe('rediger', () => {
  it.each<[TypeManoeuvre, string, string]>([
    ['DEPART', 'Partez sur N3', 'Head out on N3'],
    ['TOUT_DROIT', 'Continuez tout droit sur N3', 'Continue straight onto N3'],
    ['TOURNER_GAUCHE', 'Tournez à gauche sur N3', 'Turn left onto N3'],
    ['TOURNER_DROITE', 'Tournez à droite sur N3', 'Turn right onto N3'],
    ['SERRER_GAUCHE', 'Serrez à gauche sur N3', 'Keep left onto N3'],
    ['SERRER_DROITE', 'Serrez à droite sur N3', 'Keep right onto N3'],
    ['DEMI_TOUR', 'Faites demi-tour sur N3', 'Make a U-turn onto N3'],
    ['SORTIE_ROND_POINT', 'Sortez du rond-point sur N3', 'Exit the roundabout onto N3'],
    ['PEAGE', 'Péage : préparez votre paiement', 'Toll ahead: get ready to pay'],
  ])('rédige %s dans les deux langues', (type, fr, en) => {
    expect(rediger(etape(type, 'N3'), 'Douala')).toEqual({ texteFr: fr, texteEn: en });
  });

  it('omet la route quand elle n’a pas de nom', () => {
    expect(rediger(etape('TOURNER_DROITE'), 'Douala')).toEqual({ texteFr: 'Tournez à droite', texteEn: 'Turn right' });
    expect(rediger(etape('DEPART'), 'Douala')).toEqual({ texteFr: 'Partez', texteEn: 'Head out' });
  });

  it('donne le numéro de sortie au rond-point (exemple du contrat)', () => {
    expect(rediger(etape('ROND_POINT', 'N3', { sortieRondPoint: 2 }), 'Douala')).toEqual({
      texteFr: 'Au rond-point, prenez la 2e sortie sur N3',
      texteEn: 'At the roundabout, take the 2nd exit onto N3',
    });
    expect(rediger(etape('ROND_POINT', null, { sortieRondPoint: null }), 'Douala')).toEqual({
      texteFr: 'Au rond-point, continuez',
      texteEn: 'At the roundabout, continue',
    });
  });

  it('après un recalcul, invite à reprendre l’itinéraire au lieu de partir', () => {
    expect(rediger(etape('DEPART', 'N3'), 'Douala', { recalcul: true })).toEqual({
      texteFr: "Reprenez l'itinéraire sur N3",
      texteEn: 'Rejoin the route on N3',
    });
    expect(rediger(etape('DEPART'), 'Douala', { recalcul: true })).toEqual({
      texteFr: "Reprenez l'itinéraire",
      texteEn: 'Rejoin the route',
    });
    // Les autres manœuvres ne changent pas
    expect(rediger(etape('TOURNER_GAUCHE', 'N3'), 'Douala', { recalcul: true }).texteFr).toBe('Tournez à gauche sur N3');
  });

  it('nomme la destination à l’arrivée', () => {
    expect(rediger(etape('ARRIVEE'), 'Total Mvan')).toEqual({
      texteFr: 'Arrivée à destination : Total Mvan',
      texteEn: 'You have arrived at Total Mvan',
    });
  });
});

describe('fusionnerEtapes', () => {
  it('regroupe un « tout droit » qui prolonge la même route', () => {
    const etapes = [etape('DEPART', 'N3'), etape('TOUT_DROIT', 'N3', { distanceMetres: 250, dureeSecondes: 20 }), etape('TOURNER_GAUCHE', 'N3')];

    expect(fusionnerEtapes(etapes)).toEqual([
      etape('DEPART', 'N3', { distanceMetres: 350, dureeSecondes: 30 }),
      etape('TOURNER_GAUCHE', 'N3'),
    ]);
  });

  it('rattache la sortie d’un rond-point à son entrée, sans perdre de distance', () => {
    const etapes = [
      etape('ROND_POINT', null, { sortieRondPoint: 2, distanceMetres: 40, dureeSecondes: 5 }),
      etape('SORTIE_ROND_POINT', 'N3', { distanceMetres: 1200, dureeSecondes: 90 }),
      etape('TOURNER_DROITE', 'N1'),
    ];

    expect(fusionnerEtapes(etapes)).toEqual([
      etape('ROND_POINT', 'N3', { sortieRondPoint: 2, distanceMetres: 1240, dureeSecondes: 95 }),
      etape('TOURNER_DROITE', 'N1'),
    ]);
  });

  it('garde une sortie de rond-point isolée (sans entrée juste avant)', () => {
    expect(fusionnerEtapes([etape('DEPART', 'N3'), etape('SORTIE_ROND_POINT', 'N1')])).toHaveLength(2);
  });

  it('garde les « tout droit » sur une autre route ou sans nom', () => {
    const etapes = [etape('DEPART', 'N3'), etape('TOUT_DROIT', 'N1'), etape('TOUT_DROIT', null), etape('TOUT_DROIT', null)];

    expect(fusionnerEtapes(etapes)).toHaveLength(4);
  });
});

describe('redigerInstructions', () => {
  it('numérote à partir de 1, arrondit les positions et met 0 à l’arrivée', () => {
    const instructions = redigerInstructions(
      [
        etape('DEPART', 'N3', { position: { lat: 3.866712345678, lng: 11.516712345678 } }),
        etape('ARRIVEE', null, { distanceMetres: 12, dureeSecondes: 3 }),
      ],
      'Douala',
    );

    expect(instructions).toEqual([
      {
        ordre: 1,
        type: 'DEPART',
        texteFr: 'Partez sur N3',
        texteEn: 'Head out on N3',
        nomRoute: 'N3',
        position: { lat: 3.866712, lng: 11.516712 },
        sortieRondPoint: null,
        distanceMetres: 100,
        dureeSecondes: 10,
      },
      expect.objectContaining({ ordre: 2, type: 'ARRIVEE', distanceMetres: 0, dureeSecondes: 0 }),
    ]);
  });
});
