import type { Response } from 'express';

// Même format d'erreur que les microservices : { code, message }
export type CodeErreurPasserelle =
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'SERVICE_UNAVAILABLE'
  | 'GATEWAY_TIMEOUT'
  | 'INTERNAL_ERROR';

export function repondreErreur(res: Response, statut: number, code: CodeErreurPasserelle, message: string): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(statut).json({ code, message });
}
