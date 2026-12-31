import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ID_MAX } from '../../common/dto/id-param.dto';

// GET /zones-horsligne/:id/paquet?version= : version déjà installée sur le mobile
export class PaquetQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'version doit être un entier' })
  @Min(1, { message: 'version doit être un entier positif' })
  @Max(ID_MAX, { message: 'version est trop grande' })
  version?: number;
}
