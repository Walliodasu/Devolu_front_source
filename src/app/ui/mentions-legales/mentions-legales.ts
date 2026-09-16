import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Affichée sur tout écran de résultat, avec le millésime du référentiel — les deux voyagent dans
 * chaque réponse d'API (`sortie.MentionsLegales`, `millesime_referentiel`) précisément pour ne
 * jamais être oubliés côté front (voir `.claude/TODO.md`, F, « Conventions du lot »).
 */
@Component({
  selector: 'dv-mentions-legales',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="text-encre-douce border-filet border-t pt-3 text-xs leading-relaxed">
      {{ dvTexte() }}
      @if (dvMillesime(); as millesime) {
        <span class="ml-1">Référentiel en vigueur au {{ millesime }}.</span>
      }
    </p>
  `,
})
export class MentionsLegales {
  readonly dvTexte = input.required<string>();
  readonly dvMillesime = input<string | null>(null);
}
