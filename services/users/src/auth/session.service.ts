import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { INCLURE_DROITS } from '../common/types/compte.types';
import { PrismaService } from '../prisma/prisma.service';

const DUREE_SESSION_JOURS_PAR_DEFAUT = 30;

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // Ouvre une session pour un appareil ; le jeton de rafraîchissement n'est renvoyé en clair qu'ici
  async creerSession(
    compteId: string,
    appareil?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ sessionId: string; jeton: string }> {
    const jeton = this.genererJeton();
    const session = await client.session.create({
      data: {
        compteId,
        jetonHache: this.hacherJeton(jeton),
        appareil: appareil ? appareil.slice(0, 255) : null,
        dateExpiration: this.calculerExpiration(),
      },
    });
    return { sessionId: session.id, jeton };
  }

  // Retrouve la session non révoquée et non expirée correspondant à un jeton de rafraîchissement
  async trouverSessionValide(jeton: string) {
    const session = await this.prisma.session.findUnique({
      where: { jetonHache: this.hacherJeton(jeton) },
      include: { compte: { include: INCLURE_DROITS } },
    });
    if (!session || session.dateRevocation || session.dateExpiration <= new Date()) {
      return null;
    }
    return session;
  }

  // Remplace le jeton d'une session (rotation) ; renvoie null si ce jeton a déjà été utilisé
  async renouvelerJeton(sessionId: string, ancienJeton: string): Promise<string | null> {
    const nouveauJeton = this.genererJeton();
    const resultat = await this.prisma.session.updateMany({
      where: { id: sessionId, jetonHache: this.hacherJeton(ancienJeton), dateRevocation: null },
      data: { jetonHache: this.hacherJeton(nouveauJeton), dateExpiration: this.calculerExpiration() },
    });
    return resultat.count === 1 ? nouveauJeton : null;
  }

  // Ferme une session (déconnexion d'un appareil)
  async revoquerSession(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, dateRevocation: null },
      data: { dateRevocation: new Date() },
    });
  }

  // Ferme toutes les sessions d'un compte, sauf éventuellement celle en cours
  async revoquerToutesLesSessions(
    compteId: string,
    saufSessionId?: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await client.session.updateMany({
      where: {
        compteId,
        dateRevocation: null,
        ...(saufSessionId ? { id: { not: saufSessionId } } : {}),
      },
      data: { dateRevocation: new Date() },
    });
  }

  // Génère un jeton aléatoire de 384 bits
  private genererJeton(): string {
    return randomBytes(48).toString('base64url');
  }

  // SHA-256 suffit ici : le jeton est long et aléatoire, et le hachage doit permettre la recherche
  private hacherJeton(jeton: string): string {
    return createHash('sha256').update(jeton).digest('hex');
  }

  // Date d'expiration d'une session (DUREE_SESSION_JOURS, 30 jours par défaut)
  private calculerExpiration(): Date {
    const jours = Number(this.config.get('DUREE_SESSION_JOURS'));
    const duree = Number.isFinite(jours) && jours > 0 ? jours : DUREE_SESSION_JOURS_PAR_DEFAUT;
    return new Date(Date.now() + duree * 24 * 60 * 60 * 1000);
  }
}
