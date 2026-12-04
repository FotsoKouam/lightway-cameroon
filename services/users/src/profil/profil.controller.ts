import { Body, Controller, Get, HttpCode, HttpStatus, Patch, UseGuards } from '@nestjs/common';
import { CompteApi } from '../common/compte.formateur';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { ChangerMotDePasseDto } from './dto/changer-mot-de-passe.dto';
import { ModifierProfilDto } from './dto/modifier-profil.dto';
import { ProfilService } from './profil.service';

@Controller('profil')
@UseGuards(JwtAuthGuard)
export class ProfilController {
  constructor(private readonly profil: ProfilService) {}

  // GET /api/profil : renvoie le profil du compte authentifié
  @Get()
  lireMonProfil(@CompteConnecte() compte: CompteAuthentifie): Promise<CompteApi> {
    return this.profil.lireMonProfil(compte.id);
  }

  // PATCH /api/profil : met à jour nom, contact et langue
  @Patch()
  modifierMonProfil(
    @CompteConnecte() compte: CompteAuthentifie,
    @Body() dto: ModifierProfilDto,
  ): Promise<CompteApi> {
    return this.profil.modifierMonProfil(compte.id, dto);
  }

  // PATCH /api/profil/mot-de-passe : change le mot de passe du compte authentifié
  @Patch('mot-de-passe')
  @HttpCode(HttpStatus.NO_CONTENT)
  changerMotDePasse(
    @CompteConnecte() compte: CompteAuthentifie,
    @Body() dto: ChangerMotDePasseDto,
  ): Promise<void> {
    return this.profil.changerMotDePasse(compte.id, dto);
  }
}
