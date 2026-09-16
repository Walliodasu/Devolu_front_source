import { Pipe, PipeTransform } from '@angular/core';

import { Montant } from '../domain/montant';

const FORMATEUR_EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
});

/**
 * `Montant` (chaîne exacte, voir `domain/montant.ts`) → `"31 388,70 €"`. `Intl.NumberFormat`
 * accepte une chaîne numérique directement (spec ECMA-402, vérifié sur ce projet : `format("31388.70")`
 * rend `"31 388,70 €"` sans jamais passer par un `number` JavaScript intermédiaire) — c'est ce qui
 * permet à ce pipe de rester fidèle à la promesse du type `Montant` : aucune perte de précision
 * possible, même en façade.
 */
@Pipe({ name: 'dvMontant' })
export class MontantPipe implements PipeTransform {
  transform(montant: Montant): string {
    // `Intl.NumberFormat.format()` accepte en réalité une chaîne numérique directement à
    // l'exécution (ECMA-402 ; vérifié empiriquement : `format("31388.70")` rend `"31 388,70 €"`
    // sans jamais passer par un `number` JS) — mais les déclarations de type fournies avec
    // TypeScript 5.9 n'ont pas encore ce chevauchement de signature, d'où l'assertion ci-dessous.
    // Ne JAMAIS la remplacer par `Number(montant)` : cela réintroduirait exactement la perte de
    // précision que le type `Montant` existe pour rendre impossible.
    return FORMATEUR_EUR.format(montant as unknown as number);
  }
}
