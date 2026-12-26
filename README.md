# Dévolu — Front

L'interface du simulateur de succession Dévolu : on décrit la famille et le patrimoine du défunt,
Dévolu calcule qui hérite, de quoi, et les droits de chacun. **Chaque montant est cliquable** jusqu'au
calcul qui le produit et à l'article de loi qui le fonde, dans sa version en vigueur au décès.

Le moteur de calcul vit dans le dépôt frère [`Devolu_back_source`](../Devolu_back_source).

![Accueil](docs/captures/accueil.png)

## Ce qu'on y fait

**Décrire le cas**, dans l'ordre où on le raconte : la personne décédée, son conjoint, ses
enfants (et ceux d'un enfant prédécédé, sur autant de générations qu'il faut), le patrimoine, les
donations et l'assurance-vie. L'arbre familial se dessine à côté pendant la saisie : défunt,
personnes décédées, conjoint, handicap, Pacs.

![Saisie d'un cas de représentation sur deux générations](docs/captures/saisie.png)

**Lire le résultat** : le total en tête, une fiche par bénéficiaire (part reçue, abattement, part
taxable, droits), puis le détail des trois étapes du moteur.

![Résultat](docs/captures/resultat.png)

**Vérifier n'importe quel montant** : un clic ouvre son calcul, ligne par ligne, avec l'article
appliqué et sa date de version.

![Preuve d'un montant](docs/captures/preuve.png)

**Se laisser guider** : la conversation reprend le cas saisi, pose une question à la fois quand
un fait manque ou qu'une hypothèse mérite d'être vérifiée, puis rédige un rapport dont chaque
nombre est contrôlé contre le calcul.

Thème clair et sombre, suivant le système.

![Résultat en thème sombre](docs/captures/resultat-sombre.png)

## Principes

- **Aucun prénom ne quitte le navigateur.** L'API ne reçoit que des références anonymes ; les
  prénoms sont substitués à l'affichage seulement, y compris dans les textes du moteur
  (« Part brute d'Alice »).
- **Aucune arithmétique monétaire côté navigateur.** Les montants arrivent en chaînes exactes et
  ne sont que mis en forme ; un test structurel échoue si un montant en euros s'affiche hors du
  composant de preuve.
- **Un résultat incomplet ne s'affiche jamais comme « 0 € ».** Fait manquant, situation non
  couverte, service indisponible : chacun est expliqué tel quel.

## Démarrage

Prérequis : Node 24 et npm 11, le backend démarré (`poe serve` dans `Devolu_back_source`).

```bash
npm ci
npm start               # http://localhost:4200
```

## Vérifier

```bash
npm run lint
npm run format:check
npm test                # 228 tests (Vitest)
npm run build
npm run api:types:check # échoue si le contrat OpenAPI du backend a changé sans régénération
```

`npm run api:types` régénère le client typé depuis l'`openapi.json` du backend (`poe openapi`),
qui doit être cloné en répertoire frère.

## Mise en ligne

Un push sur la branche `prod` rejoue la CI puis publie le site sur AWS : un bucket S3 privé servi
par CloudFront (`infra/front.yaml`), qui transmet aussi `/v1/*` au backend sous la même adresse. Le
guide complet est dans le dépôt backend, `docs/deploiement-aws.md`.

## Pile

Angular 21 sans zone (signals, `@ngrx/signals`), Tailwind CSS v4 avec des jetons de couleur
redéfinis pour le thème sombre, `<dialog>` natif pour les preuves, flux SSE en `fetch` pour la
conversation.
