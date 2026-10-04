import { interpreterMontant } from './bien-form/bien-form';
import { CasStore } from './cas.store';

/**
 * Ce qui empêche encore de calculer le cas, en français, dans l'ordre du formulaire — partagé par
 * la saisie (bouton « Calculer les droits ») et la conversation guidée (bouton « Démarrer ») : la
 * conversation démarrait sur un cas invalide, et le backend le refusait d'un message opaque.
 *
 * `pourConversation` : la conversation demande elle-même la date de naissance du conjoint
 * usufruitier (élicitation, CGI art. 669) — ce manque-là ne la bloque pas. Une donnée *fausse*
 * (date postérieure au décès, valeur illisible), elle, bloque toujours : la conversation ne la
 * corrige pas.
 */
export function manquesDuCas(
  cas: InstanceType<typeof CasStore>,
  prenomDefunt: string,
  pourConversation = false,
): string[] {
  const manques: string[] = [];
  if (!prenomDefunt.trim()) {
    manques.push('le prénom de la personne décédée');
  }
  if (!cas.asOf()) {
    manques.push('la date du décès');
  }
  if (cas.conjointRef() === null && cas.enfantsDuFoyer().length === 0) {
    manques.push('au moins un héritier (un conjoint ou un enfant)');
  }
  const naissance = cas.conjoint()?.date_naissance;
  if (
    !pourConversation &&
    cas.optionConjoint() === 'usufruit_total' &&
    cas.question757SePose() &&
    !naissance
  ) {
    manques.push("la date de naissance du conjoint, qui fixe la valeur de l'usufruit");
  }
  if (naissance && cas.asOf() && naissance > cas.asOf()) {
    manques.push('une date de naissance du conjoint antérieure au décès');
  }
  if (cas.biens().some((b) => interpreterMontant(String(b.valeur_pleine_propriete)) === null)) {
    manques.push('une valeur valide pour chaque bien (en euros, par exemple 350 000)');
  }
  if (
    cas.biens().some((b) => {
      const age = b.demembrement?.age_usufruitier;
      return age !== null && age !== undefined && (age < 0 || age > 120);
    })
  ) {
    manques.push("un âge d'usufruitier compris entre 0 et 120 ans");
  }
  return manques;
}
