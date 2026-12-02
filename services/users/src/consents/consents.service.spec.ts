import { ObjetConsentement, Prisma, StatutCompte, StatutConsentement } from '@prisma/client';
import { creerPrismaFactice, erreurDe } from '../testing/fabriques-spec';
import { ConsentsService } from './consents.service';

const OCTROI = new Date('2026-12-01T10:00:00.000Z');
const RETRAIT = new Date('2026-12-02T08:00:00.000Z');

// Ligne de la table Consentement
function ligne(surcharge: Record<string, unknown> = {}) {
  return {
    id: 1,
    compteId: 5,
    objet: ObjetConsentement.COLLECTE_POSITION,
    statut: StatutConsentement.ACCORDE,
    dateOctroi: OCTROI,
    dateRetrait: null,
    entrepriseBeneficiaireId: null,
    ...surcharge,
  };
}

describe('ConsentsService', () => {
  let service: ConsentsService;
  let prisma: any;

  beforeEach(() => {
    prisma = creerPrismaFactice();
    service = new ConsentsService(prisma);
  });

  describe('lister', () => {
    it('renvoie une entrée par objet, « RETIRE » avec des dates nulles pour un objet jamais accordé', async () => {
      prisma.consentement.findMany.mockResolvedValue([ligne()]);

      const { items } = await service.lister(5);

      expect(items).toEqual([
        { objet: 'COLLECTE_POSITION', statut: 'ACCORDE', dateOctroi: OCTROI.toISOString(), dateRetrait: null, entrepriseId: null },
        { objet: 'DONNEES_CONDUITE', statut: 'RETIRE', dateOctroi: null, dateRetrait: null, entrepriseId: null },
        { objet: 'PARTAGE_SCORE', statut: 'RETIRE', dateOctroi: null, dateRetrait: null, entrepriseId: null },
      ]);
    });

    it('présente l’octroi en cours plutôt qu’un ancien retrait, et le dernier retrait sinon', async () => {
      prisma.consentement.findMany.mockResolvedValue([
        ligne({ id: 3, objet: 'DONNEES_CONDUITE', dateOctroi: new Date('2026-12-03T00:00:00Z') }),
        ligne({ id: 2, objet: 'DONNEES_CONDUITE', statut: 'RETIRE', dateRetrait: RETRAIT }),
        ligne({ id: 4, objet: 'PARTAGE_SCORE', statut: 'RETIRE', dateRetrait: RETRAIT, entrepriseBeneficiaireId: 9 }),
        ligne({ id: 1, objet: 'PARTAGE_SCORE', statut: 'RETIRE', dateOctroi: new Date('2026-11-01T00:00:00Z'), dateRetrait: new Date('2026-11-02T00:00:00Z') }),
      ]);

      const { items } = await service.lister(5);

      expect(items[1]).toMatchObject({ objet: 'DONNEES_CONDUITE', statut: 'ACCORDE', dateRetrait: null });
      expect(items[2]).toMatchObject({ objet: 'PARTAGE_SCORE', statut: 'RETIRE', dateRetrait: RETRAIT.toISOString(), entrepriseId: 9 });
    });
  });

  describe('definir : accorder', () => {
    it('crée un octroi quand rien n’est accordé', async () => {
      prisma.consentement.findMany
        .mockResolvedValueOnce([]) // dans la transaction : octrois en cours
        .mockResolvedValueOnce([ligne({ id: 8 })]); // relecture de l'état

      const consentement = await service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.ACCORDE });

      expect(prisma.consentement.create).toHaveBeenCalledWith({
        data: { compteId: 5, objet: 'COLLECTE_POSITION', entrepriseBeneficiaireId: null },
      });
      expect(consentement).toMatchObject({ objet: 'COLLECTE_POSITION', statut: 'ACCORDE' });
    });

    it('est idempotent : un octroi déjà en cours n’est pas dupliqué', async () => {
      prisma.consentement.findMany.mockResolvedValueOnce([ligne()]).mockResolvedValueOnce([ligne()]);

      await service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.ACCORDE });

      expect(prisma.consentement.create).not.toHaveBeenCalled();
      expect(prisma.consentement.updateMany).not.toHaveBeenCalled();
    });

    it('PARTAGE_SCORE sans entrepriseId : 400 VALIDATION_ERROR', async () => {
      const erreur = await erreurDe(service.definir(5, ObjetConsentement.PARTAGE_SCORE, { statut: StatutConsentement.ACCORDE }));

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'entrepriseId' }] });
      expect(prisma.consentement.create).not.toHaveBeenCalled();
    });

    it('PARTAGE_SCORE avec un compte qui n’est pas une entreprise : 400', async () => {
      prisma.entreprise.findUnique.mockResolvedValue(null);

      const erreur = await erreurDe(
        service.definir(5, ObjetConsentement.PARTAGE_SCORE, { statut: StatutConsentement.ACCORDE, entrepriseId: 77 }),
      );

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ details: [{ champ: 'entrepriseId' }] });
    });

    it('PARTAGE_SCORE avec une entreprise supprimée : 400', async () => {
      prisma.entreprise.findUnique.mockResolvedValue({ compte: { statut: StatutCompte.SUPPRIME } });
      const erreur = await erreurDe(
        service.definir(5, ObjetConsentement.PARTAGE_SCORE, { statut: StatutConsentement.ACCORDE, entrepriseId: 77 }),
      );
      expect(erreur.getStatus()).toBe(400);
    });

    it('PARTAGE_SCORE accordé à une entreprise : enregistre le bénéficiaire', async () => {
      prisma.entreprise.findUnique.mockResolvedValue({ compte: { statut: StatutCompte.ACTIF } });
      prisma.consentement.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([ligne({ objet: 'PARTAGE_SCORE', entrepriseBeneficiaireId: 77 })]);

      const consentement = await service.definir(5, ObjetConsentement.PARTAGE_SCORE, {
        statut: StatutConsentement.ACCORDE,
        entrepriseId: 77,
      });

      expect(prisma.consentement.create).toHaveBeenCalledWith({
        data: { compteId: 5, objet: 'PARTAGE_SCORE', entrepriseBeneficiaireId: 77 },
      });
      expect(consentement.entrepriseId).toBe(77);
    });

    it('PARTAGE_SCORE accordé à une autre entreprise : clôt l’octroi précédent puis en crée un nouveau', async () => {
      prisma.entreprise.findUnique.mockResolvedValue({ compte: { statut: StatutCompte.ACTIF } });
      prisma.consentement.findMany
        .mockResolvedValueOnce([ligne({ id: 4, objet: 'PARTAGE_SCORE', entrepriseBeneficiaireId: 77 })])
        .mockResolvedValueOnce([ligne({ id: 5, objet: 'PARTAGE_SCORE', entrepriseBeneficiaireId: 88 })]);

      await service.definir(5, ObjetConsentement.PARTAGE_SCORE, { statut: StatutConsentement.ACCORDE, entrepriseId: 88 });

      expect(prisma.consentement.updateMany).toHaveBeenCalledWith({
        where: { id: { in: [4] } },
        data: { statut: 'RETIRE', dateRetrait: expect.any(Date) },
      });
      expect(prisma.consentement.create).toHaveBeenCalledWith({
        data: { compteId: 5, objet: 'PARTAGE_SCORE', entrepriseBeneficiaireId: 88 },
      });
    });

    it('refuse entrepriseId pour un objet autre que PARTAGE_SCORE', async () => {
      const erreur = await erreurDe(
        service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.ACCORDE, entrepriseId: 1 }),
      );
      expect(erreur.getStatus()).toBe(400);
    });

    it('relit l’état quand le trigger de la base signale un doublon (deux requêtes simultanées)', async () => {
      prisma.consentement.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([ligne()]);
      prisma.consentement.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('doublon', { code: 'P2002', clientVersion: '5' }),
      );

      const consentement = await service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.ACCORDE });

      expect(consentement.statut).toBe('ACCORDE');
    });

    it('relance une erreur de base inattendue', async () => {
      prisma.consentement.findMany.mockResolvedValueOnce([]);
      prisma.consentement.create.mockRejectedValue(new Error('base indisponible'));
      await expect(
        service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.ACCORDE }),
      ).rejects.toThrow('base indisponible');
    });
  });

  describe('definir : retirer', () => {
    it('clôt les octrois en cours en gardant la date d’octroi', async () => {
      prisma.consentement.findMany.mockResolvedValue([ligne({ statut: 'RETIRE', dateRetrait: RETRAIT })]);

      const consentement = await service.definir(5, ObjetConsentement.COLLECTE_POSITION, { statut: StatutConsentement.RETIRE });

      expect(prisma.consentement.updateMany).toHaveBeenCalledWith({
        where: { compteId: 5, objet: 'COLLECTE_POSITION', statut: 'ACCORDE' },
        data: { statut: 'RETIRE', dateRetrait: expect.any(Date) },
      });
      expect(consentement).toEqual({
        objet: 'COLLECTE_POSITION',
        statut: 'RETIRE',
        dateOctroi: OCTROI.toISOString(),
        dateRetrait: RETRAIT.toISOString(),
        entrepriseId: null,
      });
    });

    it('retirer un consentement jamais accordé renvoie « RETIRE » avec des dates nulles (200)', async () => {
      prisma.consentement.findMany.mockResolvedValue([]);
      const consentement = await service.definir(5, ObjetConsentement.DONNEES_CONDUITE, { statut: StatutConsentement.RETIRE });
      expect(consentement).toEqual({ objet: 'DONNEES_CONDUITE', statut: 'RETIRE', dateOctroi: null, dateRetrait: null, entrepriseId: null });
    });
  });
});
