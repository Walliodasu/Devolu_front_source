import { grouperMilliers, normaliserSaisie } from './bien-form';

const FINE = String.fromCharCode(0x202f);

describe('saisie de la valeur d’un bien', () => {
  it('affiche les milliers groupés, sans toucher à la valeur', () => {
    expect(grouperMilliers('800000')).toBe(`800${FINE}000`);
    expect(grouperMilliers('1250000.5')).toBe(`1${FINE}250${FINE}000,5`);
    expect(grouperMilliers('950')).toBe('950');
    expect(grouperMilliers('')).toBe('');
  });

  it('renvoie à l’API une valeur sans espaces, au point décimal', () => {
    expect(normaliserSaisie('350 000')).toBe('350000');
    expect(normaliserSaisie(`1${FINE}250${FINE}000,50`)).toBe('1250000.50');
    expect(normaliserSaisie('12 000')).toBe('12000');
  });

  it('un aller-retour affichage → saisie redonne la valeur d’origine', () => {
    for (const valeur of ['800000', '1250000.5', '0']) {
      expect(normaliserSaisie(grouperMilliers(valeur))).toBe(valeur);
    }
  });
});
