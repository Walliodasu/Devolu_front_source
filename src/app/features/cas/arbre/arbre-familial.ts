import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { PrenomPipe } from '../prenom.pipe';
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
 *
 * Chaque sommet porte directement les détails qui comptent pour la succession, sans qu'il faille
 * ouvrir le formulaire pour les retrouver : un signe **†** pour toute personne décédée (le défunt
 * comme un parent prédécédé dont la souche hérite par représentation), un remplissage distinct
 * pour le défunt lui-même (il reste le seul repère visuel « alerte », les autres décès sont en
 * ton neutre pour ne pas rivaliser avec lui), un anneau pour le conjoint, un badge **H** pour le
 * handicap. Chaque détail est doublé d'un `<title>` (info-bulle native + lecteurs d'écran) : la
 * couleur seule ne doit jamais porter une information que rien d'autre ne confirme.
 */
@Component({
  selector: 'dv-arbre-familial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Carte, PrenomPipe],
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

  /** Un sommet « décédé(e) » porte le signe † (voir `arbre-familial.html`) — vrai pour le défunt
   * lui-même comme pour tout parent prédécédé dont la souche hérite par représentation. */
  protected estDecede(ref: string): boolean {
    return this.cas.personnes().find((p) => p.ref === ref)?.vivant === false;
  }

  protected estHandicape(ref: string): boolean {
    return this.cas.personnes().find((p) => p.ref === ref)?.handicap === true;
  }

  protected estConjoint(ref: string): boolean {
    return this.cas.conjointRef() === ref;
  }

  /** Résumé du sommet pour `<title>` (info-bulle native + lecteurs d'écran) — les mêmes détails
   * que les badges visuels, en phrases, pour qui ne peut pas ou ne veut pas les décoder à l'œil. */
  protected resumeNoeud(ref: string): string {
    const parties: string[] = [];
    if (this.estDefunt(ref)) {
      parties.push('défunt');
    } else if (this.estDecede(ref)) {
      parties.push('décédé(e)');
    } else {
      parties.push('vivant(e)');
    }
    if (this.estConjoint(ref)) {
      parties.push('conjoint du défunt');
    }
    if (this.estHandicape(ref)) {
      parties.push('en situation de handicap');
    }
    return parties.join(', ');
  }
}
