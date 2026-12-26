// Remplacé au build : voir `define` dans `angular.json`.
declare const VERSION_SITE: string;

/** Environnement de production — remplacé par `environment.development.ts` en `ng serve`/`ng test`
 * via `fileReplacements` (voir `angular.json`). Jamais de secret ici : `apiBaseUrl` est une URL
 * publique, rien d'autre ne transite par ce fichier (voir ADR-005 : aucune donnée nominative ne
 * quitte le navigateur, donc rien de sensible n'a de raison d'être configuré côté front). */
export const environment = {
  production: true,
  // Vide : CloudFront sert le site et l'API sous la même adresse (dépôt `Devolu_infra`).
  apiBaseUrl: '',
  // Voir `core/api/empreinte-corps.ts`.
  empreinteCorps: true,
  // Commit publié, fourni au moment du build (`deploy.yml`, option `--define`).
  version: VERSION_SITE,
};
