import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import { depuisApi, Montant } from '../../../domain/montant';
import { BadgeArticle } from '../../../ui/badge-article/badge-article';
import { MontantPipe } from '../../../ui/montant.pipe';
import { LigneCalculOut } from '../resultat.types';

/**
 * Le mécanisme de preuve — « l'écran signature du produit » (F4, UC-04) : un montant ne s'affiche
 * jamais seul, toujours accompagné de la ou des `LigneCalcul` qui le fondent (libellé, opération,
 * détail, article, version de l'article, lien Légifrance). Replié par défaut, déplié au clic.
 *
 * **C'est le seul composant de `features/resultat/` autorisé à utiliser le pipe `dvMontant`** —
 * voir `aucun-montant-sans-preuve.spec.ts`, qui échoue si un autre gabarit du dossier l'utilise
 * directement, hors de ce mécanisme.
 */
@Component({
  selector: 'dv-montant-preuve',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeArticle, MontantPipe],
  templateUrl: './montant-preuve.html',
})
export class MontantPreuve {
  readonly dvMontant = input.required<Montant>();
  readonly dvLignes = input.required<readonly LigneCalculOut[]>();
  /** Purement pour l'accessibilité (`sr-only`) — distingue "Droits dus : 0,00 €" de "Part
   * taxable : 0,00 €" pour un lecteur d'écran quand plusieurs montants voisins se ressemblent. */
  readonly dvLibelle = input<string | null>(null);

  protected readonly ouvert = signal(false);
  /** Exposé tel quel au template pour convertir `ligne.montant` (chaîne API brute) en `Montant`
   * juste avant affichage — jamais assigné autrement qu'via ce point d'entrée unique. */
  protected readonly depuisApi = depuisApi;

  protected basculer(): void {
    this.ouvert.update((etat) => !etat);
  }
}
