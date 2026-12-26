import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { components } from './openapi.d';

// Alias courts vers les schémas générés (`openapi.d.ts`, jamais édité à la main — voir
// `package.json`, script `api:types`) : le reste du code applicatif ne référence plus jamais
// `components["schemas"][...]` directement, seulement ces alias.
export type SimulationRequest = components['schemas']['SimulationRequest'];
export type SimulationResponse = components['schemas']['SimulationResponse'];
export type DevolutionResponse = components['schemas']['DevolutionResponse'];
export type LiquidationResponse = components['schemas']['LiquidationResponse'];
export type DroitsResponse = components['schemas']['DroitsResponse'];
export type ErreurSite = components['schemas']['ErreurSite'];

/**
 * Le client HTTP vers l'API Devolu — `HttpClient` injecté (jamais `fetch` brut, voir
 * `probleme.interceptor.ts` qui suppose ce client pour intercepter les erreurs), typé
 * exclusivement à partir d'`openapi.d.ts` (ADR-011 : le contrat OpenAPI est la seule interface
 * entre les deux dépôts, jamais un type retapé à la main).
 *
 * Chaque route sans état (`simuler`, `devolution`, `liquidation`, `droits`) prend le cas complet
 * en une seule requête (décision D1, sans état côté serveur) — ce service ne mémorise donc rien
 * lui-même, c'est un pur passe-plat typé.
 */
@Injectable({ providedIn: 'root' })
export class DevolutionApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/v1`;

  simuler(requete: SimulationRequest): Observable<SimulationResponse> {
    return this.http.post<SimulationResponse>(`${this.base}/simulation`, requete);
  }

  devolution(requete: SimulationRequest): Observable<DevolutionResponse> {
    return this.http.post<DevolutionResponse>(`${this.base}/devolution`, requete);
  }

  liquidation(requete: SimulationRequest): Observable<LiquidationResponse> {
    return this.http.post<LiquidationResponse>(`${this.base}/liquidation`, requete);
  }

  droits(requete: SimulationRequest): Observable<DroitsResponse> {
    return this.http.post<DroitsResponse>(`${this.base}/droits`, requete);
  }

  /** Index minimal du référentiel (millésime, liens de parenté interrogeables) — schéma non
   * typé côté backend (route qui renvoie un dict brut), voir `api/routers/referentiel.py`. */
  regles(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/referentiel/regles`);
  }

  abattements(asOf: string): Observable<Record<string, unknown>> {
    const params = new HttpParams().set('as_of', asOf);
    return this.http.get<Record<string, unknown>>(`${this.base}/referentiel/abattements`, {
      params,
    });
  }

  bareme(lienParente: string, asOf: string): Observable<unknown> {
    const params = new HttpParams().set('as_of', asOf);
    return this.http.get(`${this.base}/referentiel/baremes/${lienParente}`, { params });
  }

  /** Voir `core/journal/journal-erreurs.ts`. */
  signalerErreurSite(erreur: ErreurSite): Observable<void> {
    return this.http.post<void>(`${this.base}/journal/erreur-site`, erreur);
  }

  article(code: string): Observable<unknown> {
    return this.http.get(`${this.base}/referentiel/articles/${code}`);
  }
}
