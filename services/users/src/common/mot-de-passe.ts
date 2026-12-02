import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { TOURS_BCRYPT } from './constantes';

// Le contrat accepte jusqu'à 128 caractères, mais bcrypt ignore tout ce qui dépasse 72 octets.
// Le mot de passe est donc d'abord réduit par SHA-256 (44 caractères en base64) : tous ses
// caractères comptent. Le base64 évite les octets nuls, que bcrypt traite comme une fin de chaîne.
function preHacher(motDePasse: string): string {
  return createHash('sha256').update(motDePasse, 'utf8').digest('base64');
}

// Hache un mot de passe pour le stocker
export function hacherMotDePasse(motDePasse: string): Promise<string> {
  return bcrypt.hash(preHacher(motDePasse), TOURS_BCRYPT);
}

// Vérifie un mot de passe contre son haché
export function verifierMotDePasse(motDePasse: string, hache: string): Promise<boolean> {
  return bcrypt.compare(preHacher(motDePasse), hache);
}
