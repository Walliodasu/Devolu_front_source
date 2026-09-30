import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { AnnuaireStore } from '../../../core/annuaire/annuaire.store';
import { Carte } from '../../../ui/carte/carte';
import { CasStore } from '../cas.store';
import { PrenomPipe } from '../prenom.pipe';
import { calculerLayout } from './arbre.layout';

/** Rayon d'un sommet. */
const R = 20;
/** Marges intérieures du dessin. */
const MARGE_X = 70;
const MARGE_HAUT = 34;
const MARGE_BAS = 58;
/** Hauteur, sous un parent, de la barre de fratrie : sous son étiquette, au-dessus des enfants
 * (l'écart entre générations est de 140 dans `arbre.layout.ts`). */
const BARRE_FRATRIE = 84;
/** Point de départ d'une descente depuis un parent seul : sous son étiquette, jamais à travers. */
const SOUS_ETIQUETTE = R + 34;

type Role = 'defunt' | 'decede' | 'vivant';

interface SommetRendu {
  readonly ref: string;
  readonly x: number;
  readonly y: number;
  readonly role: Role;
  readonly conjoint: boolean;
  readonly handicap: boolean;
  readonly annotation: string | null;
}

interface UnionRendue {
  readonly cle: string;
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
  readonly pacs: boolean;
}

interface RenduArbre {
  readonly sommets: readonly SommetRendu[];
  readonly unions: readonly UnionRendue[];
  /** Un tracé SVG par fratrie : descente depuis les parents, barre, descentes vers les enfants. */
  readonly filiations: readonly { readonly cle: string; readonly d: string }[];
  readonly largeur: number;
  readonly hauteur: number;
}

const VIDE: RenduArbre = { sommets: [], unions: [], filiations: [], largeur: 0, hauteur: 0 };

/**
 * L'arbre familial : un SVG rendu entièrement par Angular (`@for`), dont `d3-hierarchy` ne fait
 * que calculer les positions (`arbre.layout.ts`, jamais `d3-selection` — laisser d3 toucher au DOM
 * créerait un second système de rendu que la détection de changement zoneless ne verrait jamais).
 *
 * **Le tracé suit la convention des arbres généalogiques**, pas celle d'un graphe : deux époux sont
 * reliés par un trait horizontal (plein pour un mariage, pointillé pour un Pacs) ; leurs enfants
 * descendent du milieu de ce trait vers une barre de fratrie, puis chacun vers son sommet. La
 * première version reliait chaque parent à chaque enfant par une diagonale : dès qu'un couple avait
 * deux enfants, les traits se croisaient en X — constaté sur la première capture d'écran réelle —
 * et une descente passait en travers de l'étiquette du parent. Les traits sont désormais tous
 * orthogonaux et partent **sous** les étiquettes.
 *
 * Chaque sommet porte lui-même les détails qui comptent pour la succession : un **†** pour toute
 * personne décédée, un remplissage d'alerte réservé au seul défunt, un anneau pour le conjoint, un
 * badge **H** pour le handicap, l'initiale du prénom au centre — et, sur l'écran de résultat, une
 * annotation (sa part, ses droits) sous son prénom. Chaque détail est doublé d'un `<title>` et d'une
 * légende : jamais une couleur seule censée porter un sens que rien d'autre ne confirme.
 *
 * Le dessin garde sa taille naturelle et ne se réduit que s'il déborde de son conteneur
 * (`max-width: 100%`) : un arbre large n'est plus rogné, un arbre de deux personnes n'est pas
 * agrandi jusqu'à l'absurde.
 */
@Component({
  selector: 'dv-arbre-familial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Carte, PrenomPipe],
  templateUrl: './arbre-familial.html',
})
export class ArbreFamilial {
  private readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);

  /** Titre de la carte — l'écran de résultat parle de « Qui hérite de quoi ». */
  readonly dvTitre = input('Arbre familial');
  /** Une ligne sous le prénom de certains sommets (ex. « ⅜ · 15 694 € » sur l'écran de résultat). */
  readonly dvAnnotations = input<Readonly<Record<string, string>> | null>(null);

  protected readonly r = R;

  protected readonly rendu = computed<RenduArbre>(() => {
    const personnes = this.cas.personnes();
    const liensEnfant = this.cas.liensEnfant();
    const liensConjoint = this.cas.liensConjoint();
    const liensPacs = this.cas.liensPacs();
    const layout = calculerLayout(personnes, liensEnfant, liensConjoint, liensPacs);
    if (layout.noeuds.length === 0) {
      return VIDE;
    }

    const minX = Math.min(...layout.noeuds.map((n) => n.x));
    const maxX = Math.max(...layout.noeuds.map((n) => n.x));
    const minY = Math.min(...layout.noeuds.map((n) => n.y));
    const maxY = Math.max(...layout.noeuds.map((n) => n.y));
    const px = (x: number) => x - minX + MARGE_X;
    const py = (y: number) => y - minY + MARGE_HAUT + R;
    const position = new Map(layout.noeuds.map((n) => [n.ref, { x: px(n.x), y: py(n.y) }]));

    const defunt = this.cas.defunt();
    const conjoint = this.cas.conjointRef();
    const annotations = this.dvAnnotations() ?? {};
    const sommets: SommetRendu[] = personnes
      .filter((p) => position.has(p.ref))
      .map((p) => {
        const { x, y } = position.get(p.ref)!;
        return {
          ref: p.ref,
          x,
          y,
          role: p.ref === defunt ? 'defunt' : p.vivant === false ? 'decede' : 'vivant',
          conjoint: p.ref === conjoint,
          handicap: p.handicap === true,
          annotation: annotations[p.ref] ?? null,
        };
      });

    // Couples : mariages puis Pacs, seulement si les deux sont dessinés.
    const couples = new Set<string>();
    const unions: UnionRendue[] = [];
    const ajouterUnion = (a: string, b: string, pacs: boolean) => {
      const pa = position.get(a);
      const pb = position.get(b);
      if (!pa || !pb) return;
      couples.add([a, b].sort().join('|'));
      const [gauche, droite] = pa.x <= pb.x ? [pa, pb] : [pb, pa];
      unions.push({
        cle: `${a}|${b}`,
        x1: gauche.x + R + 4,
        x2: droite.x - R - 4,
        y: gauche.y,
        pacs,
      });
    };
    for (const l of liensConjoint) ajouterUnion(l.epoux_a, l.epoux_b, false);
    for (const l of liensPacs) ajouterUnion(l.partenaire_a, l.partenaire_b, true);

    // Fratries : les enfants regroupés par l'ensemble exact de leurs parents dessinés.
    const parentsDe = new Map<string, string[]>();
    for (const l of liensEnfant) {
      if (!position.has(l.enfant) || !position.has(l.parent)) continue;
      const parents = parentsDe.get(l.enfant) ?? [];
      if (!parents.includes(l.parent)) parents.push(l.parent);
      parentsDe.set(l.enfant, parents);
    }
    const fratries = new Map<string, { parents: string[]; enfants: string[] }>();
    for (const [enfant, parents] of parentsDe) {
      const cle = [...parents].sort().join('|');
      const fratrie = fratries.get(cle) ?? { parents: [...parents].sort(), enfants: [] };
      fratrie.enfants.push(enfant);
      fratries.set(cle, fratrie);
    }

    const filiations: { cle: string; d: string }[] = [];
    for (const [cle, { parents, enfants }] of fratries) {
      const posParents = parents.map((p) => position.get(p)!);
      const posEnfants = enfants.map((e) => position.get(e)!);
      const yParent = Math.min(...posParents.map((p) => p.y));
      const enCouple = parents.length === 2 && couples.has(cle);

      // Point de départ : le milieu du trait d'union pour un couple, le dessous de l'étiquette
      // sinon. Deux parents *non* mariés ni pacsés : on part du milieu, sous leurs étiquettes.
      const xDepart = posParents.reduce((s, p) => s + p.x, 0) / posParents.length;
      const yDepart = enCouple ? yParent : yParent + SOUS_ETIQUETTE;
      const yBarre = yParent + BARRE_FRATRIE;
      const xs = [xDepart, ...posEnfants.map((e) => e.x)];
      const segments = [
        `M ${xDepart} ${yDepart} V ${yBarre}`,
        `M ${Math.min(...xs)} ${yBarre} H ${Math.max(...xs)}`,
        ...posEnfants.map((e) => `M ${e.x} ${yBarre} V ${e.y - R - 3}`),
      ];
      filiations.push({ cle, d: segments.join(' ') });
    }

    const aDesAnnotations = sommets.some((s) => s.annotation !== null);
    return {
      sommets,
      unions,
      filiations,
      largeur: maxX - minX + 2 * MARGE_X,
      hauteur: maxY - minY + MARGE_HAUT + 2 * R + MARGE_BAS + (aDesAnnotations ? 16 : 0),
    };
  });

  /** L'initiale affichée au centre du sommet — rien plutôt qu'un « ? » tant qu'aucun prénom n'est
   * saisi : un disque vide dit « à nommer » sans rien inventer. */
  protected initiale(ref: string): string {
    const prenom = this.annuaire.prenoms()[ref]?.trim();
    return prenom ? prenom.charAt(0).toUpperCase() : '';
  }

  /** Résumé du sommet pour `<title>` (info-bulle native + lecteurs d'écran) — les mêmes détails
   * que les badges visuels, en phrases, pour qui ne peut pas ou ne veut pas les décoder à l'œil. */
  protected resume(sommet: SommetRendu): string {
    const parties: string[] = [
      sommet.role === 'defunt' ? 'défunt' : sommet.role === 'decede' ? 'décédé(e)' : 'vivant(e)',
    ];
    if (sommet.conjoint) parties.push('conjoint du défunt');
    if (sommet.handicap) parties.push('en situation de handicap');
    if (sommet.annotation) parties.push(sommet.annotation);
    return parties.join(', ');
  }
}
