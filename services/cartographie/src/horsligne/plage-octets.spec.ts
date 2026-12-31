import { lirePlage } from './plage-octets';

describe('lirePlage', () => {
  it.each([
    [undefined, null],
    ['', null],
    ['bytes=0-99', { debut: 0, fin: 99 }],
    ['bytes=100-', { debut: 100, fin: 999 }],
    ['bytes=900-5000', { debut: 900, fin: 999 }],
    ['bytes=-200', { debut: 800, fin: 999 }],
    ['bytes=-5000', { debut: 0, fin: 999 }],
    [' bytes=5-5 ', { debut: 5, fin: 5 }],
  ])('« %s » sur 1000 octets → %j', (entete, attendu) => {
    expect(lirePlage(entete, 1000)).toEqual(attendu);
  });

  it.each(['bytes=0-1,5-9', 'octets=0-9', 'bytes=-', 'bytes=abc', 'bytes=50-10'])(
    'sert le fichier entier pour « %s » (plusieurs plages, forme inconnue ou inversée)',
    (entete) => {
      expect(lirePlage(entete, 1000)).toBeNull();
    },
  );

  it.each([
    ['bytes=1000-', 1000],
    ['bytes=2000-3000', 1000],
    ['bytes=-0', 1000],
    ['bytes=-10', 0],
  ])('« %s » sur %i octets est impossible (416)', (entete, taille) => {
    expect(lirePlage(entete, taille)).toBe('impossible');
  });
});
