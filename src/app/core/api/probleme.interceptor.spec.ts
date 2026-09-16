import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { problemeInterceptor } from './probleme.interceptor';
import { ProblemeDetail } from './probleme.types';

const URL_FACTICE = '/v1/simulation';

describe('problemeInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([problemeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Aucune requête non consommée ne doit rester en attente à la fin d'un test.
    httpMock.verify();
  });

  it('traduit un 422 ConfigurationNonGeree (application/problem+json) en ProblemeDetail typé', () => {
    const corpsProbleme = {
      type: 'https://devolu.app/erreurs/configuration-non-geree',
      title: 'Configuration juridique hors périmètre',
      status: 422,
      detail: "Le régime matrimonial 'communaute_universelle' n'est pas couvert.",
    };

    let erreurRecue: unknown;
    http.post(URL_FACTICE, {}).subscribe({
      next: () => {
        throw new Error('la requête devait échouer, pas réussir');
      },
      error: (erreur: unknown) => {
        erreurRecue = erreur;
      },
    });

    httpMock.expectOne(URL_FACTICE).flush(corpsProbleme, {
      status: 422,
      statusText: 'Unprocessable Content',
      headers: { 'Content-Type': 'application/problem+json' },
    });

    // Le point central du contrat : l'abonné reçoit directement le ProblemeDetail, jamais
    // l'HttpErrorResponse qui l'enveloppait.
    expect(erreurRecue).not.toBeInstanceOf(HttpErrorResponse);
    expect(erreurRecue).toEqual(corpsProbleme);
    expect((erreurRecue as ProblemeDetail).status).toBe(422);
  });

  it("traduit un FaitManquant en conservant ses champs d'extension RFC 9457", () => {
    const corpsProbleme = {
      type: 'https://devolu.app/erreurs/fait-manquant',
      title: 'Fait manquant pour le calcul',
      status: 422,
      detail: "Date de naissance manquante pour 'p2'.",
      code: 'date_naissance_manquante',
      fondement_article: '757',
      ref: 'p2',
    };

    let erreurRecue: unknown;
    http.post(URL_FACTICE, {}).subscribe({
      next: () => {
        throw new Error('la requête devait échouer, pas réussir');
      },
      error: (erreur: unknown) => {
        erreurRecue = erreur;
      },
    });

    httpMock
      .expectOne(URL_FACTICE)
      .flush(corpsProbleme, { status: 422, statusText: 'Unprocessable Content' });

    expect(erreurRecue).not.toBeInstanceOf(HttpErrorResponse);
    const probleme = erreurRecue as ProblemeDetail;
    // Champs d'extension RFC 9457 : `ProblemeDetail` les type via une signature d'index
    // (`[cleExtension: string]: unknown`), donc `noPropertyAccessFromIndexSignature` (tsconfig)
    // impose l'accès par crochets plutôt que `probleme.code`.
    expect(probleme['code']).toBe('date_naissance_manquante');
    expect(probleme['fondement_article']).toBe('757');
    expect(probleme['ref']).toBe('p2');
  });

  it("laisse passer une panne réseau telle quelle — ce n'est pas le contrat problem+json qui a échoué", () => {
    let erreurRecue: unknown;
    http.get(URL_FACTICE).subscribe({
      next: () => {
        throw new Error('la requête devait échouer, pas réussir');
      },
      error: (erreur: unknown) => {
        erreurRecue = erreur;
      },
    });

    httpMock
      .expectOne(URL_FACTICE)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    // Documenté dans le commentaire de l'intercepteur : une panne réseau n'a pas de corps
    // "problem+json" à parser, donc l'erreur d'origine ressort intacte.
    expect(erreurRecue).toBeInstanceOf(HttpErrorResponse);
  });

  it('laisse passer un corps d’erreur qui ne ressemble pas à un ProblemeDetail (texte brut)', () => {
    let erreurRecue: unknown;
    http.get(URL_FACTICE).subscribe({
      next: () => {
        throw new Error('la requête devait échouer, pas réussir');
      },
      error: (erreur: unknown) => {
        erreurRecue = erreur;
      },
    });

    httpMock.expectOne(URL_FACTICE).flush('Bad Gateway', {
      status: 502,
      statusText: 'Bad Gateway',
      headers: { 'Content-Type': 'text/plain' },
    });

    expect(erreurRecue).toBeInstanceOf(HttpErrorResponse);
    expect((erreurRecue as HttpErrorResponse).status).toBe(502);
  });

  it('laisse passer un corps JSON structuré mais sans type/title/status (forme non conforme)', () => {
    let erreurRecue: unknown;
    http.get(URL_FACTICE).subscribe({
      next: () => {
        throw new Error('la requête devait échouer, pas réussir');
      },
      error: (erreur: unknown) => {
        erreurRecue = erreur;
      },
    });

    httpMock
      .expectOne(URL_FACTICE)
      .flush(
        { message: 'quelque chose a échoué' },
        { status: 500, statusText: 'Internal Server Error' },
      );

    expect(erreurRecue).toBeInstanceOf(HttpErrorResponse);
  });
});
