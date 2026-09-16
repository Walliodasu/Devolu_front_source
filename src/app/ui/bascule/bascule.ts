import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

let compteurIdBascule = 0;

/**
 * Un interrupteur pour un fait binaire du cas — « le défunt était marié », « le bien est démembré ».
 *
 * Il remplace les `<input type="checkbox">` nus des écrans de saisie, qui posaient trois problèmes
 * réunis : une cible de 13 px là où le tactile en demande 40, un libellé souvent hors du `<label>`
 * donc non cliquable, et aucune place prévue pour la phrase d'explication dont la moitié de ces
 * questions a besoin. À utiliser pour un état qui prend effet tel quel ; pour cocher des éléments
 * d'une liste que l'on validera ensuite (des bénéficiaires, par exemple), la case reste le bon
 * contrôle et cet interrupteur mentirait sur le moment où l'effet se produit.
 *
 * Accessibilité : un `<button role="switch">` porteur d'`aria-checked` — donc actionnable à
 * l'Espace et à l'Entrée sans code clavier ajouté — et dont la zone cliquable couvre la piste,
 * le libellé et l'aide, reliée au texte d'aide par `aria-describedby`.
 */
@Component({
  selector: 'dv-bascule',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="dvActif()"
      [attr.aria-describedby]="dvAide() ? idAide : null"
      class="font-corps rounded-dv focus-visible:outline-laiton-fort flex w-full cursor-pointer items-start gap-3 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
      (click)="basculer()"
    >
      <span aria-hidden="true" [class]="classesPiste()">
        <span [class]="classesPastille()"></span>
      </span>
      <span class="flex min-w-0 flex-col">
        <span class="text-encre text-corps leading-snug">{{ dvLibelle() }}</span>
        @if (dvAide(); as aide) {
          <span [id]="idAide" class="text-encre-douce mt-0.5 text-petit leading-snug">
            {{ aide }}
          </span>
        }
      </span>
    </button>
  `,
})
export class Bascule {
  readonly dvLibelle = input.required<string>();
  readonly dvActif = input.required<boolean>();
  readonly dvAide = input<string | null>(null);

  /** Nommé `dvActifChange` pour que `[(dvActif)]` fonctionne tel quel dans un template. */
  readonly dvActifChange = output<boolean>();

  protected readonly idAide = `dv-bascule-aide-${++compteurIdBascule}`;

  protected basculer(): void {
    this.dvActifChange.emit(!this.dvActif());
  }

  protected classesPiste(): string {
    const base =
      'mt-0.5 inline-flex h-6 w-11 flex-none items-center rounded-full border transition-colors';
    return this.dvActif()
      ? `${base} bg-laiton-fort border-laiton-fort`
      : `${base} bg-parchemin-profond border-filet-fort`;
  }

  protected classesPastille(): string {
    // La pastille inactive est en encre douce, pas en blanc : sur le fond enfoncé du mode clair,
    // un blanc pur se confondrait avec la surface voisine et l'interrupteur perdrait sa lecture.
    // Les deux décalages (3 px et 23 px) laissent le même jeu de chaque côté d'une piste de 44 px
    // bordée de 1 px pour une pastille de 16 px — un interrupteur qui colle à droite et flotte à
    // gauche se remarque immédiatement.
    const base = 'h-4 w-4 flex-none rounded-full transition-transform';
    return this.dvActif()
      ? `${base} bg-parchemin translate-x-[1.4375rem]`
      : `${base} bg-encre-douce translate-x-[0.1875rem]`;
  }
}
