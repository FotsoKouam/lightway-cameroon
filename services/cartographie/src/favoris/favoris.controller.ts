import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { CompteCourant } from '../common/decorators/compte-courant.decorator';
import { IdParamDto } from '../common/dto/id-param.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { CreerFavoriDto } from './dto/creer-favori.dto';
import { FavorisService } from './favoris.service';
import { FavoriReponse } from './favoris.types';

// /api/carto/favoris : voir docs/api-carto.md
@Controller('favoris')
@UseGuards(JwtAuthGuard)
export class FavorisController {
  constructor(private readonly service: FavorisService) {}

  @Get()
  async lister(@CompteCourant() compte: CompteAuthentifie): Promise<{ favoris: FavoriReponse[] }> {
    return { favoris: await this.service.lister(compte.id) };
  }

  @Post()
  creer(@CompteCourant() compte: CompteAuthentifie, @Body() demande: CreerFavoriDto): Promise<FavoriReponse> {
    return this.service.creer(compte.id, demande);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimer(@CompteCourant() compte: CompteAuthentifie, @Param() { id }: IdParamDto): Promise<void> {
    return this.service.supprimer(compte.id, id);
  }
}
