import { Logger } from '@nestjs/common';
import { ServiceExterieurIndisponible } from '../erreurs-integration';
import { CacheMemoire } from '../provisoires/cache.provisoire';
import { ClientUtilisateurs } from './client-utilisateurs';
import { DUREE_SECOURS_CONSENTEMENT_SECONDES, VerificateurConsentement } from './verificateur-consentement';

describe('VerificateurConsentement', () => {
  let consentementAccorde: jest.Mock;
  let cache: CacheMemoire;
  let verificateur: VerificateurConsentement;
  const panne = () => new ServiceExterieurIndisponible('utilisateurs');

  beforeEach(() => {
    consentementAccorde = jest.fn();
    cache = new CacheMemoire();
    verificateur = new VerificateurConsentement({ consentementAccorde } as unknown as ClientUtilisateurs, cache);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('interroge le service users à chaque fois quand il répond', async () => {
    consentementAccorde.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    await expect(verificateur.estAccorde(7, 'COLLECTE_POSITION')).resolves.toBe(true);
    // Retrait du consentement : pris en compte tout de suite, malgré le cache
    await expect(verificateur.estAccorde(7, 'COLLECTE_POSITION')).resolves.toBe(false);
    expect(consentementAccorde).toHaveBeenCalledWith(7, 'COLLECTE_POSITION');
  });

  it('reprend la dernière réponse (accord ou refus) si le service users tombe en panne', async () => {
    const ecrire = jest.spyOn(cache, 'ecrire');
    consentementAccorde.mockResolvedValueOnce(true).mockRejectedValueOnce(panne());

    await verificateur.estAccorde(7, 'COLLECTE_POSITION');
    await expect(verificateur.estAccorde(7, 'COLLECTE_POSITION')).resolves.toBe(true);
    expect(ecrire).toHaveBeenCalledWith('consentement:v1:7:COLLECTE_POSITION', { accorde: true }, DUREE_SECOURS_CONSENTEMENT_SECONDES);

    consentementAccorde.mockResolvedValueOnce(false).mockRejectedValueOnce(panne());
    await verificateur.estAccorde(8, 'COLLECTE_POSITION');
    await expect(verificateur.estAccorde(8, 'COLLECTE_POSITION')).resolves.toBe(false);
  });

  it('signale l’indisponibilité sans réponse récente en cache', async () => {
    consentementAccorde.mockRejectedValue(panne());

    await expect(verificateur.estAccorde(7, 'COLLECTE_POSITION')).rejects.toBeInstanceOf(ServiceExterieurIndisponible);
  });

  it('ne mélange ni les comptes ni les objets de consentement', async () => {
    consentementAccorde.mockResolvedValueOnce(true).mockRejectedValue(panne());

    await verificateur.estAccorde(7, 'COLLECTE_POSITION');
    await expect(verificateur.estAccorde(8, 'COLLECTE_POSITION')).rejects.toBeInstanceOf(ServiceExterieurIndisponible);
    await expect(verificateur.estAccorde(7, 'DONNEES_CONDUITE')).rejects.toBeInstanceOf(ServiceExterieurIndisponible);
  });

  it('laisse remonter les erreurs qui ne sont pas des pannes', async () => {
    consentementAccorde.mockRejectedValue(new TypeError('bogue'));

    await expect(verificateur.estAccorde(7, 'COLLECTE_POSITION')).rejects.toThrow('bogue');
  });
});
