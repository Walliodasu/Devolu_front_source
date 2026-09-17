import { Injectable, signal } from '@angular/core';

/**
 * Le relais entre « l'utilisateur a cliqué sur *Calculer les droits* en fin de saisie » et l'écran
 * de résultat, qui vit sur une autre route.
 *
 * Pourquoi un relais plutôt qu'un calcul déclenché à l'entrée sur `/resultat` : `Resultat` ne
 * déclenche **jamais** de calcul sur activation de route, et c'est délibéré (voir sa docstring) —
 * `CasStore.requete()` peut représenter un cas encore incomplet pendant la saisie, et tirer une
 * requête à chaque navigation multiplierait les 422 de validation pour rien. Ce service préserve
 * exactement cette garantie : il ne porte pas « on est arrivé sur la page », il porte « un humain a
 * cliqué sur un bouton qui dit *calculer* ». Le déclencheur reste une action explicite, seulement
 * déplacée à l'endroit du parcours où elle a du sens.
 *
 * La demande se **consomme** : sans ça, revenir sur `/resultat` plus tard relancerait un calcul que
 * personne n'a demandé cette fois-là — précisément le comportement qu'on refuse.
 */
@Injectable({ providedIn: 'root' })
export class DemandeCalcul {
  private readonly enAttente = signal(false);

  /** Appelé par l'écran de saisie au clic sur « Calculer les droits », juste avant de naviguer. */
  demander(): void {
    this.enAttente.set(true);
  }

  /** Appelé une seule fois par `Resultat` à son initialisation : vrai si un calcul a été demandé,
   * et remet le drapeau à zéro dans la foulée. */
  consommer(): boolean {
    const demande = this.enAttente();
    if (demande) {
      this.enAttente.set(false);
    }
    return demande;
  }
}
