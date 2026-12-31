import { Controller, Get, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { analyserBbox } from '../../common/bbox';
import { IdParamDto } from '../../common/dto/id-param.dto';
import { CodeErreur, ErreurApi } from '../../common/erreurs';
import { InternalKeyGuard } from '../../common/guards/internal-key.guard';
import { Bbox } from '../../common/types/geo.types';
import { PointAlertable } from '../evenements/evenements.types';
import { DonneesInternes, TronconInterne, ZoneDangereuseInterne } from './donnees-internes';
import { PointsRoutiersInternesDto, ZonesDangereusesInternesDto } from './dto/requetes-internes.dto';

// Chemin des routes internes, hors du préfixe /api/carto (voir app.setup.ts) : la passerelle
// refuse tout chemin /api/internal/*, ces routes ne sont donc jamais exposées au public.
export const CHEMIN_ROUTES_INTERNES = 'api/internal';

// Routes internes (M9), appelées par les autres services avec l'en-tête X-Service-Key.
// Contrat : docs/api-carto.md, section « Routes internes ».
@Controller(CHEMIN_ROUTES_INTERNES)
@UseGuards(InternalKeyGuard)
export class RoutesInternesController {
  constructor(private readonly donnees: DonneesInternes) {}

  // Synchronisation du service d'alerte. `date` (heure du service, prise avant la lecture)
  // sert de `depuis` à l'appel suivant : aucun changement n'est manqué entre deux appels.
  @Get('points-routiers')
  async pointsRoutiers(@Query() requete: PointsRoutiersInternesDto): Promise<{ points: PointAlertable[]; date: string }> {
    const date = new Date();
    const points = await this.donnees.pointsAlertables({
      bbox: requete.bbox === undefined ? undefined : (analyserBbox(requete.bbox) as Bbox),
      depuis: requete.depuis === undefined ? undefined : new Date(requete.depuis),
    });
    return { points, date: date.toISOString() };
  }

  @Get('troncons/:id')
  async troncon(@Param() { id }: IdParamDto): Promise<TronconInterne> {
    const troncon = await this.donnees.troncon(id);
    if (!troncon) throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Tronçon introuvable.');
    return troncon;
  }

  @Get('zones-dangereuses')
  async zonesDangereuses(@Query() requete: ZonesDangereusesInternesDto): Promise<{ zones: ZoneDangereuseInterne[] }> {
    return { zones: await this.donnees.zonesDangereuses(analyserBbox(requete.bbox) as Bbox) };
  }
}
