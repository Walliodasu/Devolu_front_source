import { grouperMilliers, interpreterMontant } from './bien-form';

const FINE = String.fromCharCode(0x202f);

describe('saisie de la valeur d’un bien', () => {
  it('affiche les milliers groupés, sans toucher à la valeur', () => {
    expect(grouperMilliers('800000')).toBe(`800${FINE}000`);
    expect(grouperMilliers('1250000.5')).toBe(`1${FINE}250${FINE}000,5`);
    expect(grouperMilliers(950)).toBe('950');
  });

  it('comprend les écritures françaises courantes', () => {
    expect(interpreterMontant('350 000')).toBe('350000');
    expect(interpreterMontant('350 000 €')).toBe('350000');
    expect(interpreterMontant(`1${FINE}250${FINE}000,50`)).toBe('1250000.50');
    expect(interpreterMontant('1.000.000')).toBe('1000000');
    expect(interpreterMontant('12,5')).toBe('12.5');
    expect(interpreterMontant('1.000,50')).toBe('1000.50');
    expect(interpreterMontant(`12${String.fromCharCode(0xa0)}000`)).toBe('12000');
  });

  it('refuse plutôt que de deviner', () => {
    for (const saisie of ['', 'abc', '-5000', '1.5.2', '1e6', '12,345', '350 000 $']) {
      expect(interpreterMontant(saisie)).toBeNull();
    }
  });

  it('un aller-retour affichage → saisie redonne la valeur d’origine', () => {
    for (const valeur of ['800000', '1250000.5', '0', '800000.00']) {
      expect(interpreterMontant(grouperMilliers(valeur))).toBe(valeur);
    }
  });
});
