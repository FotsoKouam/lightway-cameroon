import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

// Même règle que la passerelle (services/gateway) : un identifiant reçu n'est repris que s'il
// est court et sans caractère spécial, sinon on en crée un.
export const ID_REQUETE_VALIDE = /^[A-Za-z0-9._-]{1,128}$/;
export const ENTETE_ID_REQUETE = 'x-request-id';

const contexte = new AsyncLocalStorage<string>();

// Identifiant de la requête en cours, à citer dans les logs ; undefined hors requête HTTP
// (purge, événements reçus).
export function idRequeteCourante(): string | undefined {
  return contexte.getStore();
}

// Middleware Express, avant tout le reste : la passerelle transmet son X-Request-Id, que l'on
// reprend pour suivre une requête d'un service à l'autre. Il est renvoyé dans la réponse, y
// compris pour une erreur (401, 429…), et reste lisible pendant toute la requête.
export function attribuerIdRequete(req: Request, res: Response, suite: NextFunction): void {
  const recu = req.headers[ENTETE_ID_REQUETE];
  const id = typeof recu === 'string' && ID_REQUETE_VALIDE.test(recu) ? recu : randomUUID();
  req.headers[ENTETE_ID_REQUETE] = id;
  res.setHeader('X-Request-Id', id);
  contexte.run(id, suite);
}
