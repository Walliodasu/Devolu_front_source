import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { decrireErreur, JournalErreurs, RAPPORTS_MAX } from './journal-erreurs';

const URL_JOURNAL = `${environment.apiBaseUrl}/v1/journal/erreur-site`;

describe('decrireErreur', () => {
  it('ne transmet ni le message ni la pile', () => {
    const erreur = new TypeError('Alice possède 123456 euros');
    erreur.stack =
      'TypeError: Alice possède 123456 euros\n    at x (https://site.fr/chunk-AB12CD34.js:1:48213)';

    expect(decrireErreur(erreur, '/resultat')).toEqual({
      page: 'resultat',
      type_erreur: 'TypeError',
      version: 'dev',
      fichier: 'chunk-AB12CD34.js',
      ligne: 1,
      colonne: 48213,
    });
  });

  it('remplace un nom d’erreur inattendu, qui pourrait être une donnée', () => {
    const erreur = Object.assign(new Error('x'), { name: 'Alice', stack: undefined });

    expect(decrireErreur(erreur, '/')).toEqual({
      page: 'accueil',
      type_erreur: 'UnknownError',
      version: 'dev',
    });
  });

  it.each([null, undefined, 'Alice', 42, {}])('accepte %s, qui n’est pas une erreur', (valeur) => {
    expect(decrireErreur(valeur, '/inconnue/Alice')).toEqual({
      page: 'autre',
      type_erreur: 'UnknownError',
      version: 'dev',
    });
  });

  it('ne confond pas une adresse avec une propriété héritée', () => {
    expect(decrireErreur(null, '/constructor').page).toBe('autre');
  });
});

describe('JournalErreurs', () => {
  let http: HttpTestingController;
  let gestionnaire: ErrorHandler;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ErrorHandler, useClass: JournalErreurs },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    gestionnaire = TestBed.inject(ErrorHandler);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('écrit dans la console et envoie un rapport', () => {
    const erreur = new RangeError('x');
    gestionnaire.handleError(erreur);

    expect(console.error).toHaveBeenCalledWith('ERROR', erreur);
    const requete = http.expectOne(URL_JOURNAL);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body.type_erreur).toBe('RangeError');
    requete.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('ignore l’échec de l’envoi, sans rapport en cascade', () => {
    gestionnaire.handleError(new Error('x'));
    http.expectOne(URL_JOURNAL).error(new ProgressEvent('error'));

    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('limite le nombre de rapports, jamais les traces en console', () => {
    for (let i = 0; i < RAPPORTS_MAX + 3; i++) gestionnaire.handleError(new Error('x'));

    expect(http.match(URL_JOURNAL)).toHaveLength(RAPPORTS_MAX);
    expect(console.error).toHaveBeenCalledTimes(RAPPORTS_MAX + 3);
  });
});
