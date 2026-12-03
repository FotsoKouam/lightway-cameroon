import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { codesDroits } from '../common/compte.formateur';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import {
  CompteAuthentifie,
  ContenuJeton,
  INCLURE_DROITS,
  STATUTS_SESSION_AUTORISES,
} from '../common/types/compte.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Appelée par Passport après vérification de la signature (nom imposé par Passport).
  // Recharge la session et le compte : une déconnexion ou un blocage s'applique immédiatement.
  async validate(contenu: ContenuJeton): Promise<CompteAuthentifie> {
    const compteId = Number(contenu.sub);
    if (!Number.isInteger(contenu.sid) || !Number.isInteger(compteId)) {
      throw this.erreurSession();
    }

    const session = await this.prisma.session.findUnique({
      where: { id: contenu.sid },
      include: { compte: { include: INCLURE_DROITS } },
    });

    if (!session || session.compteId !== compteId || session.dateRevocation || session.dateExpiration <= new Date()) {
      throw this.erreurSession();
    }

    const compte = session.compte;
    if (!STATUTS_SESSION_AUTORISES.includes(compte.statut)) {
      throw new ErreurApi(
        HttpStatus.UNAUTHORIZED,
        CodeErreur.UNAUTHENTICATED,
        "Ce compte n'est plus autorisé à se connecter.",
      );
    }

    return {
      id: compte.id,
      sessionId: session.id,
      nature: compte.nature,
      statut: compte.statut,
      langue: compte.langue,
      droits: codesDroits(compte),
    };
  }

  private erreurSession(): ErreurApi {
    return new ErreurApi(
      HttpStatus.UNAUTHORIZED,
      CodeErreur.UNAUTHENTICATED,
      'Session expirée ou fermée, veuillez vous reconnecter.',
    );
  }
}
