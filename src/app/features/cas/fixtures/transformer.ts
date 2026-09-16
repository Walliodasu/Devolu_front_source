import { SimulationRequest } from '../cas.types';

/** La forme brute d'un fichier `eval/cases/<id>.json` du backend — volontairement large
 * (`Record<string, unknown>` pour chaque personne/bien) plutôt que typée précisément : ce module
 * ne fait que retirer/renommer deux clés, il n'a pas besoin de connaître le reste de la forme. */
interface CasReference {
  readonly id: string;
  readonly entree: {
    readonly famille: {
      readonly personnes: readonly Record<string, unknown>[];
      readonly [cle: string]: unknown;
    };
    readonly biens?: readonly Record<string, unknown>[];
    readonly [cle: string]: unknown;
  };
}

/**
 * Transforme l'entrée brute d'un cas de référence (`Devolu_back_source/eval/cases/<id>.json`) en
 * `SimulationRequest` valide pour l'API — **exactement** la même transformation que
 * `Devolu_back_source/tests/integration/test_simulation_endpoint.py::_entree_brute` (lu
 * directement dans le code Python source le 2026-09-16, pas déduit d'une paraphrase) :
 *
 * 1. Sur chaque `personne`, `age_a_la_reference` est **supprimé**, purement et simplement — il
 *    n'existe aucun champ `date_naissance` calculé à partir de cet âge ; `date_naissance` reste
 *    `null`/absent. `age_a_la_reference` n'a aucun équivalent côté API.
 * 2. Sur chaque `bien.demembrement` qui porte `age_usufruitier_a_la_reference`, cette clé est
 *    **renommée** en `age_usufruitier` (même valeur, seule la clé change).
 *
 * Rien d'autre ne change. Un résumé antérieur de ce projet décrivait ce transform comme
 * « `age_a_la_reference` → `date_naissance` » (comme si l'âge devenait une date de naissance
 * calculée) — c'est faux, vérifié contre le code Python source, pas suivi ici.
 */
export function transformerCasReference(cas: CasReference): SimulationRequest {
  const entree = cas.entree;

  const personnes = entree.famille.personnes.map((personne) =>
    Object.fromEntries(Object.entries(personne).filter(([cle]) => cle !== 'age_a_la_reference')),
  );

  const biens = (entree.biens ?? []).map((bien) => {
    const demembrement = bien['demembrement'] as Record<string, unknown> | null | undefined;
    if (demembrement == null || !('age_usufruitier_a_la_reference' in demembrement)) {
      return bien;
    }
    const { age_usufruitier_a_la_reference: age, ...resteDemembrement } = demembrement;
    return {
      ...bien,
      demembrement: { ...resteDemembrement, age_usufruitier: age },
    };
  });

  return {
    ...entree,
    famille: { ...entree.famille, personnes },
    biens,
  } as unknown as SimulationRequest;
}
