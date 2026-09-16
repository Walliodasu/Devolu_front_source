import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface OptionSegment {
  readonly valeur: string;
  readonly libelle: string;
}

let compteurIdSegment = 0;

/**
 * Un contrôle segmenté : deux à quatre choix exclusifs posés côte à côte, tous visibles.
 *
 * Il remplace le `<select>` quand les options sont peu nombreuses et stables — « marié / pacsé /
 * célibataire », « pleine propriété / usufruit / nue-propriété ». Un menu déroulant cache ses
 * options derrière un clic et coûte donc deux gestes pour répondre à une question dont la réponse
 * tient en trois mots ; pire, il masque l'éventail des possibles, alors que voir les trois régimes
 * matrimoniaux possibles est précisément ce qui aide l'utilisateur à situer le sien. Au-delà de
 * quatre options, ou si la liste est longue ou variable, le `<select>` reprend l'avantage.
 *
 * Accessibilité : de vrais `<button type="button">` dans un `role="group"` étiqueté, chacun
 * portant `aria-pressed`. Chaque bouton est donc un arrêt de tabulation et s'actionne à l'Espace
 * ou à l'Entrée sans une ligne de JavaScript clavier — un faux contrôle bâti sur des `<div>` aurait
 * demandé de réimplémenter tout cela, et l'aurait implémenté à moitié.
 */
@Component({
  selector: 'dv-segment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="font-corps flex flex-col gap-1.5">
      @if (dvLibelle(); as libelle) {
        <span [id]="idLibelle" class="text-encre text-petit font-medium">{{ libelle }}</span>
      }
      <div
        role="group"
        [attr.aria-labelledby]="dvLibelle() ? idLibelle : null"
        class="border-filet-fort bg-parchemin-profond rounded-dv inline-flex max-w-full flex-wrap gap-1 border p-1"
      >
        @for (option of dvOptions(); track option.valeur) {
          <button
            type="button"
            [attr.aria-pressed]="option.valeur === dvValeur()"
            [class]="classesOption(option.valeur)"
            (click)="choisir(option.valeur)"
          >
            {{ option.libelle }}
          </button>
        }
      </div>
    </div>
  `,
})
export class Segment {
  readonly dvOptions = input.required<readonly OptionSegment[]>();
  readonly dvValeur = input.required<string>();
  readonly dvLibelle = input<string | null>(null);

  /** Nommé `dvValeurChange` pour que `[(dvValeur)]` fonctionne tel quel dans un template. */
  readonly dvValeurChange = output<string>();

  protected readonly idLibelle = `dv-segment-${++compteurIdSegment}`;

  protected choisir(valeur: string): void {
    // Réémettre la valeur déjà sélectionnée déclencherait un cycle d'écriture inutile chez
    // l'appelant (un `patchState` par clic sur l'option déjà active) : on s'en abstient.
    if (valeur !== this.dvValeur()) {
      this.dvValeurChange.emit(valeur);
    }
  }

  protected classesOption(valeur: string): string {
    const base =
      'min-h-10 cursor-pointer rounded-[0.25rem] px-3.5 text-petit font-medium ' +
      'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ' +
      'focus-visible:outline-laiton-fort';
    return valeur === this.dvValeur()
      ? `${base} bg-laiton-fort text-parchemin`
      : `${base} text-encre-douce hover:bg-surface hover:text-encre`;
  }
}
