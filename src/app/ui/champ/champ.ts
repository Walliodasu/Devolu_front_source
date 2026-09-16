import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Un champ de formulaire : libellé, aide facultative, contrôle projeté (`<input>`, `<select>`…)
 * et une erreur optionnelle sous le champ. Ne connaît rien de la validation elle-même (F3 la porte
 * via des signaux, `CasStore` — voir `features/cas/`, jamais `ReactiveFormsModule`) : un pur
 * habillage visuel cohérent, jamais une règle.
 *
 * `dvAide` existe parce que la moitié des champs de ce simulateur sont incompréhensibles sans une
 * phrase de contexte (« détermine le barème applicable », « l'âge au versement, pas l'âge au
 * décès »). Sans emplacement prévu, cette phrase finit soit en `placeholder` — qui disparaît dès
 * qu'on tape, exactement au moment où on en a besoin — soit en `title`, invisible au tactile.
 */
@Component({
  selector: 'dv-champ',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './champ.html',
})
export class Champ {
  readonly dvLibelle = input.required<string>();
  readonly dvAide = input<string | null>(null);
  readonly dvErreur = input<string | null>(null);
}
