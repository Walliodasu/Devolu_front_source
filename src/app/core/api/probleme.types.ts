/**
 * Le format d'erreur unique de l'API Devolu (RFC 9457, `application/problem+json`) — voir
 * `api/errors.py` côté backend, seul point de construction d'une réponse d'erreur là-bas.
 * `type` distingue les catégories que le backend documente explicitement, en particulier les deux
 * qui matérialisent la NFR « aveu d'ignorance » : une configuration juridique hors périmètre
 * (`ConfigurationNonGeree`) et un fait manquant pour poursuivre le calcul (`FaitManquant`). Les
 * deux se présentent à l'utilisateur comme une information, jamais comme une panne.
 */
export interface ProblemeDetail {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance?: string;
  /** Champs d'extension RFC 9457 — `erreurs` (validation), `code`/`fondement_article`/`ref`
   * (`FaitManquant`) selon la catégorie. */
  readonly [cleExtension: string]: unknown;
}

export const TYPE_CONFIGURATION_NON_GEREE = 'https://devolu.app/erreurs/configuration-non-geree';
export const TYPE_FAIT_MANQUANT = 'https://devolu.app/erreurs/fait-manquant';
export const TYPE_REQUETE_INVALIDE = 'https://devolu.app/erreurs/requete-invalide';
export const TYPE_SESSION_INTROUVABLE = 'https://devolu.app/erreurs/session-introuvable';
export const TYPE_SERVICE_INDISPONIBLE = 'https://devolu.app/erreurs/service-indisponible';

/**
 * `true` si `probleme` matérialise la NFR « aveu d'ignorance » — à afficher comme une explication
 * du produit, jamais comme un message d'erreur générique ni masqué.
 */
export function estAveuDIgnorance(probleme: ProblemeDetail): boolean {
  return probleme.type === TYPE_CONFIGURATION_NON_GEREE || probleme.type === TYPE_FAIT_MANQUANT;
}

export function estProblemeDetail(corps: unknown): corps is ProblemeDetail {
  return (
    typeof corps === 'object' &&
    corps !== null &&
    'type' in corps &&
    'title' in corps &&
    'status' in corps
  );
}
