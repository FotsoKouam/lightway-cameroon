import { Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { TronconProche } from './reseau.types';

// Requêtes spatiales sur le réseau routier (Dev 1).
// STUBS : aucune requête PostGIS pour l'instant.
// Les vraies requêtes passeront par this.prisma.$queryRaw (voir README).
@Injectable()
export class ReseauRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Tronçon le plus proche de (lat, lng), ou null si aucun tronçon à proximité.
  // Sert au calcul de trajet (point de départ) et au suivi de navigation (recalage sur la route).
  // TODO: ORDER BY geometrie <-> ST_SetSRID(ST_MakePoint(lng, lat), 4326) LIMIT 1 (index GiST, opérateur KNN)
  //       + ST_ClosestPoint pour pointProjete et ST_Distance(::geography) pour distanceMetres
  async tronconLePlusProche(lat: number, lng: number): Promise<TronconProche | null> {
    void [lat, lng];
    return null;
  }
}
