import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import {
  DevolutionApi,
  DevolutionResponse,
  DroitsResponse,
  LiquidationResponse,
  SimulationRequest,
  SimulationResponse,
} from './devolu-api';

// Base attendue par le service (`DevolutionApi.base`) — recalculée depuis le même `environment`
// que le service pour ne jamais désynchroniser le test d'une éventuelle bascule dev/prod.
const BASE = `${environment.apiBaseUrl}/v1`;

// Requête minimale mais réellement valide au sens de `SimulationRequest` (openapi.d.ts) : ce
// n'est pas la forme de la requête qui est testée ici (le contrat vient de `openapi.d.ts`, jamais
// retapé), seulement que le service la transmet telle quelle au bon endpoint.
const REQUETE_MINIMALE: SimulationRequest = {
  defunt: 'p1',
  as_of: '2026-09-16',
  famille: {
    personnes: [{ ref: 'p1', vivant: false, handicap: false }],
  },
  option_conjoint: 'sans_objet',
};

describe('DevolutionApi', () => {
  let api: DevolutionApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(DevolutionApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('simuler() : POST /v1/simulation avec le corps transmis tel quel', () => {
    let reponse: SimulationResponse | undefined;
    api.simuler(REQUETE_MINIMALE).subscribe((r) => (reponse = r));

    const requete = httpMock.expectOne(`${BASE}/simulation`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toBe(REQUETE_MINIMALE);

    // Le contenu exact de la réponse n'est pas ce que ce test vérifie (c'est le rôle du contrat
    // OpenAPI et des tests backend) — seulement que le service la restitue sans la transformer.
    const reponseFactice = {} as SimulationResponse;
    requete.flush(reponseFactice);
    expect(reponse).toBe(reponseFactice);
  });

  it('devolution() : POST /v1/devolution', () => {
    api.devolution(REQUETE_MINIMALE).subscribe();
    const requete = httpMock.expectOne(`${BASE}/devolution`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toBe(REQUETE_MINIMALE);
    requete.flush({} as DevolutionResponse);
  });

  it('liquidation() : POST /v1/liquidation', () => {
    api.liquidation(REQUETE_MINIMALE).subscribe();
    const requete = httpMock.expectOne(`${BASE}/liquidation`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toBe(REQUETE_MINIMALE);
    requete.flush({} as LiquidationResponse);
  });

  it('droits() : POST /v1/droits', () => {
    api.droits(REQUETE_MINIMALE).subscribe();
    const requete = httpMock.expectOne(`${BASE}/droits`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toBe(REQUETE_MINIMALE);
    requete.flush({} as DroitsResponse);
  });

  it('regles() : GET /v1/referentiel/regles', () => {
    api.regles().subscribe();
    const requete = httpMock.expectOne(`${BASE}/referentiel/regles`);
    expect(requete.request.method).toBe('GET');
    requete.flush({});
  });

  it("abattements(asOf) : GET /v1/referentiel/abattements avec 'as_of' en paramètre de requête", () => {
    api.abattements('2026-01-01').subscribe();
    const requete = httpMock.expectOne((r) => r.url === `${BASE}/referentiel/abattements`);
    expect(requete.request.method).toBe('GET');
    // Nom exact attendu par le backend (voir openapi.d.ts,
    // `lister_abattements_v1_referentiel_abattements_get`, paramètre `as_of`) — pas `asOf`, pas
    // `as-of`.
    expect(requete.request.params.get('as_of')).toBe('2026-01-01');
    expect(requete.request.params.has('asOf')).toBe(false);
    requete.flush({});
  });

  it("bareme(lienParente, asOf) : GET /v1/referentiel/baremes/{code} avec 'as_of' en paramètre", () => {
    api.bareme('enfant', '2026-01-01').subscribe();
    const requete = httpMock.expectOne((r) => r.url === `${BASE}/referentiel/baremes/enfant`);
    expect(requete.request.method).toBe('GET');
    expect(requete.request.params.get('as_of')).toBe('2026-01-01');
    requete.flush({});
  });

  it('article(code) : GET /v1/referentiel/articles/{code}, sans paramètre de requête', () => {
    api.article('757').subscribe();
    const requete = httpMock.expectOne(`${BASE}/referentiel/articles/757`);
    expect(requete.request.method).toBe('GET');
    expect(requete.request.params.keys().length).toBe(0);
    requete.flush({});
  });
});
