import { HttpStatus, Injectable } from '@nestjs/common';
import { TypeAction } from '@prisma/client';
import { CompteApi, formaterCompte } from '../common/compte.formateur';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { hacherMotDePasse, verifierMotDePasse } from '../common/mot-de-passe';
import { INCLURE_COMPTE } from '../common/types/compte.types';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangerMotDePasseDto } from './dto/changer-mot-de-passe.dto';
import { ModifierProfilDto } from './dto/modifier-profil.dto';

@Injectable()
export class ProfilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly journal: JournalService,
  ) {}

  async lireMonProfil(compteId: number): Promise<CompteApi> {
    const compte = await this.prisma.compte.findUniqueOrThrow({
      where: { id: compteId },
      include: INCLURE_COMPTE,
    });
    return formaterCompte(compte);
  }

  async modifierMonProfil(compteId: number, dto: ModifierProfilDto): Promise<CompteApi> {
    const compte = await this.prisma.compte.update({
      where: { id: compteId },
      data: { nom: dto.nom, contact: dto.contact, langue: dto.langue },
      include: INCLURE_COMPTE,
    });

    await this.journal.journaliser({
      auteurId: compteId,
      typeAction: TypeAction.MODIFICATION,
      typeCible: 'COMPTE',
      idCible: String(compteId),
      detail: 'Modification du profil',
    });

    return formaterCompte(compte);
  }

  async changerMotDePasse(compteId: number, dto: ChangerMotDePasseDto): Promise<void> {
    const compte = await this.prisma.compte.findUniqueOrThrow({
      where: { id: compteId },
    });

    if (!(await verifierMotDePasse(dto.motDePasseActuel, compte.motDePasseHache))) {
      throw new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.INVALID_CREDENTIALS, 'Mot de passe actuel incorrect.');
    }

    const motDePasseHache = await hacherMotDePasse(dto.nouveauMotDePasse);
    await this.prisma.compte.update({
      where: { id: compteId },
      data: { motDePasseHache },
    });

    await this.journal.journaliser({
      auteurId: compteId,
      typeAction: TypeAction.MODIFICATION,
      typeCible: 'COMPTE',
      idCible: String(compteId),
      detail: 'Changement de mot de passe',
    });
  }
}
