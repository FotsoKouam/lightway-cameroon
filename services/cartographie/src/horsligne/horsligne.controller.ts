import { Controller, Get, HttpStatus, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { IdParamDto } from '../common/dto/id-param.dto';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { LimiteDebit, LimiteDebitGuard } from '../common/guards/limite-debit.guard';
import { PaquetQueryDto } from './dto/paquet-query.dto';
import { ZoneHorsLigneReponse } from './horsligne.types';
import { HorsligneService } from './horsligne.service';
import { lirePlage } from './plage-octets';

// L'en-tête If-None-Match ou If-Range désigne-t-il ce fichier ? (liste, « * », ETag faible)
export function designeEmpreinte(entete: string | undefined, etag: string): boolean {
  if (!entete) return false;
  return entete.split(',').some((valeur) => {
    const nettoyee = valeur.trim().replace(/^W\//, '');
    return nettoyee === '*' || nettoyee === etag;
  });
}

// Hors connexion (CU09) : voir docs/api-carto.md, section « Hors connexion »
@Controller('zones-horsligne')
@UseGuards(JwtAuthGuard, LimiteDebitGuard)
export class HorsligneController {
  constructor(private readonly service: HorsligneService) {}

  @Get()
  async lister(): Promise<{ zones: ZoneHorsLigneReponse[] }> {
    return { zones: await this.service.lister() };
  }

  // Fichier gzip, servi avec ETag (304 si le mobile l'a déjà) et Range (reprise d'un
  // téléchargement interrompu : 206, ou 416 si la plage dépasse le fichier)
  @Get(':id/paquet')
  @LimiteDebit('paquet-horsligne')
  async paquet(
    @Param() { id }: IdParamDto,
    @Query() { version }: PaquetQueryDto,
    @Req() requete: Request,
    @Res() reponse: Response,
  ): Promise<void> {
    const fichier = await this.service.fichier(id, version);
    const etag = `"${fichier.empreinte}"`;
    const taille = fichier.octets.length;

    // If-Range : on ne reprend que si le fichier n'a pas changé depuis le début du téléchargement
    const entetePlage =
      requete.headers['if-range'] === undefined || designeEmpreinte(requete.header('if-range'), etag)
        ? requete.header('range')
        : undefined;
    const plage = lirePlage(entetePlage, taille);
    if (plage === 'impossible') {
      reponse.setHeader('Content-Range', `bytes */${taille}`);
      throw new ErreurApi(
        HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
        CodeErreur.VALIDATION_ERROR,
        `La plage demandée dépasse le fichier (${taille} octets)`,
      );
    }

    reponse.set({
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${fichier.nomFichier}"`,
      ETag: etag,
      'Accept-Ranges': 'bytes',
      // Le mobile revalide toujours (ETag) : une nouvelle version est vue tout de suite
      'Cache-Control': 'private, no-cache',
      'X-Paquet-Type': fichier.type,
      'X-Paquet-Version': String(fichier.version),
    });

    if (!plage && designeEmpreinte(requete.header('if-none-match'), etag)) {
      reponse.status(HttpStatus.NOT_MODIFIED).end();
      return;
    }
    if (!plage) {
      reponse.status(HttpStatus.OK).setHeader('Content-Length', taille).end(fichier.octets);
      return;
    }
    reponse
      .status(HttpStatus.PARTIAL_CONTENT)
      .setHeader('Content-Range', `bytes ${plage.debut}-${plage.fin}/${taille}`)
      .setHeader('Content-Length', plage.fin - plage.debut + 1)
      .end(fichier.octets.subarray(plage.debut, plage.fin + 1));
  }
}
