import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { nommerDansTexte } from '../../core/annuaire/nommer-dans-texte';
import {
  TYPE_CONFIGURATION_NON_GEREE,
  TYPE_FAIT_MANQUANT,
  TYPE_SERVICE_INDISPONIBLE,
  TYPE_SESSION_INTROUVABLE,
  estProblemeDetail,
} from '../../core/api/probleme.types';
import {
  ConversationApi,
  ConversationRequest,
  EvenementConversation,
  EvenementErreur,
  QuestionOut,
  ResultatConversation,
} from '../../core/api/sse-conversation';
import { depuisApi } from '../../domain/montant';
import { BadgeArticle } from '../../ui/badge-article/badge-article';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { Champ } from '../../ui/champ/champ';
import { Vide } from '../../ui/vide/vide';
import { ArbreFamilial } from '../cas/arbre/arbre-familial';
import { CasStore } from '../cas/cas.store';
import { manquesDuCas } from '../cas/manques';
import { MontantPreuve } from '../resultat/preuve/montant-preuve';

/** Un tour de fil déjà clos : la question posée par l'agent et la réponse que l'utilisateur y a
 * apportée — sert uniquement à rejouer le fil à l'écran, jamais renvoyé à l'API sous cette forme
 * (chaque tour part d'une requête `repondre(sessionId, reponse)` indépendante). */
interface EchangeConversation {
  readonly question: QuestionOut;
  readonly reponse: string;
}

/**
 * La machine à états du fil de conversation — sur le même principe que `resultat.ts` (F4) : un
 * type explicite plutôt que des booléens indépendants qui pourraient dériver en incohérence.
 *
 * `session_expiree` est distingué d'`echec` bien que les deux naissent d'un rejet de
 * `ConversationApi.repondre()` : un 404 sur `/repondre` est un mode de panne *nommé et attendu*
 * (TTL 2 h, voir `api/routers/conversation.py`), pas une erreur générique — il se présente comme
 * tel, jamais comme « une erreur inattendue est survenue ».
 */
type EtatConversation =
  | { readonly type: 'attente' }
  | { readonly type: 'ouverture' }
  | { readonly type: 'question'; readonly question: QuestionOut }
  | { readonly type: 'envoi'; readonly question: QuestionOut }
  | { readonly type: 'resultat'; readonly resultat: ResultatConversation }
  | { readonly type: 'erreur_flux'; readonly erreur: EvenementErreur }
  | { readonly type: 'session_expiree' }
  | {
      readonly type: 'echec';
      readonly message: string;
      /** Une dépendance d'infrastructure (Redis) ne répond pas : 503, cause connue — le calcul
       * direct, qui n'en dépend pas, reste proposé en repli. */
      readonly indisponible: boolean;
    };

/**
 * Traduit `CasStore.requete()` (un `SimulationRequest`) en `ConversationRequest` — jamais un
 * simple passe-plat malgré la compatibilité structurelle : `cas.store.ts` initialise
 * `optionConjoint` à `'sans_objet'` (`ETAT_INITIAL`, reflété par la première option du menu
 * déroulant de `cas.html`), une valeur indiscernable, côté store, entre « l'utilisateur a choisi
 * Sans objet en connaissance de cause » et « l'utilisateur n'a tout simplement pas touché ce
 * champ ». Or le backend distingue les deux radicalement (`agents/state.py` : `option_conjoint`
 * vaut `None` tant qu'il est *inconnu*, à élicitier si besoin, contre `"sans_objet"` une valeur
 * *connue*, jamais réélicitée — `agents/nodes/elicitor.py::elicitor` ne pose la question de
 * l'art. 757 que si `state.get("option_conjoint") is None`). Transmettre tel quel le
 * `'sans_objet'` par défaut du store court-circuiterait donc silencieusement l'élicitation pour
 * tout cas où l'utilisateur n'a pas touché ce menu — y compris un cas avec un conjoint bel et bien
 * survivant, en violation directe de la promesse « ne jamais approximer une configuration
 * juridique non couverte » (`CLAUDE.md`). Remapper `'sans_objet'` vers `null` ici est sans risque
 * dans l'autre sens : l'élicitor ne pose la question que quand `resoudre_devolution` trouve
 * plusieurs variantes possibles (un conjoint réellement concerné, `elicitor.py`,
 * `len(devolution.variantes) > 1`) — jamais pour un cas sans conjoint, où `null` redonne
 * exactement le même résultat que `'sans_objet'` sans poser de question superflue. Les trois
 * autres valeurs (`quart_pp`/`usufruit_total`/`non_exercee`) ne peuvent résulter que d'un choix
 * explicite dans `cas.html` — transmises telles quelles, sans ambiguïté à lever.
 */
function requeteConversation(requeteCas: ConversationRequest): ConversationRequest {
  return {
    ...requeteCas,
    option_conjoint:
      requeteCas.option_conjoint === 'sans_objet' ? null : requeteCas.option_conjoint,
  };
}

function construireEtatEchec(erreur: unknown): EtatConversation {
  if (estProblemeDetail(erreur)) {
    if (erreur.type === TYPE_SESSION_INTROUVABLE) {
      return { type: 'session_expiree' };
    }
    return {
      type: 'echec',
      message: erreur.detail ?? erreur.title,
      indisponible: erreur.type === TYPE_SERVICE_INDISPONIBLE,
    };
  }
  return {
    type: 'echec',
    message: 'Une erreur inattendue est survenue pendant la conversation. Réessayez plus tard.',
    indisponible: false,
  };
}

/**
 * `features/conversation/` (F5, P6) — le fil de discussion LangGraph : élicitation et agent
 * adverse posent leurs questions une à une (voir `agents/graph.py` côté backend), jusqu'à un
 * `resultat` chiffré ou une `erreur` de domaine. Consomme `CasStore` exactement comme
 * `features/resultat/` (F4) : la conversation démarre sur le cas déjà saisi dans `/cas`, jamais un
 * second formulaire dupliqué.
 *
 * **Écart assumé, à signaler explicitement** : `ResultatConversation` (voir `openapi.d.ts`) ne
 * porte ni `mentions_legales` ni `millesime_referentiel`, à la différence de
 * `SimulationResponse`/`DroitsResponse`/etc. — la convention F0 « affichés sur tout écran de
 * résultat » (`Devolu_front_source/CLAUDE.md`) ne peut donc pas être honorée ici tel quel : ces
 * deux champs n'existent tout simplement pas dans ce que le backend renvoie sur cette route. Ce
 * n'est pas un oubli côté front — rien à afficher qui ne soit pas dans la réponse (voir le rapport
 * de la phase F5 pour le détail).
 *
 * Zoneless : chaque événement SSE reçu (`traiterEvenement`) est stocké via `signal.set`/`update`,
 * jamais via `NgZone`/`ChangeDetectorRef` — voir la docstring de `ConversationApi`
 * (`core/api/sse-conversation.ts`) qui explique pourquoi ça suffit pour programmer un nouveau
 * cycle de détection de changement même si la lecture du flux tourne hors `NgZone`.
 */
@Component({
  selector: 'dv-conversation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArbreFamilial, BadgeArticle, Bouton, Carte, Champ, MontantPreuve, RouterLink, Vide],
  templateUrl: './conversation.html',
})
export class Conversation {
  private readonly api = inject(ConversationApi);
  private readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly depuisApi = depuisApi;

  private readonly sessionId = signal<string | null>(null);
  private readonly etat = signal<EtatConversation>({ type: 'attente' });
  protected readonly historique = signal<readonly EchangeConversation[]>([]);
  protected readonly reponseSaisie = signal('');

  private abonnement: Subscription | null = null;

  protected readonly enAttente = computed(() => this.etat().type === 'attente');
  protected readonly enOuverture = computed(() => this.etat().type === 'ouverture');
  protected readonly questionCourante = computed(() => {
    const e = this.etat();
    return e.type === 'question' || e.type === 'envoi' ? e.question : null;
  });
  protected readonly enEnvoi = computed(() => this.etat().type === 'envoi');
  protected readonly resultat = computed(() => {
    const e = this.etat();
    return e.type === 'resultat' ? e.resultat : null;
  });
  protected readonly erreurFlux = computed(() => {
    const e = this.etat();
    return e.type === 'erreur_flux' ? e.erreur : null;
  });
  protected readonly sessionExpiree = computed(() => this.etat().type === 'session_expiree');
  protected readonly echec = computed(() => {
    const e = this.etat();
    return e.type === 'echec' ? e : null;
  });

  /** Ce qui empêche de démarrer : une donnée du cas fausse ou absente que la conversation ne
   * demandera pas d'elle-même (voir `manquesDuCas`). */
  protected readonly manques = computed(() =>
    manquesDuCas(this.cas, this.prenomDefunt() ?? '', true),
  );

  /** Un résultat dont la succession n'a pas pu être liquidée : son total ne couvre que les legs
   * et l'assurance-vie, et il est intitulé comme tel. */
  protected readonly resultatPartiel = computed(
    () => this.resultat()?.liquidation_complete === false,
  );

  /** Une erreur de flux est un « aveu d'ignorance » (situation non couverte, fait manquant) —
   * présentée comme telle — ou une vraie panne (quota du LLM, erreur interne), jamais déguisée
   * en limite du droit. */
  protected readonly erreurEstUnAveu = computed(() => {
    const e = this.erreurFlux();
    return e !== null && (e.type === TYPE_CONFIGURATION_NON_GEREE || e.type === TYPE_FAIT_MANQUANT);
  });

  /** Rien de chiffrable dans le résultat (aucun bénéficiaire) : le total à zéro n'est pas un
   * résultat et ne s'affiche pas comme tel — même règle que l'écran Résultat. */
  protected readonly resultatIncomplet = computed(() => {
    const r = this.resultat();
    return r !== null && r.fiscalite.par_heritier.length === 0;
  });

  private readonly champReponse = viewChild<ElementRef<HTMLInputElement>>('champReponse');

  constructor() {
    // Une question arrive : le focus va au champ de réponse, plutôt que de rester sur le bouton
    // disparu (le navigateur le renvoyait alors sur <body>).
    effect(() => {
      const champ = this.champReponse();
      if (champ && this.questionCourante() && !this.enEnvoi()) {
        champ.nativeElement.focus();
      }
    });
  }

  /** Prénom du défunt du cas de départ, ou `null` si aucun cas n'a encore été décrit. */
  protected readonly prenomDefunt = computed(() => {
    const defunt = this.cas.defunt();
    return defunt === null ? null : (this.annuaire.prenoms()[defunt]?.trim() ?? null) || null;
  });

  /** Un texte de l'agent (question, rapport, avertissement) : prénoms à la place des `ref` (D5),
   * majuscule initiale. */
  protected phrase(texte: string): string {
    const nomme = nommerDansTexte(texte, this.annuaire.prenoms());
    return nomme.charAt(0).toUpperCase() + nomme.slice(1);
  }
  /** Un fil est « terminé » (résultat, erreur de domaine, session expirée ou échec générique) dès
   * qu'un nouveau départ (« Nouvelle conversation ») redevient l'action pertinente à proposer. */
  protected readonly termine = computed(() => {
    const t = this.etat().type;
    return t === 'resultat' || t === 'erreur_flux' || t === 'session_expiree' || t === 'echec';
  });

  /** Démarre une nouvelle conversation — utilisé au premier chargement de l'écran et par
   * « Nouvelle conversation »/« Redémarrer » sur tout état terminal. Coupe explicitement un flux
   * encore ouvert (défense contre un double clic) avant d'en ouvrir un nouveau. */
  protected demarrer(): void {
    this.abonnement?.unsubscribe();
    this.sessionId.set(null);
    this.historique.set([]);
    this.reponseSaisie.set('');
    this.etat.set({ type: 'ouverture' });
    this.abonnement = this.api
      .ouvrir(requeteConversation(this.cas.requete()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (evenement) => this.traiterEvenement(evenement),
        error: (erreur: unknown) => this.etat.set(construireEtatEchec(erreur)),
        complete: () => this.surFinDeFlux(),
      });
  }

  protected surSaisieReponse(valeur: string): void {
    this.reponseSaisie.set(valeur);
  }

  /** Envoie la réponse de l'utilisateur à la question courante — n'agit que si une question est
   * effectivement en attente (garde-fou contre un `submit` de formulaire déclenché hors état, ex.
   * touche Entrée pendant l'ouverture). */
  protected envoyerReponse(): void {
    const question = this.questionCourante();
    const sessionId = this.sessionId();
    const reponse = this.reponseSaisie().trim();
    // `sessionId` est structurellement toujours posé avant qu'une `question` n'arrive (le backend
    // émet toujours `session` en premier, voir `EvenementConversation`) — ce garde-fou protège
    // contre une régression de ce contrat, pas contre un cas atteignable aujourd'hui.
    if (!question || !sessionId || reponse.length === 0) return;

    this.historique.update((h) => [...h, { question, reponse }]);
    this.reponseSaisie.set('');
    this.etat.set({ type: 'envoi', question });
    this.abonnement?.unsubscribe();
    this.abonnement = this.api
      .repondre(sessionId, reponse)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (evenement) => this.traiterEvenement(evenement),
        error: (erreur: unknown) => this.etat.set(construireEtatEchec(erreur)),
        complete: () => this.surFinDeFlux(),
      });
  }

  /** Le flux s'est fermé : normalement après un événement final (`question`, `resultat`,
   * `erreur`), qui a déjà posé l'état. S'il se ferme avant — connexion coupée, serveur arrêté —
   * l'écran restait sur « Dévolu examine le cas… » indéfiniment. */
  private surFinDeFlux(): void {
    const type = this.etat().type;
    if (type === 'ouverture' || type === 'envoi') {
      this.etat.set({
        type: 'echec',
        message: "La conversation s'est interrompue avant de conclure. Réessayez.",
        indisponible: false,
      });
    }
  }

  private traiterEvenement(evenement: EvenementConversation): void {
    switch (evenement.type) {
      case 'session':
        this.sessionId.set(evenement.sessionId);
        break;
      case 'question':
        this.etat.set({ type: 'question', question: evenement.question });
        break;
      case 'resultat':
        this.etat.set({ type: 'resultat', resultat: evenement.resultat });
        break;
      case 'erreur':
        // Un `erreur` SSE se présente en clair, dans le fil — jamais une exception non gérée qui
        // ferait planter l'écran (même discipline que F4 pour un `ProblemeDetail`).
        this.etat.set({ type: 'erreur_flux', erreur: evenement.erreur });
        break;
    }
  }
}
