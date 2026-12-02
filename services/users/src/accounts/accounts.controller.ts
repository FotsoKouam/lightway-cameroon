import { Body, Controller, Get, HttpCode, HttpStatus, Patch, UseGuards } from '@nestjs/common';
import { CompteApi } from '../common/compte.formateur';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { AccountsService } from './accounts.service';
import { PasswordChangeDto } from './dto/password-change.dto';
import { ProfileUpdateDto } from './dto/profile-update.dto';

// Compte de la personne connectée, quelle que soit sa nature (tag Profil du contrat).
// Un compte EN_ATTENTE_DROITS y a accès : sa session est limitée au profil.
@Controller('accounts/me')
@UseGuards(JwtAuthGuard)
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  // GET /api/accounts/me : voir son profil (getMe)
  @Get()
  voirMonProfil(@CompteConnecte() moi: CompteAuthentifie): Promise<CompteApi> {
    return this.accounts.obtenirMonCompte(moi.id);
  }

  // PATCH /api/accounts/me : modifier son profil (updateMe)
  @Patch()
  modifierMonProfil(@CompteConnecte() moi: CompteAuthentifie, @Body() dto: ProfileUpdateDto): Promise<CompteApi> {
    return this.accounts.modifierMonProfil(moi.id, dto);
  }

  // PATCH /api/accounts/me/password : modifier son mot de passe (changePassword) ; 204
  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changerMotDePasse(@CompteConnecte() moi: CompteAuthentifie, @Body() dto: PasswordChangeDto): Promise<void> {
    return this.accounts.changerMotDePasse(moi, dto);
  }
}
