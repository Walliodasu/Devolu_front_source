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

- [x] `features/cas/cas.store.ts` — `SignalStore` `@ngrx/signals`, `providedIn: 'root'`, état
      typé sur les schémas d'`openapi.d.ts` (`cas.types.ts`) — jamais un `FormGroup`
      (`ReactiveFormsModule`), conformément au plan (« formulaire en signaux »). Computed
      `requete(): SimulationRequest` assemble l'état courant en une seule fonction de
      sérialisation. `retirerPersonne(ref)` purge en cascade toute trace de la `ref` disparue
      (liens, biens, donations, legs, contrats, défunt) — une référence pendante est donc
      structurellement impossible, jamais seulement validée a posteriori. `definirDefunt(ref)`
      passe systématiquement `vivant: false` (contradiction structurelle sinon, pas une règle de
      calcul). **Aucun prénom dans cet état** : `personne-form.ts` écrit le prénom exclusivement
      dans `AnnuaireStore` (décision D5), jamais dans `CasStore`.
- [x] `features/cas/{personne-form,lien-form,bien-form,transfert-form}/` — sous-composants
      `OnPush`/signaux pour personnes (+ démembrement optionnel sur les biens), liens
      enfant/conjoint/pacs, donations/legs/contrats+primes. Chaque sélecteur de `ref` n'énumère
      que `cas.personnes()` — aucune saisie libre de référence possible.
- [x] `features/cas/arbre/arbre-familial.ts` + `arbre.layout.ts` — SVG rendu entièrement par
      Angular (`@for` sur des nœuds déjà positionnés), `d3-hierarchy` (`hierarchy()` + `tree()`)
      utilisé uniquement pour calculer des coordonnées, jamais pour toucher le DOM
      (`d3-selection` absent du dépôt). Une racine synthétique donne à `d3-hierarchy` l'origine
      unique qu'il exige ; un conjoint sans parent connu est rattaché au même `parentId` que son
      époux/partenaire par une propagation à point fixe, pour apparaître au même niveau plutôt
      qu'à la racine. Testé sur les cas 03 (une souche) et 04 (deux niveaux) : la représentation
      d'un enfant prédécédé place bien ses propres enfants à un niveau strictement inférieur.
- [x] `features/cas/fixtures/` — les 9 cas de référence (`Devolu_back_source/eval/cases/*.json`)
      copiés tels quels sous `fixtures/cas/`, plus `transformer.ts`. **Transformation vérifiée
      directement contre le code Python source**
      (`Devolu_back_source/tests/integration/test_simulation_endpoint.py::_entree_brute`, lu le
      2026-09-16), pas contre une paraphrase : `age_a_la_reference` est **supprimé** sur chaque
      personne (il ne devient jamais `date_naissance` — un résumé antérieur de ce document
      l'affirmait à tort, corrigé ici) ; `age_usufruitier_a_la_reference` est **renommé**
      `age_usufruitier` dans un `demembrement`. 13 tests, dont un paramétré sur les 9 cas qui
      vérifie qu'aucune `ref` citée (liens, donations, legs, contrats, bénéficiaires) ne pointe
      vers une personne absente.
- [x] 102 tests au total (27 nouveaux : 13 transform + 6 layout + 8 store). `npm run format`,
      `npx ng lint`, `npm test -- --watch=false` et `npx ng build` tous verts. Route `/cas`
      ajoutée (`app.routes.ts`), fumée vérifiée via `ng serve` + `curl` (200 sur `/cas` et
      `/atelier`).
- [ ] **Vérification visuelle en navigateur réel non effectuée** — même réserve que F1 : aucun
      outil de navigateur disponible dans cette session. L'arbre SVG n'a jamais été vu rendu par
      un œil humain ; la disposition (`nodeSize`, superposition des libellés sur un cas à
      beaucoup de personnes) mérite un vrai contrôle visuel avant mise en avant du produit.
- [ ] **Portée volontairement réduite, à documenter pour la suite** : pas de repositionnement
      manuel des nœuds de l'arbre (glisser-déposer), pas de bouton « charger un exemple » branché
      dans l'UI sur les fixtures (la méthode `CasStore.chargerRequete()` existe et est testée,
      mais rien dans `cas.html` ne l'appelle encore), pas de bouton de soumission vers l'API — F4
      n'existe pas encore, `CasStore.requete()` est le point d'intégration prévu pour lui.
- [x] Vérification indépendante de F3 (sous-agent distinct) — verdict JAUNE → VERT après deux
      correctifs réels, aucun ne touche D5 : 1. `CasStore.purgerRef` effaçait un `Bien` entier quand la personne retirée n'était que le
      **tiers** de son démembrement (`demembrement.tiers_ref`), pas son propriétaire — un bien
      de p1 nu-propriétaire disparaissait à tort si on retirait p2 usufruitier tiers. Prouvé par
      un scénario jetable (bien de p1 démembré avec p2 tiers, `retirerPersonne(p2)` faisait
      disparaître le bien). Corrigé : seul `proprietaire` fait disparaître le bien ; en tiers
      disparu, seul `demembrement` repasse à `null`, le bien reste. Test permanent ajouté. 2. `arbre.layout.ts` perdait silencieusement deux personnes (aucune erreur, aucun
      avertissement) sur une saisie incohérente mais non rejetée par `lien-form.ts` : une
      personne déclarée à la fois conjointe ET enfant de son propre conjoint faisait boucler la
      propagation à point fixe vers `parentId === sa propre ref`, détachant les deux personnes
      de la racine synthétique. La boucle elle-même termine toujours (pas de blocage) — le
      défaut est une perte de données silencieuse. Corrigé par une garde d'une ligne refusant
      toute propagation circulaire. Test permanent ajouté.
      104 tests au total (102 → 104). D5, la cascade `purgerRef` sur le reste du schéma, l'absence
      de `d3-selection`, et la transformation `transformer.ts` (revérifiée une seconde fois
      directement contre `_entree_brute`) confirmés conformes sans correctif nécessaire.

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
