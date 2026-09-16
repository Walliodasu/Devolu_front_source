import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TYPE_SESSION_INTROUVABLE } from './probleme.types';
import { ConversationApi, ConversationRequest, EvenementConversation } from './sse-conversation';

/**
 * `ConversationApi` contourne délibérément `HttpClient` (voir sa docstring) : ces tests simulent
 * donc `fetch` lui-même plutôt qu'un `HttpTestingController`, qui ne s'applique qu'aux requêtes
 * passées par `HttpClient`.
 */

const BASE = `${environment.apiBaseUrl}/v1/conversation`;

const REQUETE_MINIMALE: ConversationRequest = {
  defunt: 'p1',
  as_of: '2026-09-16',
  famille: { personnes: [{ ref: 'p1', vivant: false, date_naissance: null, handicap: false }] },
};

/** Construit une `Response` dont le corps est un `ReadableStream` qui livre `texte` en un ou
 * plusieurs chunks de `tailleChunk` octets — simule ce qu'un vrai `fetch()` streamé renverrait. */
function reponseSse(texte: string, tailleChunk = texte.length): Response {
  const octets = new TextEncoder().encode(texte);
  let position = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (position >= octets.length) {
        controller.close();
        return;
      }
      const fin = Math.min(position + tailleChunk, octets.length);
      controller.enqueue(octets.slice(position, fin));
      position = fin;
    },
  });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

function reponseProblemeJson(status: number, corps: unknown): Response {
  return new Response(JSON.stringify(corps), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

/** Collecte toutes les valeurs émises jusqu'à `complete`/`error` inclus, sans jamais rester
 * suspendu si l'observable ne clôt jamais (les tests de ce fichier construisent toujours des flux
 * finis). */
function collecter(
  observable: Observable<EvenementConversation>,
): Promise<{ valeurs: EvenementConversation[]; erreur: unknown }> {
  return new Promise((resolve) => {
    const valeurs: EvenementConversation[] = [];
    observable.subscribe({
      next: (v) => valeurs.push(v),
      error: (erreur: unknown) => resolve({ valeurs, erreur }),
      complete: () => resolve({ valeurs, erreur: undefined }),
    });
  });
}

describe('ConversationApi', () => {
  let api: ConversationApi;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    api = TestBed.inject(ConversationApi);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('ouvrir() envoie POST /v1/conversation avec le corps ConversationRequest tel quel', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        reponseSse(
          'event: session\ndata: {"session_id":"s-1"}\n\n' +
            'event: resultat\ndata: {"fiscalite":{"assiette_fiscale":"0","par_heritier":[],"total":"0","lignes":[]},"rapport":"R.A.S.","avertissements":[],"droits_total":"0"}\n\n',
        ),
      );
    vi.stubGlobal('fetch', mockFetch);

    const { valeurs, erreur } = await collecter(api.ouvrir(REQUETE_MINIMALE));

    expect(erreur).toBeUndefined();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(BASE);
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual(REQUETE_MINIMALE);

    expect(valeurs).toEqual([
      { type: 'session', sessionId: 's-1' },
      {
        type: 'resultat',
        resultat: {
          fiscalite: { assiette_fiscale: '0', par_heritier: [], total: '0', lignes: [] },
          rapport: 'R.A.S.',
          avertissements: [],
          droits_total: '0',
        },
      },
    ]);
  });

  it('répète la boucle question/réponse : deux "question" successives avant un "resultat"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        reponseSse(
          'event: question\ndata: {"code":"age_conjoint","texte":"Âge du conjoint ?","fondement_article":"CGI-669","origine":"elicitor"}\n\n' +
            'event: question\ndata: {"code":"regime","texte":"Quel régime matrimonial ?","fondement_article":"CCIV-1401","origine":"adversary"}\n\n',
          // Chunk volontairement petit pour exercer aussi le fractionnement à ce niveau, pas
          // seulement dans les tests dédiés d'`AnalyseurSse`.
          17,
        ),
      ),
    );

    const { valeurs, erreur } = await collecter(api.repondre('s-1', 'oui'));

    expect(erreur).toBeUndefined();
    expect(valeurs).toEqual([
      {
        type: 'question',
        question: {
          code: 'age_conjoint',
          texte: 'Âge du conjoint ?',
          fondement_article: 'CGI-669',
          origine: 'elicitor',
        },
      },
      {
        type: 'question',
        question: {
          code: 'regime',
          texte: 'Quel régime matrimonial ?',
          fondement_article: 'CCIV-1401',
          origine: 'adversary',
        },
      },
    ]);
  });

  it('un événement "erreur" en fin de flux est émis comme une valeur normale, jamais comme un throw', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          reponseSse(
            'event: erreur\ndata: {"type":"https://devolu.app/erreurs/configuration-non-geree","title":"Configuration juridique hors périmètre","detail":"PACS non géré."}\n\n',
          ),
        ),
    );

    const { valeurs, erreur } = await collecter(api.ouvrir(REQUETE_MINIMALE));

    expect(erreur).toBeUndefined();
    expect(valeurs).toEqual([
      {
        type: 'erreur',
        erreur: {
          type: 'https://devolu.app/erreurs/configuration-non-geree',
          title: 'Configuration juridique hors périmètre',
          detail: 'PACS non géré.',
        },
      },
    ]);
  });

  it('repondre() sur une session inconnue/expirée (404 problem+json) rejette avec le ProblemeDetail typé, sans tenter de lire un flux', async () => {
    const probleme = {
      type: TYPE_SESSION_INTROUVABLE,
      title: 'Session de conversation introuvable',
      status: 404,
      detail: "Cette session n'existe pas ou a expiré (TTL 2 h).",
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reponseProblemeJson(404, probleme)));

    const { valeurs, erreur } = await collecter(api.repondre('session-expiree', 'oui'));

    expect(valeurs).toEqual([]);
    expect(erreur).toEqual(probleme);
  });

  it('repondre() envoie POST /v1/conversation/{session_id}/repondre avec {reponse}', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        reponseSse(
          'event: resultat\ndata: {"fiscalite":{"assiette_fiscale":"0","par_heritier":[],"total":"0","lignes":[]},"rapport":"","avertissements":[],"droits_total":"0"}\n\n',
        ),
      );
    vi.stubGlobal('fetch', mockFetch);

    await collecter(api.repondre('abc-123', 'quart_pp'));

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/abc-123/repondre`);
    expect(JSON.parse(init.body as string)).toEqual({ reponse: 'quart_pp' });
  });

  it('un 500 sans corps JSON exploitable rejette avec une erreur générique, pas un ProblemeDetail inventé', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html>Bad Gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    const { valeurs, erreur } = await collecter(api.ouvrir(REQUETE_MINIMALE));

    expect(valeurs).toEqual([]);
    expect(erreur).toBeInstanceOf(Error);
  });

  it('une panne réseau (fetch qui rejette) rejette l’observable avec l’erreur d’origine', async () => {
    const erreurReseau = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(erreurReseau));

    const { valeurs, erreur } = await collecter(api.ouvrir(REQUETE_MINIMALE));

    expect(valeurs).toEqual([]);
    expect(erreur).toBe(erreurReseau);
  });

  it('le désabonnement avant résolution de fetch() interrompt la requête (AbortController.abort appelé)', () => {
    const abortSpy = vi.spyOn(AbortController.prototype, 'abort');
    // `fetch` ne se résout jamais — seul le comportement du désabonnement nous intéresse ici.
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise<Response>(() => undefined)));

    const abonnement = api.ouvrir(REQUETE_MINIMALE).subscribe();
    abonnement.unsubscribe();

    expect(abortSpy).toHaveBeenCalledTimes(1);
  });
});
