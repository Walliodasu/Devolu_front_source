import cas03 from '../fixtures/cas/03-representation-une-souche.json';
import cas04 from '../fixtures/cas/04-representation-deux-niveaux.json';
import { transformerCasReference } from '../fixtures/transformer';
import { calculerLayout } from './arbre.layout';

describe('calculerLayout', () => {
  it('retourne un layout vide sans personnes', () => {
    expect(calculerLayout([], [], [], [])).toEqual({
      noeuds: [],
      liensFiliation: [],
      liensConjugaux: [],
    });
  });

  it('positionne chaque personne exactement une fois', () => {
    const requete = transformerCasReference(cas03 as never);
    const layout = calculerLayout(
      requete.famille.personnes,
      requete.famille.liens_enfant ?? [],
      requete.famille.liens_conjoint ?? [],
      requete.famille.liens_pacs ?? [],
    );
    const refsPositionnees = layout.noeuds.map((n) => n.ref).sort();
    const refsAttendues = requete.famille.personnes.map((p) => p.ref).sort();
    expect(refsPositionnees).toEqual(refsAttendues);
  });

  it("le cas « une souche » (03) place les petits-enfants d'un enfant prédécédé plus bas que les enfants vivants", () => {
    // paul (défunt) a trois enfants : alice, chloé (vivantes), bruno (prédécédé, représenté par
    // ses propres enfants léa et tom). La lisibilité de la représentation exige que léa/tom
    // apparaissent à un niveau (y) strictement inférieur à celui d'alice/chloé — sans quoi la
    // souche ne se distingue pas visuellement des enfants directs.
    const requete = transformerCasReference(cas03 as never);
    const layout = calculerLayout(
      requete.famille.personnes,
      requete.famille.liens_enfant ?? [],
      requete.famille.liens_conjoint ?? [],
      requete.famille.liens_pacs ?? [],
    );
    const yDe = (ref: string) => layout.noeuds.find((n) => n.ref === ref)?.y;

    expect(yDe('alice')).toBe(yDe('chloe'));
    expect(yDe('lea')).toBe(yDe('tom'));
    expect(yDe('lea')).toBeGreaterThan(yDe('alice') as number);
  });

  it('le cas « deux niveaux » (04) empile trois générations de descendance en ligne droite', () => {
    // paul → {alice, bruno} (enfants directs, même niveau) → bruno → tom (prédécédé) → tom →
    // {nina, leo} : trois générations de représentation successives sous bruno, le cas le plus
    // profond du jeu de référence.
    const requete = transformerCasReference(cas04 as never);
    const layout = calculerLayout(
      requete.famille.personnes,
      requete.famille.liens_enfant ?? [],
      requete.famille.liens_conjoint ?? [],
      requete.famille.liens_pacs ?? [],
    );
    const yDe = (ref: string) => layout.noeuds.find((n) => n.ref === ref)?.y as number;

    expect(yDe('bruno')).toBe(yDe('alice'));
    expect(yDe('tom')).toBeGreaterThan(yDe('bruno'));
    expect(yDe('nina')).toBeGreaterThan(yDe('tom'));
    expect(yDe('leo')).toBe(yDe('nina'));
  });

  it('place un conjoint sans parent connu au même niveau que son époux', () => {
    // 12-bel-enfant.json : paul et claire sont conjoints, claire n'a aucun parent enregistré dans
    // liens_enfant — elle doit tout de même apparaître au même niveau (y) que paul, jamais
    // rattachée arbitrairement à la racine à un niveau différent.
    const layout = calculerLayout(
      [
        { ref: 'paul', vivant: false, handicap: false, date_naissance: null },
        { ref: 'claire', vivant: true, handicap: false, date_naissance: null },
      ],
      [],
      [{ epoux_a: 'paul', epoux_b: 'claire', regime: 'separation_de_biens' }],
      [],
    );
    const yDe = (ref: string) => layout.noeuds.find((n) => n.ref === ref)?.y;
    expect(yDe('paul')).toBe(yDe('claire'));
  });

  it('relie chaque lien de filiation à ses deux personnes positionnées', () => {
    const requete = transformerCasReference(cas03 as never);
    const layout = calculerLayout(
      requete.famille.personnes,
      requete.famille.liens_enfant ?? [],
      requete.famille.liens_conjoint ?? [],
      requete.famille.liens_pacs ?? [],
    );
    expect(layout.liensFiliation).toHaveLength((requete.famille.liens_enfant ?? []).length);
  });

  it('ignore un lien qui référence une personne absente plutôt que de planter', () => {
    const layout = calculerLayout(
      [{ ref: 'p1', vivant: true, handicap: false, date_naissance: null }],
      [{ enfant: 'p1', parent: 'inconnu' }],
      [],
      [],
    );
    expect(layout.noeuds).toHaveLength(1);
    expect(layout.liensFiliation).toHaveLength(0);
  });

  it('ne perd personne quand un conjoint est aussi (à tort) déclaré enfant de l’autre conjoint', () => {
    // Saisie incohérente mais pas rejetée par le formulaire (lien-form.ts ne l'empêche pas) :
    // p1 est à la fois conjoint ET enfant de p2. Sans garde anti-cycle dans
    // `calculerParentIdDeMiseEnPage`, p2 devient son propre parentId de mise en page, personne ne
    // reste rattaché à la racine synthétique, et les deux personnes disparaissent du rendu.
    const layout = calculerLayout(
      [
        { ref: 'p1', vivant: true, handicap: false, date_naissance: null },
        { ref: 'p2', vivant: true, handicap: false, date_naissance: null },
      ],
      [{ enfant: 'p1', parent: 'p2' }],
      [{ epoux_a: 'p1', epoux_b: 'p2', regime: 'separation_de_biens' }],
      [],
    );
    expect(layout.noeuds.map((n) => n.ref).sort()).toEqual(['p1', 'p2']);
  });
});
