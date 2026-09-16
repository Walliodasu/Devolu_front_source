import { Pipe, PipeTransform, inject } from '@angular/core';

import { AnnuaireStore } from './annuaire.store';

/**
 * `ref` → prénom, à l'affichage seulement (décision D5, ADR-005). Retombe sur la `ref` brute tant
 * qu'aucun prénom n'a été renseigné — jamais de chaîne vide ni d'erreur, pour qu'un formulaire non
 * encore rempli reste lisible.
 *
 * Volontairement **impur** (`pure: false`) : un pipe pur n'est ré-évalué que lorsque la référence
 * de son argument change, jamais quand une dépendance externe change sous lui. `dvNom('p1')`
 * reçoit la même chaîne `'p1'` avant et après `annuaire.nommer('p1', 'Jean')` — un pipe pur
 * réafficherait donc `p1` indéfiniment après l'appel, malgré l'annuaire mis à jour. Voir
 * `nom.pipe.spec.ts` pour un test qui échouerait précisément si `pure` repassait à `true`.
 */
@Pipe({ name: 'dvNom', pure: false })
export class NomPipe implements PipeTransform {
  private readonly annuaire = inject(AnnuaireStore);

  transform(ref: string): string {
    return this.annuaire.prenoms()[ref] ?? ref;
  }
}
