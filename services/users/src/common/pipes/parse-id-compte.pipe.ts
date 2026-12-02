import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { CodeErreur, ErreurApi } from '../erreurs';

// Plus grand identifiant stockable (colonne INTEGER de PostgreSQL)
const ID_MAXIMUM = 2_147_483_647;

// Convertit le paramètre de chemin {idCompte} en entier ≥ 1 (schéma IdCompte du contrat)
@Injectable()
export class ParseIdComptePipe implements PipeTransform<string, number> {
  // Nom imposé par l'interface PipeTransform de NestJS
  transform(valeur: string): number {
    if (!/^[1-9]\d*$/.test(valeur)) {
      throw new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
        details: [{ champ: 'idCompte', message: "L'identifiant du compte doit être un entier supérieur ou égal à 1" }],
      });
    }
    const id = Number(valeur);
    // Un identifiant hors de la plage de la base ne peut correspondre à aucun compte
    if (id > ID_MAXIMUM) {
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Ressource introuvable.');
    }
    return id;
  }
}
