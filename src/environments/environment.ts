/** Environnement de production — remplacé par `environment.development.ts` en `ng serve`/`ng test`
 * via `fileReplacements` (voir `angular.json`). Jamais de secret ici : `apiBaseUrl` est une URL
 * publique, rien d'autre ne transite par ce fichier (voir ADR-005 : aucune donnée nominative ne
 * quitte le navigateur, donc rien de sensible n'a de raison d'être configuré côté front). */
export const environment = {
  production: true,
  // Vide : CloudFront sert le site et l'API sous la même adresse (`infra/front.yaml`).
  apiBaseUrl: '',
  // Voir `core/api/empreinte-corps.ts`.
  empreinteCorps: true,
};
