/**
 * Un montant en euros, tel qu'il traverse toute l'application front : une chaîne exacte, jamais
 * un `number`. Le backend sérialise chaque `Decimal` en chaîne JSON (voir
 * `api/schemas/sortie.py` côté Devolu_back_source) précisément pour ne jamais perdre de précision
 * à la conversion — convertir en `number` ici romprait cette garantie en silence.
 *
 * `Montant` est un type marqué (« branded type ») : `string` et `Montant` ne sont PAS
 * interchangeables pour le compilateur, malgré une représentation runtime identique. Une valeur
 * ne devient un `Montant` qu'en passant par `depuisApi`, jamais par une assertion `as Montant`
 * ailleurs dans le code — c'est ce qui rend une addition accidentelle (`montant + montant`, qui
 * concatènerait deux chaînes au lieu d'additionner deux sommes) détectable à la compilation :
 * TypeScript refuse `+` entre deux `Montant`, exactement comme il refuserait entre deux objets.
 */
export type Montant = string & { readonly __montant: unique symbol };

/** Le seul point d'entrée d'une valeur JSON venue de l'API vers le type `Montant`. */
export function depuisApi(valeur: string): Montant {
  return valeur as Montant;
}

/**
 * Compare deux montants pour égalité exacte — jamais de comparaison numérique flottante, qui
 * introduirait la même imprécision que le type `Montant` existe pour éviter.
 */
export function sontEgaux(a: Montant, b: Montant): boolean {
  return a === b;
}

/** `true` si le montant vaut exactement zéro, quelle que soit son écriture ("0", "0.00", "0,00"). */
export function estNul(montant: Montant): boolean {
  return Number.parseFloat(montant.replace(',', '.')) === 0;
}
