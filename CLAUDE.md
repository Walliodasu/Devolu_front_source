# Dévolu — Front

Interface Angular du simulateur de transmission patrimoniale Dévolu. Ce fichier fixe les
conventions du dépôt pour que chaque session parte du même point. Le plan détaillé, phase par
phase (lot **F**, F0 à F5), vit dans `Devolu_back_source/.claude/TODO.md` — c'est le document de
plan canonique du projet, partagé entre les deux dépôts ; ce fichier-ci ne fait que résumer ce qui
doit rester stable d'une session à l'autre côté front.

## Ce que ce dépôt promet, et qui contraint tout le reste

- **Aucun prénom, alias ou identité ne quitte ce navigateur** (décision D5/ADR-005, côté backend).
  La table `ref → prénom` vit exclusivement dans `core/annuaire/annuaire.store.ts`
  (`sessionStorage`), jamais envoyée à l'API. Toute requête sortante ne contient que des `ref`
  opaques (`^[a-z][a-z0-9_]*$`), des montants et des codes d'article.
- **Le front ne calcule rien.** Zéro arithmétique métier côté client — le calcul est déterministe,
  serveur, tracé jusqu'à l'article de loi qui le fonde (voir `LigneCalcul` côté backend). Un total
  recalculé pour l'affichage trahirait la thèse du projet.
- **Chaque montant est une chaîne du premier au dernier pixel.** `Decimal` sérialise en chaîne
  JSON exacte côté backend ; convertir en `number` perdrait la précision en silence. Type marqué
  `Montant` (`src/app/domain/montant.ts`) : une addition entre deux `Montant` est une **erreur de
  compilation**, jamais une revue de code à faire. Les quotes-parts sont des fractions textuelles
  (`"3/8"`, jamais `0.375` — décision D4).
- **Le contrat d'API est `openapi.d.ts`, généré, jamais édité à la main.** `npm run api:types`
  (voir `package.json`) le régénère depuis `../Devolu_back_source/openapi.json` — les deux dépôts
  doivent être des répertoires frères sur disque. `npm run api:types:check` échoue si le résultat
  diffère de ce qui est commité : c'est le miroir front de
  `tests/contract/test_openapi_stable.py` côté backend (ADR-011).

## Outillage

| Outil                | Rôle                                                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angular CLI 21       | `--standalone` (défaut), zoneless (`provideZonelessChangeDetection()`, ajouté explicitement en F0 — le squelette généré par `--zoneless` ne l'ajoute pas lui-même), signaux (`input()`/`output()`), pas de NgModule.        |
| Vitest               | Test runner (`ng test`, jamais `npx vitest` directement — le builder Angular configure l'environnement jsdom/TestBed que vitest seul n'a pas).                                                                              |
| Tailwind v4          | `@theme` dans `src/styles.css`, pas de `tailwind.config.js` séparé.                                                                                                                                                         |
| `angular-eslint`     | `ng lint`. Version alignée sur le major Angular du workspace (21, jamais `ng add angular-eslint` sans le tag de version — la commande installe le dernier major par défaut et le refuse elle-même si ça ne correspond pas). |
| Prettier             | `npm run format` / `format:check`. `openapi.d.ts` est exclu (`.prettierignore`) — généré, jamais reformaté à la main.                                                                                                       |
| `openapi-typescript` | Seule source des types d'API (ADR-011) — jamais un type retapé à la main.                                                                                                                                                   |
| `@ngrx/signals`      | `SignalStore` de l'annuaire local (décision D5) — nommé explicitement par l'ADR, pas un choix libre.                                                                                                                        |
| `d3-hierarchy`       | Layout de l'arbre familial (F3) — calcul de positions seulement, jamais de manipulation du DOM par d3 : Angular reste propriétaire du rendu.                                                                                |

Commandes courantes : `npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`,
`npm run api:types`.

## Conventions de code

- **Français dans le domaine métier**, comme le backend : noms de fichiers, classes, fonctions qui
  touchent au droit ou à l'affichage d'un cas restent en français. L'infrastructure générique
  (config Angular, noms de builders) reste dans son vocabulaire standard.
- **Arborescence** : `core/` (singletons transverses — API, annuaire, intercepteurs), `domain/`
  (types dérivés du contrat OpenAPI, jamais de logique métier dupliquée du backend), `features/`
  (une feature = une route paresseuse), `ui/` (design system présentationnel pur, ne dépend jamais
  de `features/`).
- **`ChangeDetectionStrategy.OnPush`** partout, signaux (`input()`/`output()`/`computed()`) plutôt
  que `@Input()`/`@Output()` décorateurs ou `EventEmitter` nu.
- **Aucun `fetch` brut.** Tout appel API passe par `HttpClient` (`core/api/devolu-api.ts`), pour
  que `core/api/probleme.interceptor.ts` (erreurs RFC 9457) et les futurs tests
  (`HttpTestingController`) s'appliquent uniformément. Exception assumée : `POST /v1/conversation`
  (SSE) — `EventSource` ne fait que du GET, un client `fetch`+`ReadableStream` maison est
  nécessaire (F5), documenté comme tel à l'endroit où il vit.
- **Tout corps POST porte son empreinte SHA-256 en production** (`core/api/empreinte-corps.ts`) :
  CloudFront l'exige pour signer l'appel vers Lambda. L'intercepteur s'en charge pour `HttpClient` ;
  un nouvel appel `fetch` doit l'ajouter lui-même, sinon il échoue en 403 sur AWS seulement.
- **Chaque montant affiché porte sa provenance** (`LigneCalcul` → `article` → `article_version` →
  `url_source`). Un chiffre sans provenance ne s'affiche pas.

## Où trouver quoi

- `Devolu_back_source/.claude/TODO.md`, section **« F — Front Angular »** — le plan complet,
  étape par étape (F0 à F5), avec les dettes backend payées et les arbitrages tranchés.
- `Devolu_back_source/docs/adr/` — les décisions structurantes du projet (ADR-005, ADR-011 en
  particulier concernent directement ce dépôt).
- `src/app/core/api/openapi.d.ts` — généré, jamais édité (voir ci-dessus).

## Ne pas faire

- Ne jamais ajouter de champ `alias`/`prenom` à un type envoyé à l'API, même temporairement pour
  déboguer.
- Ne jamais convertir un montant en `number` pour l'affichage ou un calcul intermédiaire.
- Ne jamais éditer `src/app/core/api/openapi.d.ts` à la main — régénérer via `npm run api:types`.
- Ne pas dupliquer une règle de calcul déjà côté backend, même une validation qui semble triviale
  (un abattement, un seuil de barème) : le front valide des _formes_ (un `ref` bien formé, un champ
  requis présent), jamais des _montants_.
