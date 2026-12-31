import { EvenementRecu } from './lire-evenement';

// Port « traitement des événements reçus » (M9). Le récepteur Redis vérifie l'enveloppe et
// écarte les doublons, puis appelle la méthode du type reçu.
// Les effets concernent les points routiers et les zones dangereuses : la vraie
// implémentation revient au Dev 1 (points, zones), une fois le contenu de `donnees` fixé avec
// les services émetteurs (docs/evenements-carto.md). Une méthode qui lève une erreur rend
// l'événement de nouveau acceptable, pour le cas où l'émetteur le republierait.
export abstract class GestionnaireEvenementsRecus {
  // communautaire, phase 1 : un danger validé par la communauté devient un point permanent
  // de source COMMUNAUTE (CU21)
  abstract dangerDurable(evenement: EvenementRecu): Promise<void>;
  // communautaire, phase 2 : mise à jour du nombre de confirmations d'un point
  abstract pointConfirme(evenement: EvenementRecu): Promise<void>;
  // prévention, phase 3 : zone accidentogène proposée par l'IA, en attente de validation
  abstract zoneProposee(evenement: EvenementRecu): Promise<void>;
}
