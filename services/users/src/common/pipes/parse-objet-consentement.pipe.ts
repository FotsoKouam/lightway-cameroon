import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { ObjetConsentement } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../erreurs';

// Convertit le paramètre de chemin {objet} en valeur de l'énumération ObjetConsentement
@Injectable()
export class ParseObjetConsentementPipe implements PipeTransform<string, ObjetConsentement> {
  // Nom imposé par l'interface PipeTransform de NestJS
  transform(valeur: string): ObjetConsentement {
    const objets: string[] = Object.values(ObjetConsentement);
    if (!objets.includes(valeur)) {
      throw new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
        details: [{ champ: 'objet', message: `L'objet doit être l'une des valeurs : ${objets.join(', ')}` }],
      });
    }
    return valeur as ObjetConsentement;
  }
}
