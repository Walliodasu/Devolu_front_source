import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Un champ de formulaire : libellé, contrôle projeté (`<input>`, `<select>`...), et une erreur
 * optionnelle sous le champ. Ne connaît rien de la validation elle-même (F3 la porte via des
 * signaux, `CasStore` — voir `features/cas/`, jamais `ReactiveFormsModule`) — un pur habillage
 * visuel cohérent, jamais une règle.
 */
@Component({
  selector: 'dv-champ',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './champ.html',
})
export class Champ {
  readonly dvLibelle = input.required<string>();
  readonly dvErreur = input<string | null>(null);
}
