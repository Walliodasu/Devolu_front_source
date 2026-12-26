import { DOCUMENT, ErrorHandler, Injectable, Injector, inject } from '@angular/core';

import { environment } from '../../../environments/environment';
import { DevolutionApi, ErreurSite } from '../api/devolu-api';

type Page = ErreurSite['page'];

const PAGES = new Map<string, Page>([
  ['', 'accueil'],
  ['cas', 'cas'],
  ['resultat', 'resultat'],
  ['conversation', 'conversation'],
  ['atelier', 'atelier'],
]);

const TYPE_CONNU = /^(?=.{1,40}$)[A-Za-z]*(Error|Exception|ErrorResponse)$/;
const EMPLACEMENT = /\/((?:main|chunk|polyfills|scripts)-[A-Z0-9]{8}\.js):(\d+):(\d+)/;

/** Une erreur qui se répète à chaque rendu ne doit pas inonder le journal. */
export const RAPPORTS_MAX = 5;

/**
 * Signale au backend les erreurs survenues dans le navigateur du visiteur, en production.
 *
 * Le rapport ne contient que la page, le type d'erreur, la version du site et l'endroit du code.
 * Jamais le message ni la pile : ils peuvent citer un montant ou un prénom (ADR-005). Le détail
 * complet reste dans la console du navigateur.
 */
@Injectable()
export class JournalErreurs extends ErrorHandler {
  // `DevolutionApi` est demandé à la première erreur, pas à la construction : ce gestionnaire est
  // créé avant le reste de l'application.
  private readonly injecteur = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private rapports = 0;

  override handleError(erreur: unknown): void {
    super.handleError(erreur);
    if (this.rapports >= RAPPORTS_MAX) return;
    this.rapports++;
    try {
      this.injecteur
        .get(DevolutionApi)
        .signalerErreurSite(decrireErreur(erreur, this.document.location.pathname))
        // Un échec d'envoi est ignoré : le signaler produirait une nouvelle erreur à signaler.
        .subscribe({ error: () => undefined });
    } catch {
      // Même raison.
    }
  }
}

export function decrireErreur(erreur: unknown, chemin: string): ErreurSite {
  const { name, stack } = (erreur ?? {}) as { name?: unknown; stack?: unknown };
  const emplacement = typeof stack === 'string' ? EMPLACEMENT.exec(stack) : null;
  return {
    page: PAGES.get(chemin.replace(/^\/|\/$/g, '')) ?? 'autre',
    type_erreur: typeof name === 'string' && TYPE_CONNU.test(name) ? name : 'UnknownError',
    version: environment.version,
    ...(emplacement && {
      fichier: emplacement[1],
      ligne: Number(emplacement[2]),
      colonne: Number(emplacement[3]),
    }),
  };
}
