import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type VarianteBouton = 'primaire' | 'secondaire';

/**
 * Le seul bouton du design system — deux variantes, jamais de couleur ad hoc posée composant par
 * composant. `type="submit"` par défaut pour les formulaires (F3) ; `dvVariante="secondaire"`
 * pour une action non destructive de second plan (annuler, revenir).
 */
@Component({
  // Sélecteur d'attribut camelCase (`dvBouton`, pas `dv-bouton`) : Angular ne replie jamais un
  // attribut HTML kebab-case sur un sélecteur camelCase pour les directives/composants
  // d'attribut — seul le nom écrit dans le sélecteur est reconnu tel quel dans le template.
  selector: 'button[dvBouton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  host: {
    '[class]': 'classesHote()',
  },
})
export class Bouton {
  readonly dvVariante = input<VarianteBouton>('primaire');

  protected classesHote(): string {
    const base =
      'inline-flex items-center justify-center rounded-sm px-4 py-2 font-corps text-sm ' +
      'font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';
    const variante =
      this.dvVariante() === 'primaire'
        ? 'bg-laiton text-parchemin hover:bg-laiton-clair'
        : 'border border-filet text-encre hover:bg-parchemin-profond';
    return `${base} ${variante}`;
  }
}
