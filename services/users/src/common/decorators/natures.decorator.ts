import { SetMetadata } from '@nestjs/common';
import { NatureCompte } from '@prisma/client';

export const CLE_NATURES = 'natures';

// Réserve une route aux natures de compte indiquées (utilisé avec NatureGuard)
export const Natures = (...natures: NatureCompte[]) => SetMetadata(CLE_NATURES, natures);
