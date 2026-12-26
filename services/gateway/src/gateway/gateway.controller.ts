import { All, Controller, Get, Req, Res } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { repondreErreur } from './erreurs';
import { ProxyService } from './proxy.service';
import { estInterne, NomService, trouverRegle } from './routes';

const ID_REQUETE_VALIDE = /^[A-Za-z0-9._-]{1,128}$/;
const DELAI_SANTE_MS = 3_000;

type EtatService = 'ok' | 'indisponible';

@Controller()
export class GatewayController {
  constructor(
    private readonly proxy: ProxyService,
    private readonly jwt: JwtService,
  ) {}

  // GET /api/health : état de la passerelle et de chaque microservice
  @Get('api/health')
  async sante(@Res() res: Response): Promise<void> {
    const services = this.proxy.services();
    const etats = await Promise.all(services.map((service) => this.sonder(service)));
    const detail = Object.fromEntries(services.map((service, i) => [service, etats[i]])) as Record<NomService, EtatService>;
    const statut = etats.every((etat) => etat === 'ok') ? 'ok' : 'degrade';
    res.status(200).json({ statut, services: detail });
  }

  @All('{*chemin}')
  async router(@Req() req: Request, @Res() res: Response): Promise<void> {
    this.attribuerIdRequete(req, res);

    if (estInterne(req.path)) {
      repondreErreur(res, 404, 'NOT_FOUND', 'Ressource introuvable.');
      return;
    }

    const regle = trouverRegle(req.path);
    if (!regle) {
      repondreErreur(res, 404, 'NOT_FOUND', 'Ressource introuvable.');
      return;
    }

    if (!regle.publique && !(await this.jetonValide(req))) {
      repondreErreur(res, 401, 'UNAUTHENTICATED', 'Session expirée ou absente, veuillez vous reconnecter.');
      return;
    }

    await this.proxy.transmettre(regle.service, req, res);
  }

  // Vérifie signature et expiration en bordure : un jeton invalide n'atteint jamais les services.
  // Chaque service revérifie le jeton et la session (révocation, blocage).
  private async jetonValide(req: Request): Promise<boolean> {
    const entete = req.headers.authorization;
    if (!entete?.startsWith('Bearer ')) {
      return false;
    }
    try {
      await this.jwt.verifyAsync(entete.slice('Bearer '.length).trim());
      return true;
    } catch {
      return false;
    }
  }

  private attribuerIdRequete(req: Request, res: Response): void {
    const recu = req.headers['x-request-id'];
    const id = typeof recu === 'string' && ID_REQUETE_VALIDE.test(recu) ? recu : randomUUID();
    req.headers['x-request-id'] = id;
    res.setHeader('X-Request-Id', id);
  }

  private async sonder(service: NomService): Promise<EtatService> {
    try {
      const reponse = await fetch(`${this.proxy.urlDe(service)}/api/health`, {
        signal: AbortSignal.timeout(DELAI_SANTE_MS),
      });
      return reponse.ok ? 'ok' : 'indisponible';
    } catch {
      return 'indisponible';
    }
  }
}
