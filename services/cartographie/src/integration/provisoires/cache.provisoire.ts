import { Injectable } from '@nestjs/common';
import { Cache } from '../cache/cache';

// Cache en mémoire, pour les tests : aucune connexion Redis.
@Injectable()
export class CacheMemoire extends Cache {
  private readonly valeurs = new Map<string, { json: string; expiration: number }>();

  async lire<T>(cle: string): Promise<T | null> {
    const entree = this.valeurs.get(cle);
    if (!entree) return null;
    if (entree.expiration <= Date.now()) {
      this.valeurs.delete(cle);
      return null;
    }
    return JSON.parse(entree.json) as T;
  }

  async ecrire<T>(cle: string, valeur: T, ttlSecondes: number): Promise<void> {
    this.valeurs.set(cle, { json: JSON.stringify(valeur), expiration: Date.now() + ttlSecondes * 1000 });
  }

  // Vérification et écriture sans « await » entre les deux : atomique, comme SET NX
  async ajouterSiAbsente<T>(cle: string, valeur: T, ttlSecondes: number): Promise<boolean> {
    const entree = this.valeurs.get(cle);
    if (entree && entree.expiration > Date.now()) return false;
    this.valeurs.set(cle, { json: JSON.stringify(valeur), expiration: Date.now() + ttlSecondes * 1000 });
    return true;
  }

  async incrementer(cle: string, ttlSecondes: number): Promise<{ valeur: number; ttlRestant: number }> {
    const maintenant = Date.now();
    let entree = this.valeurs.get(cle);
    if (!entree || entree.expiration <= maintenant) {
      entree = { json: '0', expiration: maintenant + ttlSecondes * 1000 };
    }
    const valeur = Number(entree.json) + 1;
    this.valeurs.set(cle, { json: String(valeur), expiration: entree.expiration });
    return { valeur, ttlRestant: Math.max(1, Math.ceil((entree.expiration - maintenant) / 1000)) };
  }

  async estDisponible(): Promise<boolean> {
    return true;
  }

  async supprimer(cle: string): Promise<void> {
    this.valeurs.delete(cle);
  }
}
