import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createProxyMiddleware, type RequestHandler } from 'http-proxy-middleware';
import { repondreErreur } from './erreurs';
import { lireUrlsServices, NomService } from './routes';

const CODES_DELAI_DEPASSE = new Set(['ETIMEDOUT', 'ESOCKETTIMEDOUT', 'ECONNRESET']);

// Un proxy par microservice, créé une seule fois au démarrage
@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  private readonly urls = lireUrlsServices();
  private readonly delaiReponseMs = Number(process.env.PROXY_TIMEOUT_MS) || 15_000;
  private readonly proxies = new Map<NomService, RequestHandler>();

  constructor() {
    for (const [service, url] of Object.entries(this.urls) as [NomService, string][]) {
      this.proxies.set(service, this.creerProxy(service, url));
    }
  }

  urlDe(service: NomService): string {
    return this.urls[service];
  }

  services(): NomService[] {
    return [...this.proxies.keys()];
  }

  transmettre(service: NomService, req: Request, res: Response): Promise<void> {
    const proxy = this.proxies.get(service);
    if (!proxy) {
      repondreErreur(res, 502, 'SERVICE_UNAVAILABLE', 'Service indisponible.');
      return Promise.resolve();
    }
    return proxy(req, res);
  }

  private creerProxy(service: NomService, url: string): RequestHandler {
    return createProxyMiddleware<IncomingMessage, ServerResponse>({
      target: url,
      changeOrigin: true,
      xfwd: true,
      proxyTimeout: this.delaiReponseMs,
      timeout: this.delaiReponseMs,
      on: {
        proxyRes: (proxyRes) => {
          // La passerelle seule gère le CORS : on évite des en-têtes en double ou contradictoires
          for (const entete of Object.keys(proxyRes.headers)) {
            if (entete.startsWith('access-control-')) {
              delete proxyRes.headers[entete];
            }
          }
        },
        error: (erreur, req, res) => {
          const code = (erreur as NodeJS.ErrnoException).code ?? '';
          this.logger.warn(`${service} injoignable (${code || erreur.message}) pour ${req.method} ${req.url}`);
          if (!('status' in res)) {
            res.destroy();
            return;
          }
          if (CODES_DELAI_DEPASSE.has(code)) {
            repondreErreur(res as Response, 504, 'GATEWAY_TIMEOUT', 'Le service met trop de temps à répondre.');
          } else {
            repondreErreur(res as Response, 502, 'SERVICE_UNAVAILABLE', 'Service momentanément indisponible.');
          }
        },
      },
    });
  }
}
