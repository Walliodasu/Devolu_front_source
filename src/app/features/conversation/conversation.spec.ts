import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TYPE_SERVICE_INDISPONIBLE, TYPE_SESSION_INTROUVABLE } from '../../core/api/probleme.types';
import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { CasStore } from '../cas/cas.store';
import { Conversation } from './conversation';

/** Construit une `Response` SSE minimale — même principe que `conversation-api.spec.ts`, gardé
 * indépendant ici (fichier de test autonome, comme le reste du dépôt : `montant-preuve.spec.ts`
 * ne dépend pas de `resultat.spec.ts` non plus). */
function reponseSse(texte: string): Response {
  return new Response(texte, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

function reponseProblemeJson(status: number, corps: unknown): Response {
  return new Response(JSON.stringify(corps), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

/** Laisse la boucle de lecture asynchrone de `ConversationApi` (plusieurs `await` en chaîne :
 * `fetch`, `Response.json()`/lecture du flux, `ReadableStreamDefaultReader.read()`) progresser
 * jusqu'à son prochain point d'attente stable — une seule `Promise.resolve()` ne suffit pas, le
 * nombre exact de sauts de microtâches internes n'étant pas un détail à figer dans ce test. Un
 * macrotâche (`setTimeout`) garantit que toute chaîne de microtâches en attente s'est bien vidée. */
function laisserProgresser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const EVT_SESSION = 'event: session\ndata: {"session_id":"sess-1"}\n\n';
const EVT_QUESTION_AGE =
  'event: question\ndata: {"code":"age_conjoint","texte":"Quel est l\'âge du conjoint ?","fondement_article":"CGI-669","origine":"elicitor"}\n\n';
const EVT_RESULTAT =
  'event: resultat\ndata: {"fiscalite":{"assiette_fiscale":"500000","par_heritier":[],"total":"31388.70","lignes":[{"libelle":"Total","montant":"31388.70","operation":"=","article":"CGI-777","article_version":"2026-01-01","detail":"Somme des droits.","url_source":null}]},"rapport":"Les droits totaux s\'élèvent à 31 388,70 €.","avertissements":["Le régime matrimonial n\'a pas pu être confirmé par l\'agent adverse."],"droits_total":"31388.70"}\n\n';
const EVT_ERREUR =
  'event: erreur\ndata: {"type":"https://devolu.app/erreurs/configuration-non-geree","title":"Configuration juridique hors périmètre","detail":"Le PACS n\'est pas géré par le moteur."}\n\n';

describe('Conversation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function creerComposant() {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    // Un cas minimal mais complet — sans quoi « Démarrer » reste désactivé (voir `manquesDuCas`) —
    // qui laisse l'option du conjoint à sa valeur initiale, sur laquelle porte un test plus bas.
    sessionStorage.clear();
    const cas = TestBed.inject(CasStore);
    cas.assurerDefunt();
    TestBed.inject(AnnuaireStore).nommer(cas.defunt()!, 'Paul');
    cas.definirAsOf('2026-09-15');
    cas.ajouterEnfant();
    const fixture = TestBed.createComponent(Conversation);
    fixture.detectChanges();
    return fixture;
  }

  it('un cas incomplet ne permet pas de démarrer, et dit ce qui manque', () => {
    vi.stubGlobal('fetch', vi.fn());
    const fixture = creerComposant();
    TestBed.inject(CasStore).definirAsOf('');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect((el.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    expect(el.textContent).toContain('la date du décès');
  });

  it('affiche le bouton de démarrage et n’appelle pas fetch avant le clic', () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    const fixture = creerComposant();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Démarrer la conversation',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it(
    'fil complet : question de l’élicitor, réponse envoyée, résultat affiché avec ses ' +
      'avertissements jamais masqués',
    async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce(reponseSse(EVT_SESSION + EVT_QUESTION_AGE))
        .mockResolvedValueOnce(reponseSse(EVT_RESULTAT));
      vi.stubGlobal('fetch', mockFetch);

      const fixture = creerComposant();
      const el = fixture.nativeElement as HTMLElement;

      (el.querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();
      await laisserProgresser();
      fixture.detectChanges();

      expect(el.textContent).toContain("Quel est l'âge du conjoint ?");
      // Le code du référentiel (« CGI-669 ») s'affiche en toutes lettres (`ui/article.ts`).
      expect(el.textContent).toContain('CGI art. 669');

      const champ = el.querySelector('input[type="text"]') as HTMLInputElement;
      champ.value = '72 ans';
      champ.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const formulaire = el.querySelector('form') as HTMLFormElement;
      formulaire.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
      await laisserProgresser();
      fixture.detectChanges();

      expect(mockFetch).toHaveBeenCalledTimes(2);
      const [urlRepondre, initRepondre] = mockFetch.mock.calls[1] as [string, RequestInit];
      expect(urlRepondre).toContain('/sess-1/repondre');
      expect(JSON.parse(initRepondre.body as string)).toEqual({ reponse: '72 ans' });

      // Le tour précédent reste visible dans le fil, question et réponse.
      expect(el.textContent).toContain("Quel est l'âge du conjoint ?");
      expect(el.textContent).toContain('72 ans');

      // Le résultat : rapport, et l'avertissement JAMAIS masqué (même discipline que F4).
      expect(el.textContent).toContain("Les droits totaux s'élèvent");
      const alerte = el.querySelector('[role="alert"]') as HTMLElement | null;
      expect(alerte).not.toBeNull();
      expect(alerte?.textContent).toContain("Le régime matrimonial n'a pas pu être confirmé");

      expect(el.textContent).toContain('Nouvelle conversation');
    },
  );

  it('un événement "erreur" en cours de fil s’affiche en clair, jamais comme une panne muette', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reponseSse(EVT_SESSION + EVT_ERREUR)));

    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    expect(el.textContent).toContain("L'agent n'a pas pu conclure");
    expect(el.textContent).toContain('Configuration juridique hors périmètre');
    expect(el.textContent).toContain("n'est pas une panne");
  });

  it('une session expirée (404 sur /repondre) est présentée distinctement, pas comme une panne générique', async () => {
    const probleme = {
      type: TYPE_SESSION_INTROUVABLE,
      title: 'Session de conversation introuvable',
      status: 404,
      detail: "Cette session n'existe pas ou a expiré (TTL 2 h).",
    };
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(reponseSse(EVT_SESSION + EVT_QUESTION_AGE))
      .mockResolvedValueOnce(reponseProblemeJson(404, probleme));
    vi.stubGlobal('fetch', mockFetch);

    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    const champ = el.querySelector('input[type="text"]') as HTMLInputElement;
    champ.value = '72 ans';
    champ.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    expect(el.textContent).toContain('Session expirée');
    expect(el.textContent).toContain('Redémarrer');
    expect(el.textContent).not.toContain('erreur inattendue');
  });

  it('Redis arrêté (503) : explication du backend affichée, repli vers le calcul direct', async () => {
    const probleme = {
      type: TYPE_SERVICE_INDISPONIBLE,
      title: 'Service momentanément indisponible',
      status: 503,
      detail: 'La conversation guidée garde son état dans Redis, qui ne répond pas.',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reponseProblemeJson(503, probleme)));

    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    expect(el.textContent).toContain('La conversation est momentanément indisponible');
    expect(el.textContent).toContain('qui ne répond pas');
    expect(el.textContent).not.toContain('erreur inattendue');
    const repli = Array.from(el.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Calculer sans conversation'),
    );
    expect(repli?.getAttribute('href')).toBe('/resultat');
  });

  it('un flux fermé sans événement final ne laisse jamais un chargement sans fin', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reponseSse(EVT_SESSION)));
    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    expect(el.textContent).not.toContain('examine le cas');
    expect(el.textContent).toContain("s'est interrompue avant de conclure");
  });

  it('une panne (erreur interne) n’est jamais présentée comme une limite du droit', async () => {
    const evtPanne =
      'event: erreur\ndata: {"type":"about:blank","title":"Erreur interne","detail":"Le service de rédaction ne répond pas."}\n\n';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reponseSse(EVT_SESSION + evtPanne)));
    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    expect(el.textContent).toContain('Erreur interne');
    expect(el.textContent).not.toContain("n'est pas une panne");
  });

  it('un résultat sans aucun bénéficiaire chiffré n’affiche pas de total', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reponseSse(EVT_SESSION + EVT_RESULTAT)));
    const fixture = creerComposant();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await laisserProgresser();
    fixture.detectChanges();

    // EVT_RESULTAT porte `par_heritier: []` : rien n'est chiffré par bénéficiaire.
    expect(el.querySelector('#titre-total-conversation')).toBeNull();
    expect(el.textContent).toContain("n'a pas pu aller jusqu'au bout");
  });

  it(
    'demarrer() ne transmet jamais "sans_objet" par défaut à l’élicitor : ' +
      'CasStore.requete() vaut "sans_objet" dès l’état initial (cas.store.ts, avant tout choix ' +
      'utilisateur dans le menu de cas.html), qui est indiscernable côté store d’un "sans objet" ' +
      'choisi en connaissance de cause — alors que le backend traite les deux très différemment ' +
      '(agents/state.py : `None` = à élicitier, "sans_objet" = valeur déjà connue, jamais ' +
      'réélicitée, voir agents/nodes/elicitor.py). Sans ce garde-fou, un cas avec un conjoint ' +
      'survivant mais où l’utilisateur n’a pas touché ce menu verrait l’option de l’art. 757 ' +
      'silencieusement fixée à "sans_objet" sans jamais être posée comme question.',
    async () => {
      const mockFetch = vi.fn().mockResolvedValueOnce(reponseSse(EVT_SESSION + EVT_RESULTAT));
      vi.stubGlobal('fetch', mockFetch);

      const fixture = creerComposant();
      const el = fixture.nativeElement as HTMLElement;
      (el.querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();
      await laisserProgresser();

      const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
      const corps = JSON.parse(init.body as string) as { option_conjoint: unknown };
      expect(corps.option_conjoint).toBeNull();
    },
  );
});
