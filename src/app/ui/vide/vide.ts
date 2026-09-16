import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * L'état vide d'une zone qui attend une saisie — « Aucune personne enregistrée », « Aucun bien
 * déclaré ».
 *
 * Il existe parce qu'une carte vide ne dit rien : elle se lit indifféremment comme « il n'y a rien
 * ici » ou comme « quelque chose n'a pas chargé », et elle n'indique jamais le geste suivant. Ce
 * composant impose donc les deux : un constat, une explication facultative, et un emplacement
 * projeté pour l'action qui sort de l'état vide. Le bord en pointillé est le seul de tout le design
 * system : c'est ce qui distingue, du coin de l'œil, un contenant en attente d'un contenant rempli.
 *
 * Le conteneur d'action porte `empty:hidden` : sans action projetée, il reste vide au sens CSS
 * (les commentaires d'ancrage laissés par Angular ne comptent pas comme contenu) et ne laisse donc
 * pas une marge suspendue sous le texte.
 */
@Component({
  selector: 'dv-vide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="border-filet-fort rounded-dv border border-dashed px-6 py-9 text-center">
      <p class="font-titrage text-encre text-sous-section font-medium">{{ dvTitre() }}</p>
      @if (dvAide(); as aide) {
        <p class="text-encre-douce dv-lecture mx-auto mt-2 text-petit">{{ aide }}</p>
      }
      <div class="mt-5 flex justify-center empty:hidden">
        <ng-content />
      </div>
    </div>
  `,
})
export class Vide {
  readonly dvTitre = input.required<string>();
  readonly dvAide = input<string | null>(null);
}
