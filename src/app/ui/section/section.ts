import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Une étape numérotée d'un parcours de saisie, avec son numéro en marge.
 *
 * C'est le motif « numérotation d'articles » du registre notarial : dans un acte, chaque
 * disposition porte son rang dans la marge, et l'œil retrouve sa place sans relire. Un formulaire
 * long — et celui de Dévolu l'est, une succession se décrit en cinq ou six blocs — devient
 * navigable dès que ses blocs sont rangés plutôt qu'empilés. À utiliser pour les grandes divisions
 * d'un écran de saisie ; pour un simple encadré, `dv-carte` suffit et ne prétend pas à un rang.
 *
 * Sous le point de rupture `sm`, le numéro repasse au-dessus du titre : une colonne de marge sur
 * un écran de 360 px coûterait plus de largeur utile qu'elle n'apporte de repère.
 */
@Component({
  selector: 'dv-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="border-filet border-t pt-6 sm:grid sm:grid-cols-[2.75rem_1fr] sm:gap-x-6">
      <!-- Le numéro est un repère visuel : le rang est déjà porté, pour un lecteur d'écran, par
           le préfixe masqué du titre juste en dessous. L'annoncer deux fois n'aiderait personne. -->
      <div
        aria-hidden="true"
        class="text-laiton-fort font-titrage text-section leading-none font-medium tabular-nums sm:pt-0.5 sm:text-right"
      >
        {{ numeroFormate() }}
      </div>

      <header class="mt-2 sm:mt-0">
        <h2 class="font-titrage text-encre text-section font-medium">
          <span class="sr-only">Section {{ dvNumero() }} — </span>{{ dvTitre() }}
        </h2>
        @if (dvSousTitre(); as sousTitre) {
          <p class="text-encre-douce dv-lecture mt-1.5 text-petit">{{ sousTitre }}</p>
        }
      </header>

      <div class="mt-5 sm:col-start-2">
        <ng-content />
      </div>
    </section>
  `,
})
export class Section {
  readonly dvNumero = input.required<number>();
  readonly dvTitre = input.required<string>();
  readonly dvSousTitre = input<string | null>(null);

  /** « 01 », « 02 »… — deux chiffres pour que la colonne de marge ne bouge pas entre 9 et 10. */
  protected readonly numeroFormate = computed(() => String(this.dvNumero()).padStart(2, '0'));
}
