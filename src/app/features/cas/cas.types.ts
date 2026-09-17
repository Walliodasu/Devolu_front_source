import { components } from '../../core/api/openapi.d';

/**
 * Alias vers les schémas OpenAPI utilisés par le formulaire de saisie — jamais retapés, toujours
 * réexportés depuis `openapi.d.ts` (source unique, ADR-011).
 */
export type Personne = components['schemas']['Personne'];
export type LienEnfant = components['schemas']['LienEnfant'];
export type LienConjoint = components['schemas']['LienConjoint'];
export type LienPacs = components['schemas']['LienPacs'];
export type Bien = components['schemas']['Bien'];
export type Demembrement = components['schemas']['Demembrement'];
export type Donation = components['schemas']['Donation'];
export type Legs = components['schemas']['Legs'];
export type Contrat = components['schemas']['Contrat'];
export type Prime = components['schemas']['Prime'];
export type SimulationRequest = components['schemas']['SimulationRequest'];
export type RegimeMatrimonial = LienConjoint['regime'];
export type OptionConjoint = SimulationRequest['option_conjoint'];
export type RoleDefunt = Demembrement['role_defunt'];

/**
 * La situation conjugale du défunt telle que le parcours de saisie la pose — une question unique
 * (« Marié(e) / Pacsé(e) / Ni l'un ni l'autre ») plutôt que deux rubriques séparées à remplir
 * chacune avec une paire d'identités. Ce n'est pas un type de l'API : l'API, elle, connaît deux
 * listes de liens (`liens_conjoint`, `liens_pacs`) — la traduction se fait dans `CasStore`.
 */
export type SituationConjugale = 'marie' | 'pacse' | 'aucun';

/**
 * De qui l'enfant est-il l'enfant. Indispensable dès qu'il y a un conjoint : sans cette
 * distinction, un bel-enfant (enfant du conjoint seul, cas de référence 12) est inexprimable, et
 * l'option de l'article 757 — qui n'existe que si *tous* les enfants sont issus des deux époux,
 * voir `r1_devolution.py::_tous_enfants_communs` côté backend — ne peut pas être posée à bon
 * escient. Se traduit en un ou deux `LienEnfant` selon le cas.
 */
export type FiliationEnfant = 'deux' | 'defunt' | 'conjoint';

/**
 * Une ligne de la descendance d'un enfant prédécédé, aplatie pour l'affichage : soit une personne
 * à un certain niveau de profondeur, soit l'emplacement où ajouter un enfant à une personne
 * prédécédée. Aplatir plutôt que rendre récursivement évite un composant qui s'importe lui-même,
 * et donne à chaque rang un ordre de tabulation déterminé et lisible dans le DOM.
 */
export type LigneRepresentation =
  | {
      readonly cle: string;
      readonly type: 'personne';
      readonly ref: string;
      readonly profondeur: number;
    }
  | {
      readonly cle: string;
      readonly type: 'ajout';
      readonly parentRef: string;
      readonly profondeur: number;
    };
