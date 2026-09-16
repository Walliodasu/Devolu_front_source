# Dévolu — Front

Interface Angular du simulateur de transmission patrimoniale Dévolu — voir `CLAUDE.md` pour les
conventions du dépôt, et `Devolu_back_source/.claude/TODO.md` (section « F — Front Angular ») pour
le plan complet.

## Prérequis

- Node 24, npm 11.
- Le dépôt `Devolu_back_source` cloné en répertoire **frère** de celui-ci (`../Devolu_back_source`
  depuis la racine de ce dépôt) — nécessaire à `npm run api:types`, qui régénère le client d'API
  depuis `openapi.json` exporté côté backend (`poe openapi`).
- Le backend démarré (`poe serve`, dans `Devolu_back_source`) pour tester contre une API réelle.

## Développement

```bash
npm ci
npm run api:types   # régénère src/app/core/api/openapi.d.ts depuis le backend
npm start           # ng serve, http://localhost:4200
```

## Vérifications

```bash
npm run lint
npm run format:check
npm test
npm run build
npm run api:types:check   # échoue si le contrat OpenAPI a changé sans régénération commitée
```

## Build

```bash
npm run build
```

Artefacts dans `dist/`.
