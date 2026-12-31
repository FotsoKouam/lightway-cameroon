import { designeEmpreinte } from './horsligne.controller';

describe('designeEmpreinte', () => {
  const ETAG = '"abc"';

  it.each([
    ['"abc"', true],
    ['W/"abc"', true],
    ['"x", "abc"', true],
    ['*', true],
    ['"abd"', false],
    ['abc', false],
    [undefined, false],
    ['', false],
  ])('« %s » → %s', (entete, attendu) => {
    expect(designeEmpreinte(entete, ETAG)).toBe(attendu);
  });
});
