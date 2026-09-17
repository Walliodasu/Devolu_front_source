# Suivi local du lot F — Front Angular

Le plan complet (justifications, tests, arbitrages) vit dans
`Devolu_back_source/.claude/TODO.md`, section **« F — Front Angular »** — ce fichier n'en est que
le suivi d'exécution côté front, recopié ici le jour où le travail y a démarré (2026-09-16), comme
annoncé dans le plan. Ne pas laisser les deux diverger sur le fond : en cas de doute, le document
backend fait foi.

**Arbitrages tranchés par Wassim (2026-09-16)** : dettes backend payées avant F0 ; Tailwind ;
F0 → F5 enchaînées sans arrêt intermédiaire.

## F0 — Socle Angular et contrat d'API

- [x] `ng new devolu-front --standalone --zoneless --routing --style=tailwind --test-runner=vitest --package-manager=npm --prefix=dv --strict` (scaffoldé dans le dépôt existant, `--skip-git` pour ne pas
      perturber le `.git` déjà initialisé).
- [x] `provideZonelessChangeDetection()` ajouté explicitement (`app.config.ts`) — le squelette
      généré par `--zoneless` ne l'ajoute pas lui-même, constaté en vérifiant le fichier généré.
- [x] `angular-eslint@21` (aligné sur le major du workspace — `ng add angular-eslint` seul installe
      le dernier major et se refuse lui-même si ça ne correspond pas).
- [x] Prettier installé réellement (la config existait dans `package.json` mais pas le paquet) +
      `.prettierignore` pour `openapi.d.ts`.
- [x] `src/app/core/api/openapi.d.ts` — généré (`npm run api:types`), scripts `api:types` et
      `api:types:check` dans `package.json`.
- [x] `src/app/core/api/devolu-api.ts` — `DevolutionApi` : `simuler`, `devolution`, `liquidation`,
      `droits`, `regles`, `abattements`, `bareme`, `article`, tous typés depuis `openapi.d.ts`.
- [x] `src/app/core/api/probleme.interceptor.ts` + `probleme.types.ts` — traduit
      `application/problem+json` en `ProblemeDetail` typé, distingue l'aveu d'ignorance
      (`ConfigurationNonGeree`/`FaitManquant`) du reste.
- [x] `src/app/domain/montant.ts` — type marqué `Montant`.
- [x] `src/environments/` (`environment.ts`/`environment.development.ts`) + `fileReplacements`
      dans `angular.json`.
- [x] `.github/workflows/ci.yml` — `lint-test-build` (lint, format:check, test, build) +
      `contrat-openapi` (checkout des deux dépôts côte à côte, `poe openapi` côté backend,
      `api:types` côté front, `git diff --exit-code`). Suppose les deux dépôts publics.
- [x] Tests réels de `devolu-api.ts` (`HttpTestingController`), `probleme.interceptor.ts` et
      `montant.ts` — 35 tests, `montant.spec.ts` / `probleme.interceptor.spec.ts` /
      `devolu-api.spec.ts`.
- [x] Vérification indépendante de F0 (sous-agent distinct) — verdict global VERT avec une réserve
      documentée (voir le rapport de revue) : la docstring de `montant.ts` affirmait à tort que
      TypeScript rejette `+` entre deux `Montant` — vérifié faux (`npx tsc --strict` isolé),
      docstring corrigée, comportement figé par test. Deux correctifs indépendants trouvés et
      appliqués au passage : `.gitattributes` (fins de ligne LF forcées — sans ça, `npm run
format:check` échoue dès `npm ci` sur un checkout Windows neuf, `core.autocrlf=true` étant
      la valeur par défaut de Git for Windows) ; contrat OpenAPI revérifié en régénérant
      `openapi.d.ts` depuis le vrai `openapi.json` du backend — zéro dérive.

## F1 — Design system « héritage »

- [x] `@theme` Tailwind (`src/styles.css`) : palette ivoire/parchemin, encre, laiton vieilli, vert
      validé, bordeaux alerte ; thème sombre « encre sur nuit » sous
      `@media (prefers-color-scheme: dark)`, mêmes noms de tokens redéfinis — jamais de classe
      `dark:` posée composant par composant.
- [x] Typographie : Fraunces (titrage) + Public Sans (corps), chargées via Google Fonts
      (`index.html`) ; `.dv-chiffres` (`font-variant-numeric: tabular-nums`) sur tout montant.
- [x] Primitifs (`OnPush`, signaux `input()`) : `ui/bouton`, `ui/champ`, `ui/carte`, `ui/tableau`,
      `ui/badge-article`, `ui/mentions-legales`. `Bouton` utilise un sélecteur d'attribut
      (`button[dvBouton]`, augmente le `<button>` natif plutôt que de l'envelopper) — la règle
      ESLint `component-selector` a été étendue pour accepter ce style en plus des éléments.
- [x] `MontantPipe`, `QuotePartPipe` (`ui/`). `MontantPipe` passe la chaîne directement à
      `Intl.NumberFormat.format()` (accepté à l'exécution par ECMA-402, vérifié empiriquement) —
      une assertion de type locale contourne les déclarations TypeScript 5.9, pas encore à jour
      sur ce point.
- [x] Route `/atelier` (paresseuse) rassemblant tous les primitifs.
- [ ] **Vérification visuelle en navigateur réel non effectuée** — aucun outil de navigateur
      disponible dans cette session. Vérifié : build de production, `ng serve` répond 200 sur
      `/atelier`, lint/format/tests verts. Non vérifié : rendu effectif (polices, couleurs,
      contraste réel). À faire avant de considérer F1 pleinement clos.
- [ ] Contraste AA des paires clair/sombre, tests réels des pipes — délégués à un sous-agent.
- [ ] Vérification indépendante de F1.

## F2 — L'annuaire local (D5) ⭐

- [x] `core/annuaire/annuaire.store.ts` — `SignalStore` `@ngrx/signals` (`providedIn: 'root'`) :
      état `{ prenoms: Readonly<Record<string, string>> }`, méthodes `nommer(ref, prenom)`,
      `oublier(ref)`, `oublierTout()`. Hook `onInit` qui charge `sessionStorage['devolu.annuaire']`
      puis un `effect()` qui persiste chaque changement d'état — lecture et écriture toutes deux
      protégées par `try/catch` avec repli silencieux sur un annuaire vide (lecture) ou mémoire
      seule (écriture), vérifié en simulant un `Storage.prototype.getItem`/`setItem` qui lève.
      N'écrit jamais dans `localStorage` (vérifié explicitement).
- [x] `core/annuaire/ref.factory.ts` — `REF_PATTERN = /^[a-z][a-z0-9_]*$/`, `PrefixeRef` (six
      valeurs : `p`, `bien`, `don`, `legs`, `contrat`, `prime`), `nouvelleRef(prefixe)` (compteur
      par préfixe, indépendant d'un préfixe à l'autre, jamais dérivé d'un prénom),
      `reinitialiserCompteursRef()` réservé aux tests. Motif revérifié identique, caractère pour
      caractère, au `REF_PATTERN` backend (`Devolu_back_source/src/devolu/domain/values.py`) au
      2026-09-16 : aucune dérive constatée.
- [x] `core/annuaire/nom.pipe.ts` (`dvNom`, `pure: false`) : `ref` → prénom à l'affichage
      seulement, repli sur la `ref` brute si absente. L'impureté a été prouvée load-bearing, pas
      cargo-cultée : un test bascule temporairement `pure: true` et constate que les deux tests de
      réactivité échouent alors précisément comme prévu, avant de revenir à `pure: false`.
- [x] Test-clé : `annuaire-aucune-fuite.spec.ts` — peuple l'annuaire avec de vrais prénoms
      (« Jean-Baptiste », « Élisabeth »), appelle les 4 routes POST de `DevolutionApi` (`simuler`,
      `devolution`, `liquidation`, `droits`) avec une requête `SimulationRequest` construite
      uniquement à partir de `ref`, capture la requête réellement émise via
      `HttpTestingController`, et affirme que ni le corps JSON sérialisé ni l'URL ne contiennent
      aucun prénom de l'annuaire. Vérifié non tautologique deux fois : un test compagnon prouve que
      la même fonction de détection repère bien un prénom injecté dans un corps corrompu ; une
      mutation manuelle du corps de la requête réelle (ajout de `note_debug: 'Jean-Baptiste'`,
      retirée aussitôt après) a fait échouer les 5 tests concernés comme attendu.
- [x] 41 tests ajoutés (75 au total avec F0/F1) : `ref.factory.spec.ts` (16),
      `annuaire.store.spec.ts` (15), `nom.pipe.spec.ts` (4), `annuaire-aucune-fuite.spec.ts` (6).
      `npm run format`, `npx ng lint`, `npm test -- --watch=false` et `npx ng build` tous verts.
- [x] Vérification indépendante de F2 (sous-agent distinct) — verdict JAUNE → VERT après
      correctif : le test-clé `annuaire-aucune-fuite.spec.ts` n'inspectait jamais les en-têtes
      HTTP de la requête capturée, alors que sa propre docstring le promettait. Prouvé par un
      scénario jetable (en-tête `X-Debug-Fuite` contenant un prénom sur `simuler()`) : la suite
      restait verte malgré la fuite. Corrigé en ajoutant les en-têtes à la chaîne sérialisée
      inspectée ; le même scénario jetable fait maintenant échouer le test, puis repasse au vert
      une fois retiré. Aucune fuite réelle dans le code applicatif livré — uniquement un angle
      mort dans le filet de test. Écart mineur documenté sans impact D5 : `ref.factory.spec.ts`
      teste un tirage par préfixe (6 au total) plutôt que les « 1000 tirages » évoqués par le
      plan — risque nul par construction (`${prefixe}${entier}` satisfait `REF_PATTERN` pour les
      6 préfixes déclarés), non corrigé volontairement. `NomPipe` lit `prenoms()[ref]` directement
      sur le signal d'état plutôt que via un accesseur `prenom(ref): Signal<string>` distinct
      évoqué par le plan — choix défendable, sans impact sur la garantie D5, signalé pour mémoire.

## F3 — Saisie du cas et arbre familial

**Refondu le 2026-09-17** après un retour de Wassim sur le rendu réel en navigateur (« très moche
et peu intuitif »). La version précédente transcrivait `SimulationRequest` champ par champ : on
ajoutait des « personnes », puis on construisait séparément des « liens familiaux » dans trois
rubriques FILIATION / CONJOINTS / PACS, chacune avec une paire de menus déroulants. Ce qui suit
décrit le parcours actuel ; l'ancien n'existe plus (`lien-form/` et `personne-form/` supprimés).

- [x] `features/cas/cas.store.ts` — deux niveaux d'API qui cohabitent délibérément : les
      **primitives structurelles** (`ajouterPersonne`, `ajouterLienEnfant`, `majBien`…), qui collent
      au schéma et servent aux fixtures et aux tests ; et les **gestes du parcours**
      (`ajouterEnfant`, `definirSituationConjugale`, `ajouterDescendant`…), qui parlent famille et
      composent les primitives. L'écran n'utilise que les seconds : « ajouter un enfant » est _un_
      geste, jamais « créer une personne » puis « créer un lien ».
- [x] **`option_conjoint` rendu honnête à la source.** L'état porte désormais `null` = « l'utilisateur
      n'a pas répondu », distinct de `'sans_objet'` = « la question ne se pose pas ». Ce qui part à
      l'API quand la question se pose sans réponse est `'non_exercee'` et **jamais** `'sans_objet'` :
      vérifié dans `r1_devolution.py`, le backend traite `'sans_objet'` _exactement_ comme
      `'quart_pp'`, donc l'ancien défaut tranchait une option juridique en silence — ce que
      `CLAUDE.md` interdit. `'non_exercee'` fait au contraire renvoyer les deux branches (décision
      D7). Le remappage de `features/conversation/requeteConversation()` devient inoffensif au lieu
      d'être indispensable : aucun double emploi, les deux traitent le même défaut, ici à la source
      et là en dernier recours.
- [x] **La question de l'article 757 n'est posée que quand elle existe** : conjoint _marié_
      survivant **et** tous les enfants issus des deux époux. Aligné sur
      `r1_devolution.py::_tous_enfants_communs` (à défaut, art. 757 al. 2 : le quart en pleine
      propriété, sans choix). C'est une règle d'_affichage_ — poser ou non la question — jamais un
      calcul : rien côté front ne décide d'une dévolution.
- [x] **Le bel-enfant est exprimable** (cas de référence 12) : chaque enfant porte « des deux / du
      défunt seulement / du conjoint seulement » dès qu'un conjoint existe. Sans cette distinction
      le cas 12 était littéralement impossible à saisir dans l'ancienne interface.
- [x] **La représentation est visible dès la saisie** : une bascule « décédé(e) avant le défunt »
      déplie les enfants de l'enfant, à n'importe quelle profondeur
      (`CasStore.lignesRepresentation`, aplatie plutôt que rendue récursivement pour que l'ordre du
      DOM suive l'ordre visuel, donc l'ordre de tabulation). Retirer un enfant prédécédé emporte
      toute sa descendance, jamais des orphelins encore transmis à l'API.
- [x] Parcours en cinq sections numérotées (`dv-section`) : la personne décédée, son conjoint, ses
      enfants, le patrimoine, ce qui avait déjà été transmis (replié par défaut).
- [x] **Le jargon a disparu de l'écran** : `as_of` s'appelle « date du décès » (c'est bien ce qu'il
      désigne — il sélectionne la version du droit applicable, ADR-009) ; plus aucune `ref` opaque
      n'est affichée nulle part (`PrenomPipe`, qui retombe sur « Personne sans prénom » là où
      `dvNom` retombait sur `p3`), verrouillé par un test qui échoue sur toute occurrence de
      `/p\d+/` dans le DOM rendu.
- [x] **L'arbre est visible pendant la saisie**, en panneau latéral collant sur grand écran, et se
      met à jour à la frappe — au lieu d'une carte vide en bas de page. `arbre.layout.ts` n'a pas
      été touché (deux correctifs de bugs réels y vivent, dont une garde anti-cycle).
- [x] **Chaque sommet porte ses détails, pas seulement sa position** (retour de Wassim : « le signe
      de croix a disparu », « chaque détail important d'une personne doit être représenté au
      niveau de son sommet ») : signe **†** pour toute personne décédée (le défunt comme un parent
      prédécédé dont la souche hérite par représentation) ; remplissage distinct réservé au seul
      défunt (`fill-bordeaux-alerte`) pour qu'il reste l'unique repère « alerte » de l'arbre — un
      parent prédécédé porte † sur un remplissage neutre (`fill-encre-douce`), jamais la couleur du
      défunt ; anneau (`stroke-laiton-fort`) autour du conjoint ; badge **H** pour le handicap.
      Chaque détail est doublé d'un `<title>` par sommet (info-bulle native + lecteurs d'écran :
      « Claire — vivant(e), conjoint du défunt ») et une légende sous le graphe explique les quatre
      symboles — jamais une couleur seule censée porter un sens que rien d'autre ne confirme.
      8 tests (`arbre-familial.spec.ts`) : défunt vs parent prédécédé (la distinction qui compte,
      vérifiée explicitement dans les deux sens), badge handicap présent/absent, anneau du conjoint
      présent/absent, contenu du `<title>`, légende. 201 tests au total (193 → 201).
- [x] **« Charger un cas d'exemple »** : les neuf cas de référence, chargés dans le formulaire _et_
      dans l'annuaire, en un clic (`fixtures/exemples.ts`). Ils existaient en fixtures de test
      depuis F3 mais rien ne les appelait. Pour une démonstration c'est le meilleur rapport
      valeur/effort du lot.
- [x] **L'appel à l'action est explicite** : « Calculer les droits » en fin de parcours, désactivé
      tant que le cas est incomplet **avec la liste de ce qui manque en français**. Il passe par
      `features/resultat/demande-calcul.ts`, un relais qui se consomme : `Resultat` ne déclenche
      toujours **jamais** de calcul sur simple activation de route (garantie F4 intacte), il
      poursuit seulement une demande explicite née d'un clic.
- [x] 192 tests au total (169 → 192). `cas.parcours.spec.ts` verrouille les règles juridiques
      d'affichage (art. 757, bel-enfant, représentation sur deux niveaux, `option_conjoint`) ;
      `cas.spec.ts` rend les neuf exemples dans le composant réel — ce qui exerce aussi
      `bien-form` et `transfert-form`, invisibles tant qu'aucun bien ni donation n'existe.
- [ ] **Vérification visuelle en navigateur réel non effectuée** — aucun outil de navigateur dans
      cette session. Le rendu, l'équilibre des sections, le panneau latéral collant et la
      lisibilité de l'arbre restent à juger à l'œil. C'est précisément ce qui a manqué la première
      fois : la page blanche sur `/` comme la laideur du formulaire ont traversé un build, un lint
      et 142 tests verts sans être vues.
- [ ] Vérification indépendante de la refonte (sous-agent distinct) pas encore faite — les deux
      tentatives ont été coupées par la limite de session du compte, pas par le travail.

## F4 — Résultat et sous-graphe de preuve (UC-04) ⭐

- [x] `features/resultat/resultat.ts` — machine à états signal (`attente`/`chargement`/`succes`/
      `echec`), déclenchée par un bouton « Calculer » explicite (jamais automatique à l'entrée sur
      la route — `CasStore.requete()` peut représenter un cas encore incomplet pendant la saisie,
      un déclenchement implicite multiplierait les 422 pour rien). Injecte `CasStore` (F3) et
      `DevolutionApi` sans dupliquer d'état. Affiche droits par héritier, masse civile, assiette
      fiscale, total, **toutes** les variantes de dévolution (pas seulement la première). Un
      `avertissement` non nul est rendu en `role="alert"`, jamais masqué (testé). Un
      `ProblemeDetail` « aveu d'ignorance » (`estAveuDIgnorance`) est présenté comme une
      explication honnête du produit, jamais comme une panne générique (testé, distinct du cas
      d'erreur générique).
- [x] `features/resultat/preuve/montant-preuve.ts` (`<dv-montant-preuve>`) — **seul composant
      autorisé à utiliser `MontantPipe`** dans `features/resultat/` : montant replié par défaut,
      déplié au clic sur ses `LigneCalcul` (libellé, opération, détail, `BadgeArticle` avec lien
      Légifrance si `url_source`).
- [x] Bandeau permanent (`MentionsLegales`, `millesime_referentiel` + `mentions_legales.texte`).
- [x] **Test structurel « aucun montant sans preuve »** (`aucun-montant-sans-preuve.spec.ts`) —
      un vrai test DOM (`TreeWalker` sur le rendu réel), pas un grep du texte source des gabarits
      (essayé d'abord avec `node:fs`, abandonné : `tsconfig.spec.json` ne référence pas les types
      Node, volontairement absents des dépendances) : cherche tout texte contenant « € » dont
      l'élément parent n'est pas descendant d'un `<dv-montant-preuve>` — détecterait un
      contournement par n'importe quel autre mécanisme, pas seulement `dvMontant` posé à la main.
      Non tautologique : un test compagnon prouve que la détection n'est pas vide sur le rendu
      réel.
- [x] **Scénario requis par le plan** : fixture `resultat.fixture.ts` hand-mappée depuis
      `Devolu_back_source/eval/cases/01-socle.json` (`attendu`) vers `SimulationResponse` — les
      noms de champs diffèrent (`total_droits` → `fiscalite.total`, `droits_par_heritier` →
      `fiscalite.par_heritier`) et ont été traduits à la main. Le rendu affiche **31 388,70 €**
      (total) et **0,00 €** pour claire (exonération conjoint, CGI art. 796-0 bis), vérifié par
      des assertions DOM ciblées sur le bon widget (pas un `toContain` global — deux bugs de test
      trouvés et corrigés en écrivant ce scénario : un `toContain('0,00 €')` passait pour la
      mauvaise raison, sous-chaîne de « 125 000,00 € » ; un `querySelectorAll` non scopé matchait
      la ligne « claire » du tableau de dévolution civile avant celle du tableau de fiscalité).
- [x] 113 tests au total (104 → 113). `npm run format`, `npx ng lint`, `npm test -- --watch=false`
      et `npx ng build` tous verts. Route `/resultat` ajoutée (`app.routes.ts`).
- [ ] **Portée volontairement réduite** : pas d'arbre dépliable multi-niveaux pour les
      `LigneCalcul` (`LigneCalculOut` est un type plat côté API, rien à approfondir) ; pas de
      polish visuel au-delà du design system existant (relève de F6, hors périmètre initial).
- [ ] **Vérification visuelle en navigateur réel non effectuée** — même réserve que F1/F3.
- [x] Vérification indépendante de F4 (sous-agent distinct) — verdict JAUNE → VERT après un
      correctif réel : `calculer()` n'avait aucune garde de réentrance, seul le `[disabled]` du
      bouton (lié à `enChargement()`) protégeait contre un second appel — or en zoneless, le rendu
      DOM qui reflète l'écriture d'un signal est toujours asynchrone, il ne la précède jamais. Deux
      clics synchrones avant tout re-rendu déclenchaient donc 2 requêtes `/v1/simulation`
      simultanées ; si la réponse la plus récente arrivait en second, elle gagnait quand même — un
      résultat obsolète pouvait s'afficher sans aucun signal à l'utilisateur. Prouvé par un
      scénario permanent (`double-submit.spec.ts`) avant/après correctif. Corrigé par un retour
      anticipé si `etat().type === 'chargement'` — indépendant du timing du rendu DOM. Le mécanisme
      de preuve central a résisté à un test d'intrusion (montant jeté hors de
      `<dv-montant-preuve>` dans `resultat.html`, retiré aussitôt) : le test structurel l'a bien
      détecté. Limite théorique documentée sans exploitation réelle dans le code livré : le
      `TreeWalker` ne parcourt que `NodeFilter.SHOW_TEXT`, un montant posé en `[title]`/
      `[attr.aria-label]` y échapperait — aucun montant n'est aujourd'hui rendu ainsi (grep
      vérifié). 114 tests (113 → 114).

## F5 — Conversation LangGraph en SSE

- [x] `src/app/core/api/sse-conversation.ts` — `AnalyseurSse` : découpe un flux SSE brut
      (`event: <nom>\ndata: <json>\n\n`, format exact de `_evenement()` côté backend) en
      événements complets ; `TextDecoder({ stream: true })` + tampon texte pour tolérer un
      fractionnement réseau arbitraire, y compris au milieu d'un caractère UTF-8 multi-octets.
      `ConversationApi` (`ouvrir`/`repondre`) : **seule exception documentée du dépôt à « aucun
      fetch brut »** (`EventSource` ne fait que du GET, nos deux routes sont en POST) — `fetch()` +
      `ReadableStreamDefaultReader` dans un `Observable` RxJS maison, `AbortController` coupé au
      désabonnement. `EvenementConversation` (union discriminée `session`/`question`/`resultat`/
      `erreur`) écrite à la main : le nom d'événement SSE n'existe dans aucun schéma JSON —
      `openapi.d.ts` ne peut exposer qu'un `oneOf` sans discriminant pour une route
      `StreamingResponse`, limite documentée symétriquement côté backend (`main.py`, commentaire
      sur `_CHEMINS_SSE`).
- [x] Dette backend « contrat SSE hors OpenAPI » déjà payée avant cette phase (commit backend du
      2026-09-16) — vérifié directement dans `openapi.d.ts` : `EvenementSession`, `QuestionOut`,
      `ResultatConversation`, `EvenementErreur` existent bien dans `components.schemas`, réutilisés
      tels quels. Seul le discriminant d'événement est écrit à la main (structurellement
      impossible à générer, voir ci-dessus) — aucun schéma de données retapé.
- [x] **Parsing testé sous fractionnement réseau arbitraire** (`sse-conversation.spec.ts`, 11
      tests) — le même flux logique à deux événements (`session` puis `question`, ce dernier
      contenant « élicitation » pour garantir un caractère multi-octets sur le trajet) rejoué sous :
      un seul chunk ; 1 octet à la fois ; blocs de 3 octets ; coupé pile au milieu du « é »
      d'« élicitation » ; coupé exactement sur la frontière `\n\n` ; coupé un octet avant `\n\n` ;
      coupé un octet après `\n\n` ; un flux tronqué sans le `\n\n` final (récupéré par
      `terminer()`) ; un chunk vide ; un commentaire SSE (`:heartbeat`) ignoré sans lever. Résultat
      parsé strictement identique dans tous les cas.
- [x] `ConversationApi` testé indépendamment de l'UI (`conversation-api.spec.ts`, 8 tests, `fetch`
      simulé — `HttpTestingController` ne s'applique pas à un client qui ne passe pas par
      `HttpClient`) : corps JSON envoyé correct sur `ouvrir`/`repondre`, boucle question→question
      avant un résultat, un `erreur` en fin de flux est une valeur normale émise par l'observable
      (jamais un throw), un 404 `problem+json` sur `/repondre` rejette avec le `ProblemeDetail`
      typé exact (jamais une erreur générique), un 502 HTML ou une panne réseau rejettent
      proprement, le désabonnement avant résolution de `fetch()` appelle bien
      `AbortController.abort()`.
- [x] `features/conversation/conversation.ts` — machine à états signal (même principe que
      `resultat.ts`, F4) : `attente`/`ouverture`/`question`/`envoi`/`resultat`/`erreur_flux`/
      `session_expiree`/`echec`. Consomme `CasStore.requete()` (F3) directement — vérifié que
      `SimulationRequest` est structurellement compatible avec `ConversationRequest` (mêmes champs ;
      seule `option_conjoint` diffère, requis côté `SimulationRequest` et optionnel/nullable côté
      `ConversationRequest` — un champ requis satisfait toujours un champ optionnel). Fil affiché en
      historique question/réponse ; `avertissements` **jamais masqués** (même discipline que F4) ;
      un `erreur` SSE rendu en clair (« ce n'est pas une panne »), jamais une exception qui casse
      l'écran ; une session expirée (404 sur `/repondre`) présentée distinctement (« Session
      expirée » + bouton Redémarrer), jamais comme une panne générique. Zoneless : chaque événement
      reçu écrit un signal (`etat.set`/`historique.update`), jamais de `NgZone`/
      `ChangeDetectorRef` — choix documenté dans la docstring de `ConversationApi`.
- [x] 4 tests de bout en bout sur le composant (`conversation.spec.ts`, `fetch` simulé) : fil
      complet question de l'élicitor → réponse envoyée → résultat affiché avec son avertissement
      non masqué ; un `erreur` en cours de fil rendu en clair ; une session expirée présentée
      distinctement (jamais « erreur inattendue » dans le texte affiché).
- [x] Route `/conversation` ajoutée (`app.routes.ts`, paresseuse, même style que `/cas`/`/resultat`).
- [x] 137 tests au total (114 → 137, +23). `npm run format`, `npx ng lint`,
      `npm test -- --watch=false` et `npx ng build` tous verts.
- [ ] **Écart réel trouvé et documenté, non corrigé côté front (hors périmètre de cette phase)** :
      `ResultatConversation` (`openapi.d.ts`) ne porte ni `mentions_legales` ni
      `millesime_referentiel`, à la différence de `SimulationResponse`/`DroitsResponse` — la
      convention F0 « affichés sur tout écran de résultat » ne peut donc pas être honorée sur
      `/conversation` telle quelle : rien à afficher qui ne soit pas présent dans la réponse.
      Documenté dans la docstring de `Conversation`. Signalé plutôt que corrigé : le schéma est une
      décision backend, hors du périmètre de cette phase front.
- [ ] **Portée volontairement réduite** : pas de reconnexion/retry automatique sur un flux SSE
      coupé en cours de route (`ConversationApi` remonte l'erreur telle quelle à l'observateur,
      l'utilisateur redémarre manuellement) — ni implémenté ni testé, à traiter si le produit en a
      besoin au-delà du POC.
- [ ] **Vérification visuelle en navigateur réel non effectuée** — même réserve que F1/F3/F4.
- [x] Vérification indépendante de F5 (sous-agent distinct) — verdict VERT avec un bug réel trouvé
      et corrigé. `AnalyseurSse` a résisté à 4 scénarios adversariaux indépendants construits par le
      vérificateur (trois événements dans un seul chunk, événement complet suivi sans séparateur du
      début d'un second, un `detail` JSON contenant un `\n\n` échappé — jamais confondu avec la
      vraie frontière `\n\n`, deux octets `0x0A`, parce que `json.dumps` ne peut structurellement
      pas émettre un `0x0A` brut dans une chaîne JSON — et un flux réellement vide) : aucun gap
      trouvé, les 4 conservés en régression permanente (11 → 15 tests du parseur). Le vrai bug est
      ailleurs : `conversation.ts::demarrer()` transmettait `CasStore.requete()` tel quel à
      `ConversationApi.ouvrir()`, en s'appuyant sur la seule compatibilité structurelle. Or
      `CasStore` initialise `optionConjoint` à `'sans_objet'` (`ETAT_INITIAL`), indiscernable côté
      store entre « choisi sciemment » et « jamais touché » — alors que le backend distingue
      radicalement `None` (inconnu, à élicitier) de `'sans_objet'` (connu, jamais réélicité,
      `agents/nodes/elicitor.py::elicitor`). Conséquence réelle : tout cas où l'utilisateur
      n'avait pas touché ce menu, y compris un cas avec un conjoint réellement survivant éligible
      à choisir entre 1/4 pleine propriété/usufruit total/non-exercice, voyait la question
      silencieusement jamais posée — une approximation d'une configuration juridique, exactement ce
      que `CLAUDE.md` interdit. Prouvé par un test écrit avant le correctif (échouait :
      `'sans_objet'` reçu au lieu de `null`). Corrigé par `requeteConversation()`, qui remappe
      `'sans_objet'` → `null` avant l'appel à `ouvrir()` — sans risque dans l'autre sens,
      l'élicitor ne posant la question que si `resoudre_devolution` trouve plusieurs variantes.
      142 tests au total (137 → 142).
