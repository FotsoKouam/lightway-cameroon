// Erreurs levées par les adaptateurs de M9. Ce ne sont pas des erreurs HTTP : le service
// métier qui les reçoit décide de la réponse (en général 503 ou 404, voir le contrat).

// Le service extérieur ne répond pas, répond trop tard ou renvoie une erreur
export class ServiceExterieurIndisponible extends Error {
  constructor(
    readonly service: 'osrm' | 'nominatim' | 'utilisateurs' | 'communautaire' | 'prevention' | 'redis',
    // Erreur d'origine (délai dépassé, refus de connexion…), gardée pour les logs
    readonly origine?: unknown,
  ) {
    super(`Service extérieur indisponible : ${service}`);
    this.name = 'ServiceExterieurIndisponible';
  }
}

// Le moteur d'itinéraire répond, mais aucun chemin n'existe entre les deux positions.
// cause : « depart » ou « arrivee » si cette position est trop loin de toute route connue,
// « chemin » si les deux sont sur des routes que rien ne relie.
export class ItineraireIntrouvable extends Error {
  constructor(readonly cause: 'depart' | 'arrivee' | 'chemin' = 'chemin') {
    super('Aucun itinéraire possible entre ces deux positions');
    this.name = 'ItineraireIntrouvable';
  }
}
