import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Un conteneur visuel neutre — filet fin, fond parchemin profond, jamais d'ombre portée lourde
 * (le registre visuel du lot F1 est « document notarié aéré », pas « carte à jouer »).
 */
@Component({
  selector: 'dv-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border-filet rounded-sm border p-6">
      @if (dvTitre(); as titre) {
        <h3 class="font-titrage text-encre mb-4 text-lg font-medium">{{ titre }}</h3>
      }
      <ng-content />
    </div>
  `,
})
export class Carte {
  readonly dvTitre = input<string | null>(null);
}
