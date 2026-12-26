import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { EN_TETE_EMPREINTE, empreinteSha256 } from './empreinte-corps';
import { estProblemeDetail, ProblemeDetail } from './probleme.types';
import { components } from './openapi.d';

// Alias vers les schémas OpenAPI de la conversation (ADR-011, jamais retapés) — la dette qui
// empêchait `openapi.d.ts` de les connaître (voir `.claude/TODO.md`, lot F, « le contrat SSE
// échappe à openapi.json ») est payée côté backend depuis le 2026-09-16 : `EvenementSession`,
// `QuestionOut`, `ResultatConversation` et `EvenementErreur` existent bien dans
// `components.schemas`.
export type ConversationRequest = components['schemas']['ConversationRequest'];
export type ReponseUtilisateur = components['schemas']['ReponseUtilisateur'];
export type QuestionOut = components['schemas']['QuestionOut'];
export type ResultatConversation = components['schemas']['ResultatConversation'];
export type EvenementErreur = components['schemas']['EvenementErreur'];

/**
 * L'union discriminée des événements SSE côté client — écrite à la main, pas générée.
 *
 * `openapi.d.ts` sait bien décrire la *forme* de chaque `data:` possible (voir les alias
 * ci-dessus), mais le champ qui distingue réellement ces quatre cas — le nom après `event:` sur
 * le fil — n'existe dans **aucun schéma JSON** : c'est un détail du protocole SSE, pas du corps
 * transporté. Le générateur ne peut donc exposer qu'un `oneOf` sans discriminant (voir
 * `responses["200"]["content"]["text/event-stream"]` dans `openapi.d.ts`), jamais une union TS
 * discriminée directement utilisable. Le backend documente exactement la même limite, côté
 * inverse, dans `src/devolu/main.py` (commentaire au-dessus de `_CHEMINS_SSE`) et dans
 * `api/routers/conversation.py::_reponses_sse` : FastAPI ne peut pas non plus faire mieux qu'un
 * `oneOf` dans `openapi.json` pour une route `StreamingResponse`. Ce type `type: '...'` ajouté ici
 * est donc la seule façon d'obtenir un discriminant exploitable par `switch`/narrowing côté front.
 */
export type EvenementConversation =
  | { readonly type: 'session'; readonly sessionId: string }
  | { readonly type: 'question'; readonly question: QuestionOut }
  | { readonly type: 'resultat'; readonly resultat: ResultatConversation }
  | { readonly type: 'erreur'; readonly erreur: EvenementErreur };

/** Un événement SSE encore brut : le nom porté par `event:` et le texte concaténé de ses lignes
 * `data:` (avant tout `JSON.parse`). Étape intermédiaire, indépendamment testable de la
 * traduction vers `EvenementConversation`. */
export interface EvenementSseBrut {
  readonly nom: string;
  readonly donnees: string;
}

/**
 * Découpe un flux de texte SSE en événements complets, en tolérant un fractionnement arbitraire
 * entre les appels à `pousser` — c'est la pièce la plus risquée de ce module (voir
 * `sse-conversation.spec.ts`, qui rejoue le même flux logique fractionné à peu près partout où il
 * peut l'être : octet par octet, au milieu d'un caractère UTF-8 multi-octets, pile sur `\n\n`, un
 * octet avant/après).
 *
 * Deux tampons, pas un seul, et c'est volontaire :
 * - `TextDecoder({ stream: true })` conserve l'état d'un caractère multi-octets commencé dans un
 *   chunk et terminé dans le suivant (ex. « é » d'« élicitation » coupé exactement entre ses deux
 *   octets UTF-8) — sans `stream: true`, un `TextDecoder` isolé par chunk remplacerait la moitié
 *   incomplète par U+FFFD et corromprait silencieusement le JSON qui suit.
 * - Le tampon texte accumule ensuite ce qui n'est pas encore un bloc `\n\n`-terminé complet, quel
 *   que soit l'endroit où le réseau a coupé le flux (avant/après un `\n`, au milieu d'une ligne
 *   `data:`, entre deux blocs).
 *
 * Le format produit par `_evenement()` côté backend (`api/routers/conversation.py`) est fixe et
 * simple — `event: <nom>\ndata: <json>\n\n`, jamais de ligne `data:` répétée, jamais de
 * commentaire `:`, jamais de `\r\n` — ce parseur colle exactement à ce sous-ensemble plutôt que de
 * réimplémenter la spec SSE complète (retry, id, continuation multi-ligne de `data:`) pour un
 * protocole que rien côté serveur n'émet.
 */
export class AnalyseurSse {
  private readonly decodeur = new TextDecoder('utf-8');
  private tampon = '';

  /** Alimente le parseur avec un chunk brut tel que livré par `ReadableStreamDefaultReader`
   * (`Uint8Array`) et retourne les événements devenus complets — jamais un événement partiel. */
  pousser(chunk: Uint8Array): EvenementSseBrut[] {
    this.tampon += this.decodeur.decode(chunk, { stream: true });
    return this.extraire();
  }

  /** À appeler quand le flux se termine (`done: true`) : purge un éventuel caractère UTF-8 encore
   * en attente dans le décodeur et un dernier bloc sans `\n\n` final (le backend termine toujours
   * chaque événement par une ligne vide, mais un flux tronqué par le réseau ne doit pas faire
   * perdre silencieusement un événement par ailleurs complet). */
  terminer(): EvenementSseBrut[] {
    this.tampon += this.decodeur.decode();
    const evenements = this.extraire();
    if (this.tampon.trim().length > 0) {
      const dernier = this.analyserBloc(this.tampon);
      this.tampon = '';
      if (dernier) evenements.push(dernier);
    }
    return evenements;
  }

  private extraire(): EvenementSseBrut[] {
    const evenements: EvenementSseBrut[] = [];
    let indexSeparateur = this.tampon.indexOf('\n\n');
    while (indexSeparateur !== -1) {
      const bloc = this.tampon.slice(0, indexSeparateur);
      this.tampon = this.tampon.slice(indexSeparateur + 2);
      const evenement = this.analyserBloc(bloc);
      if (evenement) evenements.push(evenement);
      indexSeparateur = this.tampon.indexOf('\n\n');
    }
    return evenements;
  }

  /** Un bloc SSE valide porte exactement une ligne `event:` et une ligne `data:` (voir
   * `_evenement()` côté backend) ; un bloc sans `event:` est ignoré plutôt que de lever, tolérance
   * standard de la spec SSE (ex. un commentaire `:` ou une ligne vide superflue). */
  private analyserBloc(bloc: string): EvenementSseBrut | null {
    let nom: string | null = null;
    const lignesDonnees: string[] = [];
    for (const ligne of bloc.split('\n')) {
      if (ligne.startsWith('event:')) {
        nom = depouillerUnEspace(ligne.slice('event:'.length));
      } else if (ligne.startsWith('data:')) {
        lignesDonnees.push(depouillerUnEspace(ligne.slice('data:'.length)));
      }
      // Toute autre ligne (`:commentaire`, `id:`, ligne vide interne) est ignorée : le backend
      // n'en émet jamais, et une future extension ne doit pas faire planter ce parseur pour
      // autant.
    }
    if (nom === null) return null;
    return { nom, donnees: lignesDonnees.join('\n') };
  }
}

/** La spec SSE ne retire qu'**un seul** espace en tête de valeur de champ, s'il est présent —
 * `data:  {"a": 1}` (deux espaces) doit conserver le second. `_evenement()` côté backend n'écrit
 * jamais qu'un espace, mais ce parseur suit la règle exacte plutôt qu'un `.trimStart()` approximatif. */
function depouillerUnEspace(valeur: string): string {
  return valeur.startsWith(' ') ? valeur.slice(1) : valeur;
}

function versEvenementConversation(brut: EvenementSseBrut): EvenementConversation {
  switch (brut.nom) {
    case 'session':
      return {
        type: 'session',
        sessionId: (JSON.parse(brut.donnees) as { session_id: string }).session_id,
      };
    case 'question':
      return { type: 'question', question: JSON.parse(brut.donnees) as QuestionOut };
    case 'resultat':
      return { type: 'resultat', resultat: JSON.parse(brut.donnees) as ResultatConversation };
    case 'erreur':
      return { type: 'erreur', erreur: JSON.parse(brut.donnees) as EvenementErreur };
    default:
      // Le contrat backend (`_reponses_sse`) n'énumère que ces quatre noms : un cinquième est une
      // rupture de contrat, à signaler bruyamment plutôt qu'à avaler silencieusement.
      throw new Error(`Événement SSE inconnu : "${brut.nom}"`);
  }
}

/** Une réponse HTTP reçue en dehors de tout flux SSE (avant même que le premier octet
 * `text/event-stream` n'arrive) : un 404 « session introuvable » sur `/repondre`, un 422 de
 * validation sur le corps de la requête, ou une panne 5xx. Traduite en `ProblemeDetail` quand la
 * forme s'y prête, pour que l'appelant reçoive la même forme d'erreur que partout ailleurs dans
 * l'app (voir `probleme.interceptor.ts`, que ce client contourne délibérément puisqu'il n'utilise
 * pas `HttpClient` — voir plus bas). */
async function erreurDepuisReponseNonSse(reponse: Response, url: string): Promise<unknown> {
  let corps: unknown = null;
  try {
    corps = await reponse.json();
  } catch {
    // Corps non-JSON (page d'erreur d'un proxy, timeout amont...) : `corps` reste `null`, on
    // retombe sur une erreur générique ci-dessous plutôt que de prétendre avoir compris la panne.
  }
  if (estProblemeDetail(corps)) {
    return corps satisfies ProblemeDetail;
  }
  return new Error(
    `Réponse HTTP ${reponse.status} inattendue de ${url} (attendu : text/event-stream).`,
  );
}

/**
 * Client SSE pour `POST /v1/conversation` et `POST /v1/conversation/{session_id}/repondre` —
 * **la seule exception documentée du dépôt à la règle « aucun `fetch` brut »** (voir
 * `Devolu_front_source/CLAUDE.md`) : `EventSource` ne fait que du GET, et les deux routes
 * conversationnelles sont en POST (le corps porte le cas complet ou la réponse de l'utilisateur).
 * `HttpClient` reste utilisable pour un flux en observant les événements de progression
 * (`reportProgress`/`observe: 'events'`), mais il livre le corps déjà accumulé en un seul
 * `HttpEvent` final pour `responseType: 'text'` — Angular ne l'a jamais conçu pour exposer un
 * `ReadableStreamDefaultReader` bas niveau chunk par chunk, ce qui est exactement ce dont
 * `AnalyseurSse` a besoin ici. D'où `fetch()` + `ReadableStream`, comme le plan backend le prescrit
 * explicitement (`.claude/TODO.md`, lot F5).
 *
 * Zoneless (voir `app.config.ts`) : la boucle de lecture tourne dans une coroutine `async`
 * ordinaire, hors de tout `NgZone` (qui n'existe plus dans cette app). Ce n'est pas un problème —
 * la détection de changement zoneless ne dépend jamais de `NgZone` mais des écritures de signal
 * (`WritableSignal.set`/`update`) : le composant appelant `subscribe()` doit stocker chaque
 * `EvenementConversation` reçu dans un signal, ce qui suffit à programmer un nouveau cycle de
 * détection de changement. Aucun `NgZone.run()` ni `ChangeDetectorRef.markForCheck()` n'est donc
 * nécessaire ici ni côté appelant — voir `features/conversation/conversation.ts`.
 */
@Injectable({ providedIn: 'root' })
export class ConversationApi {
  private readonly base = `${environment.apiBaseUrl}/v1/conversation`;

  /** Ouvre une conversation : premier événement toujours `session`. */
  ouvrir(requete: ConversationRequest): Observable<EvenementConversation> {
    return this.flux(this.base, requete);
  }

  /** Reprend une conversation suspendue — jamais de nouvel événement `session` (voir
   * `EvenementConversation`, le backend ne rouvre pas de session sur cette route). */
  repondre(sessionId: string, reponse: string): Observable<EvenementConversation> {
    const corps: ReponseUtilisateur = { reponse };
    return this.flux(`${this.base}/${encodeURIComponent(sessionId)}/repondre`, corps);
  }

  private flux(
    url: string,
    corps: ConversationRequest | ReponseUtilisateur,
  ): Observable<EvenementConversation> {
    return new Observable<EvenementConversation>((abonne) => {
      const controleur = new AbortController();
      let annule = false;

      void (async () => {
        let reponse: Response;
        try {
          const texte = JSON.stringify(corps);
          const entetes: Record<string, string> = { 'Content-Type': 'application/json' };
          if (environment.empreinteCorps) {
            entetes[EN_TETE_EMPREINTE] = await empreinteSha256(texte);
          }
          reponse = await fetch(url, {
            method: 'POST',
            headers: entetes,
            body: texte,
            signal: controleur.signal,
          });
        } catch (erreurReseau) {
          if (!annule) abonne.error(erreurReseau);
          return;
        }

        const typeContenu = reponse.headers.get('content-type') ?? '';
        if (!typeContenu.includes('text/event-stream')) {
          // Réponse HTTP normale, jamais un flux : 404 session introuvable sur `/repondre`, 422 de
          // validation, panne 5xx — voir la docstring du router côté backend. Distinguée sur
          // `Content-Type` plutôt que sur le seul code de statut, pour ne jamais tenter de faire
          // du `ReadableStream` sur un corps qui n'en est pas un.
          const erreur = await erreurDepuisReponseNonSse(reponse, url);
          if (!annule) abonne.error(erreur);
          return;
        }

        const lecteur = reponse.body?.getReader();
        if (!lecteur) {
          if (!annule) abonne.error(new Error(`Corps de réponse absent pour ${url}.`));
          return;
        }

        const analyseur = new AnalyseurSse();
        try {
          for (;;) {
            const { value, done } = await lecteur.read();
            if (done) {
              for (const brut of analyseur.terminer()) {
                if (annule) return;
                abonne.next(versEvenementConversation(brut));
              }
              break;
            }
            for (const brut of analyseur.pousser(value)) {
              if (annule) return;
              abonne.next(versEvenementConversation(brut));
            }
          }
          if (!annule) abonne.complete();
        } catch (erreurLecture) {
          if (!annule) abonne.error(erreurLecture);
        }
      })();

      // Le désabonnement (composant détruit, nouvelle question envoyée avant la fin de la
      // précédente) coupe la requête réseau en cours plutôt que de laisser un `fetch` orphelin
      // continuer à consommer de la bande passante pour un flux dont plus personne n'écoute la
      // sortie.
      return () => {
        annule = true;
        controleur.abort();
      };
    });
  }
}
