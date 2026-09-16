/**
 * Un montant en euros, tel qu'il traverse toute l'application front : une chaîne exacte, jamais
 * un `number`. Le backend sérialise chaque `Decimal` en chaîne JSON (voir
 * `api/schemas/sortie.py` côté Devolu_back_source) précisément pour ne jamais perdre de précision
 * à la conversion — convertir en `number` ici romprait cette garantie en silence.
 *
 * `Montant` est un type marqué (« branded type ») : `string` et `Montant` ne sont PAS
 * interchangeables pour le compilateur, malgré une représentation runtime identique. Une valeur
 * ne devient un `Montant` qu'en passant par `depuisApi`, jamais par une assertion `as Montant`
 * ailleurs dans le code — c'est la garantie que ce type offre réellement : impossible d'assigner
 * une chaîne brute à un `Montant` sans passer par ce point d'entrée unique (`const x: Montant =
 * "5"` est un TS2322, vérifié).
 *
 * Ce que ce type NE garantit PAS, malgré une intuition répandue sur les « branded types » : il ne
 * rend pas `+` entre deux `Montant` détectable à la compilation. `montant + montant` (qui
 * concatènerait deux chaînes au lieu d'additionner deux sommes) COMPILE sans erreur, vérifié avec
 * `tsc --strict` isolé — parce que la vérification de type de l'opérateur `+` s'appuie sur le fait
 * que chaque opérande est assignable à `string` (vrai ici, `Montant` étant un `string` élargi
 * d'une intersection), pas sur l'identité exacte du type marqué. Le garde-fou contre une addition
 * accidentelle reste donc humain (revue de code, absence d'opérateurs arithmétiques exposés sur ce
 * type dans le reste du code) — voir `montant.spec.ts` pour la preuve des deux comportements.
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
