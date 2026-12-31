// Port « cache » (M9). Le cache n'est jamais indispensable : une panne de Redis
// se traduit par un « absent » à la lecture et une écriture ignorée, jamais par une erreur.
export abstract class Cache {
  // Valeur stockée sous cette clé, ou null si absente, expirée ou si le cache est en panne
  abstract lire<T>(cle: string): Promise<T | null>;
  // Stocke la valeur (sérialisée en JSON) pendant ttlSecondes
  abstract ecrire<T>(cle: string, valeur: T, ttlSecondes: number): Promise<void>;
  // Stocke la valeur seulement si la clé est absente (SET NX) : true si elle vient d'être
  // posée, false si elle existait déjà. Sert à l'idempotence des événements reçus.
  // Cache en panne : true (mieux vaut traiter un événement deux fois que le perdre).
  abstract ajouterSiAbsente<T>(cle: string, valeur: T, ttlSecondes: number): Promise<boolean>;
  // Compteur sur une fenêtre fixe : ajoute 1 à la clé, créée à 0 pour ttlSecondes si absente.
  // Renvoie la nouvelle valeur et les secondes restantes avant remise à zéro, ou null si le
  // cache est en panne (la limitation du débit laisse alors passer la requête).
  abstract incrementer(cle: string, ttlSecondes: number): Promise<{ valeur: number; ttlRestant: number } | null>;
  // Sonde de disponibilité (GET /health/ready) : ne lève jamais d'erreur
  abstract estDisponible(): Promise<boolean>;
  // Retire la clé (sans effet si elle est absente ou si le cache est en panne)
  abstract supprimer(cle: string): Promise<void>;
}
