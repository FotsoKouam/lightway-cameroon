import { Logger } from '@nestjs/common';
import { EvenementRecu } from '../evenements/lire-evenement';
import { DonneesInternesProvisoires } from './donnees-internes.provisoire';
import { GestionnaireEvenementsRecusProvisoire } from './gestionnaire-evenements-recus.provisoire';

// Versions provisoires en attendant les tables du Dev 1 et le contenu des événements
describe('Versions provisoires (M9)', () => {
  it('les routes internes répondent sans données', async () => {
    const donnees = new DonneesInternesProvisoires();

    await expect(donnees.pointsAlertables()).resolves.toEqual([]);
    await expect(donnees.troncon()).resolves.toBeNull();
    await expect(donnees.zonesDangereuses()).resolves.toEqual([]);
  });

  it('les événements reçus sont seulement journalisés', async () => {
    const journal = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const gestionnaire = new GestionnaireEvenementsRecusProvisoire();
    const evenement = { id: 'e1', type: 'zone.proposee', source: 'prevention' } as EvenementRecu;

    await gestionnaire.dangerDurable(evenement);
    await gestionnaire.pointConfirme(evenement);
    await gestionnaire.zoneProposee(evenement);

    expect(journal).toHaveBeenCalledTimes(3);
    expect(journal.mock.calls[0][0]).toContain('e1');
    journal.mockRestore();
  });
});
