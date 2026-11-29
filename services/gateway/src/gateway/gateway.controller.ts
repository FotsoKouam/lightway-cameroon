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

const publicPaths = [
  '/api/auth/register',
  '/api/auth/login',
  '/api/health',
];

@Controller()
export class GatewayController {

  @All('*')
  async proxy(@Req() req: Request, @Res() res: Response) {
    const isPublic = publicPaths.some(path => req.path.startsWith(path));

    if (!isPublic) {
      const guard = new JwtAuthGuard();
      try {
        await guard.canActivate({ switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) } as any);
      } catch {
        res.status(401).json({ message: 'Non autorisé' });
        return;
      }
    }

    const proxy = createProxyMiddleware({
      target: USERS_SERVICE_URL,
      changeOrigin: true,
    });

    proxy(req, res, (err) => {
      if (err) {
        res.status(502).json({ message: 'Service indisponible' });
      }
    });
  }
}
