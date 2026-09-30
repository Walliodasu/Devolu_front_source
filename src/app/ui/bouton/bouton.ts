import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type VarianteBouton = 'primaire' | 'secondaire' | 'discret';

/**
 * Le seul bouton du design system — jamais une couleur ad hoc posée composant par composant.
 *
 * Les trois variantes disent un poids visuel, pas une couleur : `primaire` pour l'action que
 * l'écran attend (une par écran, en principe) ; `secondaire` pour une alternative de même rang
 * (annuler, revenir) ; `discret` pour une action qui doit rester atteignable sans peser — c'est
 * elle qu'il faut pour les « Retirer », « Supprimer la ligne » d'un formulaire répétable, qui,
 * traités en secondaire, finissent par crier plus fort que le bouton de validation lui-même.
 *
 * Le laiton employé sur les aplats et au survol est `--color-laiton-fort` / `--color-laiton-survol`,
 * pas `--color-laiton` : voir le commentaire de `styles.css`, le laiton de charte ne tient pas le
 * seuil AA en mode clair, et un survol qui éclaircit ferait *baisser* le contraste.
 */
@Component({
  // Sélecteur d'attribut camelCase (`dvBouton`, pas `dv-bouton`) : Angular ne replie jamais un
  // attribut HTML kebab-case sur un sélecteur camelCase pour les directives/composants
  // d'attribut — seul le nom écrit dans le sélecteur est reconnu tel quel dans le template.
  //
  // `a[dvBouton]` aussi : une action qui *navigue* doit rester un lien (clic du milieu, « ouvrir
  // dans un nouvel onglet », annonce correcte par un lecteur d'écran) tout en ayant l'apparence
  // d'un bouton — le cas des appels à l'action de la page d'accueil.
  selector: 'button[dvBouton], a[dvBouton]',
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
      'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-dv px-4 ' +
      'font-corps text-corps font-medium transition-colors focus-visible:outline-2 ' +
      'focus-visible:outline-offset-2 focus-visible:outline-laiton-fort ' +
      'disabled:cursor-not-allowed disabled:opacity-50';
    return `${base} ${VARIANTES[this.dvVariante()]}`;
  }
}

const VARIANTES: Record<VarianteBouton, string> = {
  primaire: 'bg-laiton-fort text-parchemin hover:bg-laiton-survol',
  secondaire:
    'border border-filet-fort bg-surface text-encre hover:border-laiton hover:bg-parchemin-profond',
  discret: 'text-encre-douce hover:bg-parchemin-profond hover:text-encre',
};
