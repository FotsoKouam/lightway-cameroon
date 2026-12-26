import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { NatureCompte } from '@prisma/client';
import { CompteApi } from '../common/compte.formateur';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { Natures } from '../common/decorators/natures.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { NatureGuard } from '../common/guards/nature.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { AdminService, EntreeJournalAdmin, PageComptes, StatistiquesAdmin } from './admin.service';
import { CreerAdminDto } from './dto/creer-admin.dto';
import { FiltreComptesDto } from './dto/filtre-comptes.dto';
import { ModifierStatutDto } from './dto/modifier-statut.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, NatureGuard)
@Natures(NatureCompte.ADMINISTRATEUR)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  // GET /api/admin/comptes — liste paginée avec filtres optionnels
  @Get('comptes')
  listerComptes(@Query() filtres: FiltreComptesDto): Promise<PageComptes> {
    return this.admin.listerComptes(filtres);
  }

  // GET /api/admin/comptes/:identifiant — détail d'un compte
  @Get('comptes/:identifiant')
  lireCompte(@Param('identifiant') identifiant: string): Promise<CompteApi> {
    return this.admin.lireCompte(identifiant);
  }

  // PATCH /api/admin/comptes/:identifiant/statut — bloquer / activer un compte
  @Patch('comptes/:identifiant/statut')
  @HttpCode(HttpStatus.OK)
  modifierStatut(
    @Param('identifiant') identifiant: string,
    @Body() dto: ModifierStatutDto,
    @CompteConnecte() admin: CompteAuthentifie,
  ): Promise<CompteApi> {
    return this.admin.modifierStatut(identifiant, dto, admin.id);
  }

  // POST /api/admin/comptes — créer un compte administrateur
  @Post('comptes')
  @HttpCode(HttpStatus.CREATED)
  creerAdministrateur(
    @Body() dto: CreerAdminDto,
    @CompteConnecte() admin: CompteAuthentifie,
  ): Promise<CompteApi> {
    return this.admin.creerAdministrateur(dto, admin.id);
  }

  // GET /api/admin/statistiques — statistiques globales
  @Get('statistiques')
  lireStatistiques(): Promise<StatistiquesAdmin> {
    return this.admin.lireStatistiques();
  }

  // GET /api/admin/journal?limite=20 — journal des opérations récentes (200 au plus)
  @Get('journal')
  lireJournal(@Query('limite', new DefaultValuePipe(20), ParseIntPipe) limite: number): Promise<EntreeJournalAdmin[]> {
    return this.admin.lireJournal(Math.min(Math.max(limite, 1), 200));
  }
}
