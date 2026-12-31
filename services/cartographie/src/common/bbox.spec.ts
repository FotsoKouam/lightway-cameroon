import { analyserBbox } from './bbox';

describe('analyserBbox', () => {
  it('lit ouest,sud,est,nord', () => {
    expect(analyserBbox('11.4,3.8,11.6,3.95')).toEqual({ ouest: 11.4, sud: 3.8, est: 11.6, nord: 3.95 });
    expect(analyserBbox(' -1 , -2 , 3 , 4 ')).toEqual({ ouest: -1, sud: -2, est: 3, nord: 4 });
  });

  it.each([
    ['absent', undefined],
    ['répété dans l’URL (tableau)', ['1,2,3,4', '1,2,3,4']],
    ['à 3 nombres', '1,2,3'],
    ['à 5 nombres', '1,2,3,4,5'],
    ['avec un texte', '1,2,trois,4'],
    ['avec une valeur vide', '1,,3,4'],
    ['en notation exponentielle', '1e1,2,30,4'],
    ['à l’ouest après l’est', '12,3,11,4'],
    ['au sud après le nord', '11,4,12,3'],
    ['réduit à une ligne', '11,3,11,4'],
    ['hors des longitudes', '-181,3,12,4'],
    ['hors des latitudes', '11,3,12,91'],
  ])('refuse un bbox %s', (_cas, valeur) => {
    expect(analyserBbox(valeur)).toBeNull();
  });
});
