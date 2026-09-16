import { components } from '../../core/api/openapi.d';

/**
 * Alias vers les schémas OpenAPI utilisés par l'écran résultat (F4) — jamais retapés, toujours
 * réexportés depuis `openapi.d.ts` (source unique, ADR-011). `devolu-api.ts` n'alias que les
 * réponses de premier niveau (`SimulationResponse`…) : ces types imbriqués sont propres à ce qui
 * en a besoin, comme `cas.types.ts` le fait déjà pour F3.
 */
export type LigneCalculOut = components['schemas']['LigneCalculOut'];
export type DroitsHeritierOut = components['schemas']['DroitsHeritierOut'];
export type FiscaliteOut = components['schemas']['FiscaliteOut'];
export type DevolutionOut = components['schemas']['DevolutionOut'];
export type DevolutionVarianteOut = components['schemas']['DevolutionVarianteOut'];
export type HeritierDevolutionOut = components['schemas']['HeritierDevolutionOut'];
export type LiquidationOut = components['schemas']['LiquidationOut'];
export type MasseCivileOut = components['schemas']['MasseCivileOut'];
