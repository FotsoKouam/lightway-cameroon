# Passerelle API — LightWay Cameroon

Point d'entrée unique des clients web et mobile. Elle ne contient aucune logique métier :
elle choisit le microservice qui sert chaque requête et la lui transmet.

```
Client ──► Passerelle :3000 ──► users :3001        (/api/auth, /api/profil, /api/admin)
                          └───► <futur service>    (nouveau préfixe)
```

## Ce que fait la passerelle

| Étape | Comportement |
|---|---|
| Identifiant de requête | Réutilise `X-Request-Id` s'il est valide, sinon en crée un ; renvoyé au client et transmis au service |
| Routes internes | `/api/internal/*` répond toujours 404 : ces routes ne servent qu'entre services |
| Routage | Le préfixe le plus long de la table [src/gateway/routes.ts](src/gateway/routes.ts) désigne le service ; aucun préfixe connu → 404 |
| Authentification | Route non publique : le JWT est vérifié (signature, expiration) avant transmission ; sinon 401 |
| Transmission | Un proxy par service, créé au démarrage ; `X-Forwarded-*` ajoutés ; délai max `PROXY_TIMEOUT_MS` |
| Erreurs amont | Service injoignable → 502 `SERVICE_UNAVAILABLE` ; délai dépassé → 504 `GATEWAY_TIMEOUT` |
| CORS | Géré par la passerelle seule ; les en-têtes CORS des services sont retirés |
| Santé | `GET /api/health` → `{ statut: "ok" \| "degrade", services: { users: "ok" \| "indisponible" } }` |

Chaque service revérifie le jeton et la session (déconnexion, blocage) : la passerelle filtre, elle ne remplace pas ce contrôle.

## Ajouter un microservice

1. Ajouter son nom à `NomService` et son URL dans `lireUrlsServices` ([src/gateway/routes.ts](src/gateway/routes.ts)).
2. Déclarer ses préfixes dans `REGLES_ROUTAGE`, en indiquant s'ils sont publics.
3. Ajouter la variable `<SERVICE>_SERVICE_URL` dans `.env` et `.env.example`.

## Lancer

```bash
cp .env.example .env   # JWT_SECRET identique à celui du service users
npm install
npm run start:dev
```

## Tests

```bash
npm test          # table de routage
npm run test:e2e  # passerelle complète contre un faux service users
```
