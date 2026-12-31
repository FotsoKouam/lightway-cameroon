import { EvenementLightWay, TypeEvenementPublie } from './evenements.types';

// Port « publication d'événements » (M9). Utilisé par les points routiers, les zones
// dangereuses et les catégories (Dev 1) après chaque création, modification ou désactivation.
// Ne lève jamais d'erreur : une publication qui échoue est réessayée puis journalisée, sans
// faire échouer l'opération de l'administrateur (le service d'alerte se resynchronise au
// démarrage par GET /api/internal/points-routiers?depuis=).
// Renvoie l'événement publié (utile pour les logs et les tests).
export abstract class PublicateurEvenements {
  abstract publier<T>(type: TypeEvenementPublie, donnees: T): Promise<EvenementLightWay<T>>;
}
