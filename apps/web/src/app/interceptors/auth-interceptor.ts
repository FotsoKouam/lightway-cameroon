import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth-service';

function avecJeton(req: HttpRequest<unknown>, jeton: string | null): HttpRequest<unknown> {
  return jeton ? req.clone({ setHeaders: { Authorization: `Bearer ${jeton}` } }) : req;
}

// Ajoute le jeton d'accès ; sur un 401, renouvelle la session une fois puis rejoue la requête
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (req.url.includes('/api/auth/')) {
    return next(req);
  }

  return next(avecJeton(req, auth.jetonAcces())).pipe(
    catchError((erreur: unknown) => {
      if (!(erreur instanceof HttpErrorResponse) || erreur.status !== 401 || !auth.connecte()) {
        return throwError(() => erreur);
      }
      return auth.rafraichir().pipe(
        switchMap((jeton) => next(avecJeton(req, jeton))),
        catchError((erreurRafraichissement: unknown) => {
          auth.terminerSession();
          router.navigate(['/connexion'], { queryParams: { session: 'expiree' } });
          return throwError(() => erreurRafraichissement);
        }),
      );
    }),
  );
};
