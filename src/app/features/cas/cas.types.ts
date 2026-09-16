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
