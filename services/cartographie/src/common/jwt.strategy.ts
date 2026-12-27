import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CodeErreur, ErreurApi } from './erreurs';
import { CompteAuthentifie, ContenuJeton } from './types/compte.types';

// Vérifie la signature et l'expiration du jeton émis par users (même JWT_SECRET).
// Contrairement à users, la session n'est pas relue en base : une déconnexion ou un blocage
// prend effet à l'expiration du jeton d'accès (15 min).
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Appelée par Passport après vérification de la signature (nom imposé par Passport)
  validate(contenu: ContenuJeton): CompteAuthentifie {
    const id = Number(contenu.sub);
    if (!Number.isInteger(id) || !contenu.nature) {
      throw new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.UNAUTHENTICATED, 'Jeton invalide.');
    }
    return {
      id,
      sessionId: contenu.sid,
      nature: contenu.nature,
      droits: Array.isArray(contenu.droits) ? contenu.droits : [],
      langue: contenu.langue,
    };
  }
}
