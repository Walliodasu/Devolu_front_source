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

- [ ] Formulaire en signaux typé sur `SimulationRequest`.
- [ ] Arbre familial SVG (`d3-hierarchy` pour le layout seul).
- [ ] Les 9 cas de référence comme fixtures (transformation `age_a_la_reference` →
      `date_naissance` / `age_usufruitier_a_la_reference` → `age_usufruitier`).

## F4 — Résultat et sous-graphe de preuve (UC-04) ⭐

- [ ] Écran résultat (droits, masse civile, assiette fiscale, avertissement jamais masqué).
- [ ] Chaque montant cliquable déplie ses `LigneCalcul`.
- [ ] Bandeau `millesime_referentiel` + `mentions_legales`.

## F5 — Conversation LangGraph en SSE

- [ ] Client `fetch` + `ReadableStream` (`EventSource` inutilisable, nos routes sont en POST).
- [ ] Parsing testé sur un flux fractionné arbitrairement.
- [ ] Fil de conversation (question → réponse → reprise → résultat/erreur).
