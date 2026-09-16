import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * La provenance légale d'un montant, affichée comme une petite référence — jamais un chiffre sans
 * elle (voir CLAUDE.md du backend : « chaque montant remonte à un article de loi versionné »).
 * `dvUrl` est optionnelle : une `LigneCalcul` intermédiaire peut citer un article sans lien
 * Légifrance direct selon le contexte — le badge reste alors du texte, pas un lien mort.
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
        class="border-laiton text-laiton hover:bg-laiton hover:text-parchemin inline-flex items-center rounded-full border px-2 py-0.5 text-xs transition-colors"
      >
        {{ dvArticle() }}
      </a>
    } @else {
      <span
        class="border-filet text-encre-douce inline-flex items-center rounded-full border px-2 py-0.5 text-xs"
      >
        {{ dvArticle() }}
      </span>
    }
  `,
})
export class BadgeArticle {
  readonly dvArticle = input.required<string>();
  readonly dvUrl = input<string | null>(null);
}
