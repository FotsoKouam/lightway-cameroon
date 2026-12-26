import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConnexionDto } from './connexion.dto';
import { InscriptionDto } from './inscription.dto';
import { normaliserTelephone } from './transformations';

const base = {
  nature: 'CONDUCTEUR',
  nom: 'Jean Mbarga',
  motDePasse: 'MotDePasse1',
  langue: 'FR',
  consentementPosition: true,
};

async function champsInvalides(corps: object): Promise<string[]> {
  const erreurs = await validate(plainToInstance(InscriptionDto, corps));
  return erreurs.map((erreur) => erreur.property);
}

describe('normaliserTelephone', () => {
  it.each([
    ['699123456', '+237699123456'],
    ['6 99 12 34 56', '+237699123456'],
    ['699-12-34-56', '+237699123456'],
    ['+237 699 12 34 56', '+237699123456'],
    ['237699123456', '+237699123456'],
    ['00237699123456', '+237699123456'],
    ['222123456', '+237222123456'],
  ])('%s devient %s', (saisie, attendu) => {
    expect(normaliserTelephone(saisie)).toBe(attendu);
  });

  it.each(['12345', '599123456', '6991234567', 'jean@exemple.cm', 'admin'])('refuse %s', (saisie) => {
    expect(normaliserTelephone(saisie)).toBeNull();
  });
});

describe('InscriptionDto', () => {
  it('accepte un téléphone saisi avec des espaces et le normalise', async () => {
    const dto = plainToInstance(InscriptionDto, { ...base, identifiant: '6 99 12 34 56' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.identifiant).toBe('+237699123456');
    expect(dto.contact).toBeUndefined();
  });

  it('accepte une adresse e-mail en minuscules', async () => {
    const dto = plainToInstance(InscriptionDto, {
      ...base,
      nature: 'ENTREPRISE',
      identifiant: ' Contact@Transco.CM ',
      raisonSociale: 'Transco SARL',
      secteurActivite: 'Transport',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.identifiant).toBe('contact@transco.cm');
  });

  it("refuse un identifiant qui n'est ni un téléphone ni un e-mail", async () => {
    expect(await champsInvalides({ ...base, identifiant: 'jean' })).toContain('identifiant');
    expect(await champsInvalides({ ...base, identifiant: '12345' })).toContain('identifiant');
  });

  it("exige les informations de l'organisation", async () => {
    const champs = await champsInvalides({ ...base, nature: 'INSTITUTION', identifiant: '699123456' });
    expect(champs).toEqual(expect.arrayContaining(['nomInstitution', 'typeInstitution']));
  });

  it('exige le consentement pour un conducteur', async () => {
    expect(
      await champsInvalides({ ...base, identifiant: '699123456', consentementPosition: false }),
    ).toContain('consentementPosition');
  });
});

describe('ConnexionDto', () => {
  it('retrouve le même identifiant quelle que soit la saisie du téléphone', () => {
    const saisies = ['699123456', '+237 6 99 12 34 56', '00237699123456'];
    const identifiants = saisies.map((identifiant) => plainToInstance(ConnexionDto, { identifiant }).identifiant);
    expect(new Set(identifiants)).toEqual(new Set(['+237699123456']));
  });

  it("garde l'identifiant administrateur en minuscules", () => {
    expect(plainToInstance(ConnexionDto, { identifiant: ' Admin ' }).identifiant).toBe('admin');
  });
});
