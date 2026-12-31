// Objets de consentement du service users (enum ObjetConsentement)
export type ObjetConsentement = 'COLLECTE_POSITION' | 'DONNEES_CONDUITE' | 'PARTAGE_SCORE';

// Actions journalisables par la cartographie (sous-ensemble de l'enum TypeAction du service users)
export type ActionJournal = 'CREATION' | 'MODIFICATION' | 'DESACTIVATION' | 'VALIDATION' | 'REJET';

// Une opération sensible à inscrire au journal du service users (table JournalOperation).
// Le service source (« cartographie ») est ajouté par l'adaptateur.
export interface EntreeJournal {
  // Compte qui a fait l'action ; null pour une action du système (ex. import OSM planifié)
  auteurId: number | null;
  typeAction: ActionJournal;
  // Type d'objet concerné (ex. « PointRoutier », « Categorie », « ZoneDangereuse »)
  typeCible: string;
  idCible: string | number | null;
  detail?: string;
}

// Port « service users » (M9).
// - consentementAccorde : simple appel au service users. Erreur possible :
//   ServiceExterieurIndisponible. Les modules passent par VerificateurConsentement, qui
//   ajoute le secours de 5 minutes en cache.
// - journaliser : utilisé par les opérations d'administration (Dev 1). Ne lève jamais d'erreur :
//   un journal indisponible ne doit pas faire échouer l'opération de l'administrateur.
export abstract class ClientUtilisateurs {
  abstract consentementAccorde(compteId: number, objet: ObjetConsentement): Promise<boolean>;
  abstract journaliser(entree: EntreeJournal): Promise<void>;
}
