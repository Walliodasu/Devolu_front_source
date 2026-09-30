import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { articleLisible } from '../article';

/**
 * La provenance légale d'un montant, affichée comme une petite référence — jamais un chiffre sans
 * elle (voir CLAUDE.md du backend : « chaque montant remonte à un article de loi versionné »).
 * `dvUrl` est optionnelle : une `LigneCalcul` intermédiaire peut citer un article sans lien
 * Légifrance direct selon le contexte — le badge reste alors du texte, pas un lien mort.
 *
 * Les deux formes se distinguent à l'œil sans lire l'URL : le badge cliquable est en laiton et
 * souligné au survol, le badge inerte reste en encre douce sur un filet neutre. Un utilisateur ne
 * devrait jamais avoir à tenter un clic pour savoir s'il y en a un.
 *
 * Le libellé passe par `articleLisible` : le backend cite parfois le code interne du référentiel
 * (« CGI-757-B »), qui devient ici « CGI art. 757 B ».
 */
@Component({
  selector: 'dv-badge-article',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (dvUrl(); as url) {
      <a
        [href]="url"
        target="_blank"
        rel="noopener noreferrer"
        class="border-filet-fort text-laiton-fort hover:border-laiton-fort hover:bg-laiton-fort hover:text-parchemin focus-visible:outline-laiton-fort inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-petit font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {{ libelle() }}
        <span aria-hidden="true" class="text-[0.65em] leading-none">↗</span>
      </a>
    } @else {
      <span
        class="border-filet text-encre-douce inline-flex items-center rounded-full border px-2.5 py-0.5 text-petit whitespace-nowrap"
      >
        {{ libelle() }}
      </span>
    }
  `,
})
export class BadgeArticle {
  readonly dvArticle = input.required<string>();
  readonly dvUrl = input<string | null>(null);

  protected readonly libelle = computed(() => articleLisible(this.dvArticle()));
}
