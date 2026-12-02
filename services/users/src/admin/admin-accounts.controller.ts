import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { NatureCompte } from '@prisma/client';
import { ProfileUpdateDto } from '../accounts/dto/profile-update.dto';
import { CompteApi } from '../common/compte.formateur';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { Natures } from '../common/decorators/natures.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { NatureGuard } from '../common/guards/nature.guard';
import { ParseIdComptePipe } from '../common/pipes/parse-id-compte.pipe';
import { CompteAuthentifie } from '../common/types/compte.types';
import { AdminAccountsService, ComptePageApi } from './admin-accounts.service';
import { AdminAccountCreateDto } from './dto/admin-account-create.dto';
import { AdminPasswordResetDto } from './dto/admin-password-reset.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';

// Gestion des comptes, réservée à l'administrateur (x-roles: [ADMINISTRATEUR] du contrat).
// Le blocage, le déblocage et les droits (/admin/accounts/{id}/block, /unblock, /rights) vivent dans d'autres contrôleurs.
@Controller('admin/accounts')
@UseGuards(JwtAuthGuard, NatureGuard)
@Natures(NatureCompte.ADMINISTRATEUR)
export class AdminAccountsController {
  constructor(private readonly comptes: AdminAccountsService) {}

  // GET /api/admin/accounts : lister les comptes (listAccounts)
  @Get()
  lister(@Query() requete: ListAccountsQueryDto): Promise<ComptePageApi> {
    return this.comptes.lister(requete);
  }

  // POST /api/admin/accounts : créer un compte (createAccount) ; 201
  @Post()
  creer(@Body() dto: AdminAccountCreateDto, @CompteConnecte() auteur: CompteAuthentifie): Promise<CompteApi> {
    return this.comptes.creer(dto, auteur);
  }

  // GET /api/admin/accounts/:idCompte : voir un compte (getAccount)
  @Get(':idCompte')
  obtenir(@Param('idCompte', ParseIdComptePipe) idCompte: number): Promise<CompteApi> {
    return this.comptes.obtenir(idCompte);
  }

  // PATCH /api/admin/accounts/:idCompte : modifier un compte (updateAccount)
  @Patch(':idCompte')
  modifier(
    @Param('idCompte', ParseIdComptePipe) idCompte: number,
    @Body() dto: ProfileUpdateDto,
    @CompteConnecte() auteur: CompteAuthentifie,
  ): Promise<CompteApi> {
    return this.comptes.modifier(idCompte, dto, auteur);
  }

  // PUT /api/admin/accounts/:idCompte/password : réinitialiser le mot de passe (resetAccountPassword) ; 204
  @Put(':idCompte/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  reinitialiserMotDePasse(
    @Param('idCompte', ParseIdComptePipe) idCompte: number,
    @Body() dto: AdminPasswordResetDto,
    @CompteConnecte() auteur: CompteAuthentifie,
  ): Promise<void> {
    return this.comptes.reinitialiserMotDePasse(idCompte, dto, auteur);
  }
}
