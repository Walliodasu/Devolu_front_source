import { nommerDansTexte } from './nommer-dans-texte';

describe('nommerDansTexte', () => {
  const prenoms = { alice: 'Alice', bruno: 'Bruno', leo: 'Léo', 'anne-marie': 'Anne-Marie' };

  it('élide « de » devant une voyelle, le garde devant une consonne', () => {
    expect(nommerDansTexte('Part brute de alice', prenoms)).toBe("Part brute d'Alice");
    expect(nommerDansTexte('Part brute de bruno', prenoms)).toBe('Part brute de Bruno');
  });

  it('remplace la forme repr() de Python', () => {
    expect(nommerDansTexte("le conjoint 'bruno' recueille", prenoms)).toBe(
      'le conjoint Bruno recueille',
    );
  });

  it('ne remplace qu’un mot entier', () => {
    expect(nommerDansTexte('leonard et leo', prenoms)).toBe('leonard et Léo');
    expect(nommerDansTexte('enfant représenté (anne-marie)', prenoms)).toBe(
      'enfant représenté (Anne-Marie)',
    );
  });

  it('laisse intacte une ref sans prénom, et un texte sans ref', () => {
    expect(nommerDansTexte('Part brute de p7', prenoms)).toBe('Part brute de p7');
    expect(nommerDansTexte('Tranche de 0 à 8 072 € à 5 %', prenoms)).toBe(
      'Tranche de 0 à 8 072 € à 5 %',
    );
  });

  it('n’élide pas un « de » qui termine un autre mot', () => {
    expect(nommerDansTexte('succède alice', prenoms)).toBe('succède Alice');
  });

  it('ne réécrit jamais un prénom déjà substitué', () => {
    expect(nommerDansTexte('p1 et p2', { p1: 'p2', p2: 'Zoé' })).toBe('p2 et Zoé');
  });

  it('élide devant Yves, pas devant Yann ni un h', () => {
    const autres = { y1: 'Yves', y2: 'Yann', h1: 'Hugo' };
    expect(nommerDansTexte('de y1, de y2, de h1', autres)).toBe("d'Yves, de Yann, de Hugo");
  });
});
