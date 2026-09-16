import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { NomPipe } from '../../../core/annuaire/nom.pipe';
import { Carte } from '../../../ui/carte/carte';
import { CasStore } from '../cas.store';
import { calculerLayout } from './arbre.layout';

const MARGE = 60;

/**
 * L'arbre familial (F3, la pièce maîtresse visuelle du lot) : un SVG rendu entièrement par
 * Angular (`@for` sur des nœuds déjà positionnés), jamais par `d3-selection` — `d3-hierarchy`
 * (via `calculerLayout`, `arbre.layout.ts`) ne fait que calculer des coordonnées, pour rester
 * compatible avec la détection de changement zoneless (`app.config.ts`) : laisser d3 manipuler le
 * DOM directement créerait un second système de rendu qu'Angular ne verrait jamais.
 */
@Component({
  selector: 'dv-arbre-familial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Carte, NomPipe],
  templateUrl: './arbre-familial.html',
})
export class ArbreFamilial {
  private readonly cas = inject(CasStore);

  protected readonly marge = MARGE;

  protected readonly layout = computed(() =>
    calculerLayout(
      this.cas.personnes(),
      this.cas.liensEnfant(),
      this.cas.liensConjoint(),
      this.cas.liensPacs(),
    ),
  );

  protected readonly bornes = computed(() => {
    const noeuds = this.layout().noeuds;
    if (noeuds.length === 0) {
      return { largeur: 400, hauteur: 200, decalageX: 0 };
    }
    const xs = noeuds.map((n) => n.x);
    const ys = noeuds.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return {
      largeur: maxX - minX + 2 * MARGE,
      hauteur: maxY + 2 * MARGE,
      decalageX: -minX + MARGE,
    };
  });

  protected estDefunt(ref: string): boolean {
    return this.cas.defunt() === ref;
  }
}
