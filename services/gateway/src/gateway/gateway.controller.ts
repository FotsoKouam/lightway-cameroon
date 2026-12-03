import {
  All,
  Controller,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { JwtAuthGuard } from './jwt-auth.guard';

const USERS_SERVICE_URL = process.env.USERS_SERVICE_URL || 'http://localhost:3001';

// Routes sans jeton d'accès (security: [] dans le contrat du service utilisateurs).
// refresh et logout sont appelés justement quand le jeton d'accès a expiré.
const publicPaths = [
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/health',
];

// Routes réservées aux appels entre services : jamais exposées par la passerelle
const internalPrefix = '/api/internal';

@Controller()
export class GatewayController {

  @All('*')
  async proxy(@Req() req: Request, @Res() res: Response) {
    if (req.path === internalPrefix || req.path.startsWith(`${internalPrefix}/`)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Ressource introuvable.' });
      return;
    }

    const isPublic = publicPaths.includes(req.path);

    if (!isPublic) {
      const guard = new JwtAuthGuard();
      try {
        await guard.canActivate({ switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as any);
      } catch {
        res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Authentification requise.' });
        return;
      }
    }

    const proxy = createProxyMiddleware({
      target: USERS_SERVICE_URL,
      changeOrigin: true,
    });

    proxy(req, res, (err) => {
      if (err) {
        res.status(502).json({ code: 'INTERNAL_ERROR', message: 'Service indisponible.' });
      }
    });
  }
}
