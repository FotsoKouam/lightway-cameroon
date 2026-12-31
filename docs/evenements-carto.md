# Événements du service cartographie et navigation

Les services de LightWay Cameroon diffusent leurs changements par **événements Redis**
(pub/sub). Ce fichier décrit les événements que la cartographie **publie** et ceux qu'elle
**reçoit**. Comme `api-carto.md`, il fait office de contrat : un événement absent de ce
fichier n'est ni publié ni traité.

Dans le code : module M9, `services/cartographie/src/integration/evenements/`.

## Enveloppe commune

Tout événement, quel que soit le service qui le publie, a cette forme (JSON) :

```json
{
  "id": "3f1c2b9e-7a4d-4e2b-9c1a-5d6e7f8a9b0c",
  "type": "point-routier.cree",
  "source": "cartographie",
  "date": "2026-12-30T19:00:00.000Z",
  "version": 1,
  "donnees": { }
}
```

| Champ | Description |
|---|---|
| `id` | Identifiant unique (UUID). **Le destinataire ignore un `id` déjà traité** : un événement reçu deux fois ne produit qu'un effet (idempotence). |
| `type` | Nom de l'événement, `objet.action` (voir les tableaux ci-dessous). |
| `source` | Service émetteur : `cartographie`, `communautaire`, `prevention`, `alerte`, `utilisateurs`. |
| `date` | Date de l'événement, ISO 8601 UTC. |
| `version` | Version du format (`1`). Augmentée seulement en cas de changement incompatible. |
| `donnees` | Contenu propre à chaque type. |

## Événements publiés par la cartographie

| Type | Canal Redis | `donnees` | Publié quand |
|---|---|---|---|
| `point-routier.cree` | `cartographie.points` | Point alertable | Un administrateur crée un point (CU12) |
| `point-routier.modifie` | `cartographie.points` | Point alertable | Un point est modifié |
| `point-routier.desactive` | `cartographie.points` | Point alertable (`statut` inactif) | Un point est désactivé |
| `zone-dangereuse.validee` | `cartographie.zones` | Zone dangereuse | Une zone est créée par l'admin ou une zone proposée est validée (CU14) |
| `zone-dangereuse.desactivee` | `cartographie.zones` | `{ "id": "12" }` | Une zone est désactivée |
| `categorie.creee` | `cartographie.categories` | Catégorie complète | Une catégorie est créée (CU13) |
| `categorie.modifiee` | `cartographie.categories` | Catégorie complète | Une catégorie est modifiée |

### Point alertable

Format commun des **points permanents** (cartographie) et des **événements
communautaires** : le service d'alerte fusionne les deux flux dans un seul index.

```json
{
  "id": "42",
  "position": { "lat": 3.8245, "lng": 11.5213 },
  "cap": 270,
  "sens": "DEUX_SENS",
  "codeCategorie": "PEAGE",
  "niveauDanger": "ELEVE",
  "source": "ADMINISTRATEUR",
  "statut": "ACTIF"
}
```

- `cap` : direction concernée (0 à 359°, 0 = nord), `null` si le point vaut dans les deux sens.
- Les valeurs de `sens`, `niveauDanger`, `source` et `statut` sont celles des points routiers,
  définies par le Dev 1 (section Points routiers de `api-carto.md`). Celles de l'exemple sont
  indicatives.
- Un point s'applique au véhicule s'il vaut dans les deux sens, ou si l'écart entre le cap du
  véhicule et celui du point est inférieur à 90°.

### Zone dangereuse et catégorie

Leur contenu reprend la réponse des endpoints du Dev 1 (`GET /api/carto/zones`,
`GET /api/carto/categories`), géométrie en GeoJSON. À détailler avec ces endpoints.

## Événements reçus par la cartographie

| Type | Source | Canal Redis | Effet dans la cartographie | Phase |
|---|---|---|---|---|
| `evenement.danger-durable` | communautaire | `communautaire.evenements` | Un danger validé par la communauté (ex. nid-de-poule, CU21) devient un point permanent de source `COMMUNAUTE` | 1 |
| `point-routier.confirme` | communautaire | `communautaire.evenements` | Mise à jour du nombre de confirmations du point | 2 |
| `zone.proposee` | prevention | `prevention.zones` | Zone accidentogène proposée par l'IA, mise en attente de validation par l'administrateur | 3 |

- **Canaux** : proposés par la cartographie, **à confirmer** avec les services communautaire
  et prévention. Chaque service émetteur publie sur un canal à son nom.
- **Contenu (`donnees`)** : à fixer avec les services émetteurs. En attendant, la cartographie
  reçoit et vérifie ces événements, puis les écrit dans ses logs
  (« Événements reçus (provisoire) ») sans autre effet.
- **Message refusé** (journalisé, sans effet) : JSON illisible, champ de l'enveloppe absent ou
  mal formé, type non traité, type publié sur un autre canal que le sien, `source` différente
  de celle du tableau, `version` autre que `1`, `donnees` qui n'est pas un objet.
- **Doublons** : l'`id` d'un événement traité est retenu 7 jours dans Redis
  (`SET NX`). Un événement reçu de nouveau pendant ce délai est ignoré. Si son traitement
  échoue, l'`id` est libéré : l'émetteur peut le republier.

## Fiabilité

- **Publication** : 3 essais (pauses de 100 puis 500 ms), puis l'échec est journalisé. Elle
  ne fait jamais échouer l'opération de l'administrateur.
- **Messages perdus** : Redis pub/sub ne conserve pas un message publié quand aucun abonné
  n'écoute. Au démarrage, puis après chaque coupure de Redis, le service d'alerte se
  resynchronise par `GET /api/internal/points-routiers?depuis=` (routes internes,
  `api-carto.md`). Pour la même raison, un événement publié pendant que la cartographie est
  arrêtée est perdu pour elle : l'émetteur doit pouvoir le republier.
- **Redis absent** : la cartographie démarre et répond quand même. L'abonnement se fait dès
  que Redis répond, et reprend seul après une coupure.
- **Tests** : aucune connexion Redis. Les événements publiés sont écrits dans les logs
  (« Événements (sans Redis) ») et la réception est inactive.
