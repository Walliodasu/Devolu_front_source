import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Un conteneur visuel neutre — filet fin, fond de surface légèrement détaché de la page, jamais
 * d'ombre portée lourde (le registre visuel du lot F1 est « document notarié aéré », pas « carte à
 * jouer »).
 *
 * Le titre, quand il existe, est séparé du contenu par un filet plutôt que par une simple marge :
 * c'est le motif du document officiel, où une rubrique se lit avant même d'être lue. Sans titre,
 * la carte reste un simple encadré et ne réserve aucune place pour un en-tête vide.
 */
@Component({
  selector: 'dv-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="border-filet bg-surface rounded-dv border">
      @if (dvTitre(); as titre) {
        <header class="border-filet border-b px-5 py-3.5 sm:px-6">
          <h3 class="font-titrage text-encre text-sous-section font-medium">{{ titre }}</h3>
        </header>
      }
      <div class="px-5 py-5 sm:px-6">
        <ng-content />
      </div>
    </section>
  `,
})
export class Carte {
  readonly dvTitre = input<string | null>(null);
}
