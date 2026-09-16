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
- [ ] Tests réels de `devolu-api.ts` (`HttpTestingController`), `probleme.interceptor.ts` et
      `montant.ts` — délégués à un sous-agent indépendant (en cours).
- [ ] Vérification indépendante de F0 (sous-agent distinct) avant de considérer F0 terminé.

## F1 — Design system « héritage »

- [ ] `@theme` Tailwind (palette ivoire/parchemin, laiton vieilli, vert sombre, bordeaux sourd ;
      thème sombre « encre sur nuit »).
- [ ] Typographie (serif de titrage + sans humaniste), `tabular-nums` sur les montants.
- [ ] Primitifs `dv-*` (`OnPush`, signaux).
- [ ] `MontantPipe`, `QuotePartPipe`.
- [ ] Route `/atelier`.

## F2 — L'annuaire local (D5) ⭐

- [ ] `core/annuaire/annuaire.store.ts` (`SignalStore`, `sessionStorage`).
- [ ] `core/annuaire/ref.factory.ts` (`REF_PATTERN`).
- [ ] `core/annuaire/nom.pipe.ts`.
- [ ] Test-clé : aucune requête sortante ne doit jamais contenir un prénom de l'annuaire.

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
