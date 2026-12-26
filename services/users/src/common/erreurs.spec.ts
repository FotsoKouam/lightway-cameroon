import { ArgumentMetadata, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Langue, NatureCompte } from '@prisma/client';
import { InscriptionDto } from '../auth/dto/inscription.dto';
import { RafraichissementDto } from '../auth/dto/rafraichissement.dto';
import { CodeErreur, ErreurApi, HTTP_VERROUILLE } from './erreurs';
import { FiltreExceptions } from './filters/filtre-exceptions.filter';
import { creerPipeValidation } from './validation';

describe('FiltreExceptions', () => {
  const filtre = new FiltreExceptions();

  it('renvoie tel quel le corps d’une ErreurApi', () => {
    const { statut, corps } = filtre.construireReponse(
      new ErreurApi(HTTP_VERROUILLE, CodeErreur.ACCOUNT_TEMPORARILY_LOCKED, 'Bloqué', { retryAfterSeconds: 60 }),
    );

    expect(statut).toBe(423);
    expect(corps).toEqual({ code: 'ACCOUNT_TEMPORARILY_LOCKED', message: 'Bloqué', retryAfterSeconds: 60 });
  });

  it('déduit le code d’une exception NestJS de son statut', () => {
    expect(filtre.construireReponse(new UnauthorizedException('Authentification requise.')).corps).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Authentification requise.',
    });
    expect(filtre.construireReponse(new NotFoundException()).corps.code).toBe('NOT_FOUND');
  });

  it('masque les erreurs inattendues derrière une 500', () => {
    const journal = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { statut, corps } = filtre.construireReponse(new Error('détail interne'));
    journal.mockRestore();

    expect(statut).toBe(500);
    expect(corps).toEqual({ code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur' });
  });
});

describe('Validation des corps de requête', () => {
  const pipe = creerPipeValidation();
  const valider = (metatype: ArgumentMetadata['metatype'], valeur: unknown) =>
    pipe.transform(valeur, { type: 'body', metatype });

  const conducteur = {
    nature: NatureCompte.CONDUCTEUR,
    nom: 'Jean Mballa',
    identifiant: ' 6 70 00 00 00 ',
    motDePasse: 'MotDePasse123',
    contact: '+237670000000',
    langue: Langue.FR,
    consentementPosition: true,
  };

  it('accepte l’exemple « conducteur » du contrat et normalise l’identifiant', async () => {
    const dto = (await valider(InscriptionDto, conducteur)) as InscriptionDto;
    expect(dto.identifiant).toBe('+237670000000');
  });

  it('accepte un mot de passe de 128 caractères et refuse au-delà', async () => {
    await expect(valider(InscriptionDto, { ...conducteur, motDePasse: 'a'.repeat(128) })).resolves.toBeDefined();
    await expect(valider(InscriptionDto, { ...conducteur, motDePasse: 'a'.repeat(129) })).rejects.toBeInstanceOf(
      ErreurApi,
    );
  });

  it('exige le consentement à la collecte de la position pour un conducteur', async () => {
    const erreur = await valider(InscriptionDto, { ...conducteur, consentementPosition: false }).catch((e) => e);

    expect(erreur.getStatus()).toBe(400);
    expect(erreur.getResponse()).toEqual(
      expect.objectContaining({
        code: 'VALIDATION_ERROR',
        message: 'Des champs sont invalides.',
        details: [expect.objectContaining({ champ: 'consentementPosition' })],
      }),
    );
  });

  it('n’exige pas le consentement pour une entreprise, mais exige ses champs propres', async () => {
    const entreprise = {
      nature: NatureCompte.ENTREPRISE,
      nom: 'Transports Express',
      identifiant: 'Contact@Transports.example',
      motDePasse: 'MotDePasse123',
      contact: 'contact@transports.example',
      langue: Langue.FR,
    };

    const erreur = await valider(InscriptionDto, entreprise).catch((e) => e);
    const champs = erreur.getResponse().details.map((detail: { champ: string }) => detail.champ);
    expect(new Set(champs)).toEqual(new Set(['raisonSociale', 'secteurActivite']));

    await expect(
      valider(InscriptionDto, { ...entreprise, raisonSociale: 'Transports Express SARL', secteurActivite: 'Transport' }),
    ).resolves.toBeDefined();
  });

  it('exige la langue, mais pas le contact (l’identifiant en tient lieu)', async () => {
    const erreur = await valider(InscriptionDto, { ...conducteur, langue: undefined }).catch((e) => e);
    const champs = erreur.getResponse().details.map((detail: { champ: string }) => detail.champ);
    expect(champs).toEqual(['langue']);

    await expect(valider(InscriptionDto, { ...conducteur, contact: undefined })).resolves.toBeDefined();
  });

  it('refuse la nature ADMINISTRATEUR à l’inscription', async () => {
    await expect(
      valider(InscriptionDto, { ...conducteur, nature: NatureCompte.ADMINISTRATEUR }),
    ).rejects.toBeInstanceOf(ErreurApi);
  });

  it('lit le jeton de rafraîchissement dans le champ refreshToken', async () => {
    await expect(valider(RafraichissementDto, { refreshToken: 'abc' })).resolves.toEqual({ refreshToken: 'abc' });
    await expect(valider(RafraichissementDto, { jetonRafraichissement: 'abc' })).rejects.toBeInstanceOf(ErreurApi);
  });
});
