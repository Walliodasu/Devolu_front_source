import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { AnnuaireStore } from '../../../core/annuaire/annuaire.store';
import { nommerDansTexte } from '../../../core/annuaire/nommer-dans-texte';
import { depuisApi, Montant } from '../../../domain/montant';
import { BadgeArticle } from '../../../ui/badge-article/badge-article';
import { MontantPipe } from '../../../ui/montant.pipe';
import { LigneCalculOut } from '../resultat.types';

export type TailleMontant = 'normal' | 'grand';

/**
 * Le mécanisme de preuve — « l'écran signature du produit » (F4, UC-04) : un montant ne s'affiche
 * jamais seul, toujours accompagné de la ou des `LigneCalcul` qui le fondent (libellé, détail,
 * article, version de l'article, lien Légifrance).
 *
 * **La preuve s'ouvre dans une boîte de dialogue** (`<dialog>` natif, modal), plus dans un panneau
 * déplié sur place. Le panneau vivait à l'intérieur de la cellule qui portait le montant : figé à
 * 256 px dans une ligne flex, il étirait la ligne sur toute sa hauteur et renvoyait chaque libellé
 * sur quatre lignes, et dans un tableau défilant (`overflow-x: auto`) il aurait été rogné — constaté
 * sur la première capture d'écran réelle. La boîte de dialogue n'est contrainte par aucun parent,
 * se lit sur mobile, se ferme à Échap, et le navigateur y gère lui-même le piège du focus.
 *
 * **C'est le seul composant de `features/resultat/` autorisé à utiliser le pipe `dvMontant`** —
 * voir `aucun-montant-sans-preuve.spec.ts`, qui échoue si un montant en euros apparaît ailleurs.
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
  /** Ce que ce montant représente (« Droits dus — Alice ») : titre de la boîte de dialogue, et
   * annoncé par les lecteurs d'écran devant le montant, pour distinguer des montants voisins. */
  readonly dvLibelle = input<string | null>(null);
  /** `grand` pour le chiffre-clé d'un écran (le total des droits), `normal` partout ailleurs. */
  readonly dvTaille = input<TailleMontant>('normal');

  private readonly annuaire = inject(AnnuaireStore);

  protected readonly ouvert = signal(false);
  protected readonly depuisApi = depuisApi;

  private readonly dialogue = viewChild<ElementRef<HTMLDialogElement>>('dialogue');

  protected basculer(): void {
    if (this.ouvert()) {
      this.fermer();
    } else {
      this.ouvrir();
    }
  }

  protected fermer(): void {
    const element = this.dialogue()?.nativeElement;
    if (element?.open) {
      // `close()` peut manquer dans un environnement de test (jsdom) : l'attribut suffit alors.
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
    }
    this.ouvert.set(false);
  }

  /** Un clic sur le voile (hors du contenu) ferme, comme Échap. */
  protected clicSurDialogue(evenement: MouseEvent): void {
    if (evenement.target === this.dialogue()?.nativeElement) {
      this.fermer();
    }
  }

  /** Un texte du backend, ses `ref` remplacées par les prénoms de l'annuaire (D5). */
  protected lisible(texte: string): string {
    return nommerDansTexte(texte, this.annuaire.prenoms());
  }

  /** Date ISO de l'API (`2026-09-15`) → « 15/09/2026 ». */
  protected dateLisible(iso: string): string {
    const [annee, mois, jour] = iso.split('-');
    return jour && mois && annee ? `${jour}/${mois}/${annee}` : iso;
  }

  private ouvrir(): void {
    this.ouvert.set(true);
    const element = this.dialogue()?.nativeElement;
    if (!element || element.open) {
      return;
    }
    try {
      element.showModal();
    } catch {
      element.setAttribute('open', '');
    }
  }
}
