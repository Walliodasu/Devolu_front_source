import { Pipe, PipeTransform, inject } from '@angular/core';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';

/**
 * `ref` → le prénom saisi, ou « Personne sans prénom » tant qu'aucun ne l'est.
 *
 * Distinct de `dvNom` (`core/annuaire/nom.pipe.ts`), qui retombe sur la `ref` brute : ce repli est
 * le bon pour un écran technique, mais pas ici. Le parcours de saisie crée chaque personne avant
 * qu'elle ait un prénom (on ajoute un enfant, *puis* on le nomme), et afficher `p3` à ce
 * moment-là expose une notion — la référence opaque — qui n'appartient qu'à la frontière avec
 * l'API et n'a aucun sens pour quelqu'un qui décrit sa famille.
 *
 * Impur pour la même raison que `dvNom` : l'argument (`ref`) ne change pas quand l'utilisateur
 * tape le prénom, seul le contenu de l'annuaire change.
 */
@Pipe({ name: 'dvPrenom', pure: false })
export class PrenomPipe implements PipeTransform {
  private readonly annuaire = inject(AnnuaireStore);

  transform(ref: string | null | undefined): string {
    if (!ref) {
      return 'Personne sans prénom';
    }
    const prenom = this.annuaire.prenoms()[ref]?.trim();
    return prenom ? prenom : 'Personne sans prénom';
  }
}
