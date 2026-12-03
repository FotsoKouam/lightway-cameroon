import { SetMetadata } from '@nestjs/common';
import { CodeDroit } from '../constantes';

export const CLE_DROITS = 'droits';

// Exige que le compte possède tous les droits indiqués (utilisé avec DroitGuard)
export const Droits = (...droits: CodeDroit[]) => SetMetadata(CLE_DROITS, droits);
