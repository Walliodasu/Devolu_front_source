import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Affichée sur tout écran de résultat, avec le millésime du référentiel — les deux voyagent dans
 * chaque réponse d'API (`sortie.MentionsLegales`, `millesime_referentiel`) précisément pour ne
 * jamais être oubliés côté front (voir `.claude/TODO.md`, F, « Conventions du lot »).
 *
 * Volontairement discrète mais pas illisible : encre douce sur le fond courant (5,53:1 en clair,
 * 7,00:1 en sombre), au-dessus du seuil AA. Une mention légale grisée jusqu'à l'illisible n'est
 * pas une mention légale.
 */
@Component({
  selector: 'dv-mentions-legales',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <p class="text-encre-douce border-filet dv-lecture border-t pt-3 text-petit leading-relaxed">
      {{ dvTexte() }}
      @if (dvMillesime(); as millesime) {
        <span class="whitespace-nowrap">Référentiel en vigueur au {{ millesime }}.</span>
      }
    </p>
  `,
})
export class MentionsLegales {
  readonly dvTexte = input.required<string>();
  readonly dvMillesime = input<string | null>(null);
}
