import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { estProblemeDetail, ProblemeDetail } from './probleme.types';

/**
 * Traduit une réponse d'erreur `application/problem+json` (RFC 9457, voir `api/errors.py` côté
 * backend) en `ProblemeDetail` typé — jamais en `HttpErrorResponse` brute, que chaque appelant
 * devrait reparser à la main. Si le corps ne ressemble pas à un `ProblemeDetail` (panne réseau,
 * proxy, timeout), l'erreur d'origine est relevée telle quelle : ce n'est pas ce contrat qui a
 * échoué, ce n'est donc pas à cet intercepteur de prétendre le contraire.
 */
export const problemeInterceptor: HttpInterceptorFn = (requete, suivant) =>
  suivant(requete).pipe(
    catchError((erreur: unknown) => {
      if (erreur instanceof HttpErrorResponse && estProblemeDetail(erreur.error)) {
        return throwError(() => erreur.error as ProblemeDetail);
      }
      return throwError(() => erreur);
    }),
  );
