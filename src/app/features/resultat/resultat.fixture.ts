import { SimulationResponse } from '../../core/api/devolu-api';

/**
 * Fixture de test partagée entre `resultat.spec.ts` et `aucun-montant-sans-preuve.spec.ts` (pas de
 * duplication du même cas dans deux fichiers). Les chiffres viennent tels quels du bloc `attendu`
 * du cas de référence backend (`Devolu_back_source/eval/cases/01-socle.json`) — hand-mappés vers
 * la forme `SimulationResponse` de l'API, dont les noms de champs diffèrent de ceux du cas de
 * référence (ex. `total_droits` → `fiscalite.total`, `droits_par_heritier` →
 * `fiscalite.par_heritier`, voir la consigne F4). Les `LigneCalcul` (libellé/opération/article/
 * version/détail) sont reconstituées à la main : le fichier de cas de référence ne porte que
 * `libelle`/`montant`/`article`, pas le format complet `LigneCalculOut` — seules les valeurs qui
 * comptent pour les tests (les montants) sont fidèles à `attendu`.
 *
 * Fichier `.ts` ordinaire, volontairement **pas** `.spec.ts` : Vitest (via le builder Angular,
 * voir `angular.json`) ne collecte que `*.spec.ts` comme fichiers de test, donc ce fichier n'est
 * jamais exécuté lui-même — seulement importé.
 */
export const REPONSE_CAS_01_SOCLE: SimulationResponse = {
  millesime_referentiel: '2026-09-15',
  mentions_legales: {
    texte:
      "Simulation informative, produite par un moteur déterministe sans valeur juridique opposable. Elle ne remplace pas la consultation d'un notaire ou d'un conseiller en gestion de patrimoine avant toute décision.",
  },
  devolution: {
    defunt: 'paul',
    variantes: [
      {
        // Ce que renvoie réellement l'API : un code, que l'écran traduit (`presentation.ts`). Une
        // version antérieure de cette fixture portait un libellé déjà rédigé, ce qui masquait la
        // fuite du code « quart_pp » à l'écran (constatée sur la première capture réelle).
        libelle: 'quart_pp',
        reserve: '1/2',
        quotite_disponible: '1/2',
        heritiers: [
          {
            ref: 'claire',
            lien_parente: 'conjoint',
            degre: 0,
            quote_part: '1/4',
            fondement_article: 'C. civ. art. 757',
            demembrement: 'pleine_propriete',
            souche: null,
            represente: false,
          },
          {
            ref: 'alice',
            lien_parente: 'enfant',
            degre: 1,
            quote_part: '3/8',
            fondement_article: 'C. civ. art. 734',
            demembrement: 'pleine_propriete',
            souche: null,
            represente: false,
          },
          {
            ref: 'bruno',
            lien_parente: 'enfant',
            degre: 1,
            quote_part: '3/8',
            fondement_article: 'C. civ. art. 734',
            demembrement: 'pleine_propriete',
            souche: null,
            represente: false,
          },
        ],
      },
    ],
    configurations_non_gerees: [],
  },
  liquidation: {
    masse_civile: {
      actif_net: '500000',
      donations_reunies: '0',
      total: '500000',
      lignes: [
        {
          libelle: 'Moitié du bien commun revenant à la succession',
          montant: '500000',
          operation: 'constat',
          article: 'C. civ. art. 1401',
          article_version: '2026-01-01',
          detail: 'Bien commun de 1 000 000 € : la succession ne comprend que la part de Paul.',
          url_source: null,
        },
      ],
    },
    masse_partageable: '500000',
    parts_brutes: { claire: '125000', alice: '187500', bruno: '187500' },
    lignes: [],
  },
  fiscalite: {
    assiette_fiscale: '500000',
    par_heritier: [
      {
        heritier_ref: 'claire',
        lien_parente: 'conjoint',
        part_brute: '125000',
        abattement_residuel: '125000',
        part_taxable: '0',
        droits_dus: '0',
        lignes: [
          {
            libelle: 'Exonération totale du conjoint survivant',
            montant: '0',
            operation: 'exoneration',
            article: 'CGI art. 796-0 bis',
            article_version: '2026-01-01',
            detail: 'Le conjoint survivant est totalement exonéré de droits de succession.',
            url_source: 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006308039',
          },
        ],
      },
      {
        heritier_ref: 'alice',
        lien_parente: 'enfant',
        part_brute: '187500',
        abattement_residuel: '100000',
        part_taxable: '87500',
        droits_dus: '15694.35',
        lignes: [
          {
            libelle: 'Abattement ligne directe',
            montant: '100000',
            operation: 'abattement',
            article: 'CGI art. 779, I',
            article_version: '2026-01-01',
            detail: 'Abattement de 100 000 € applicable entre parent et enfant.',
            url_source: null,
          },
          {
            libelle: 'Barème progressif (tranches art. 777)',
            montant: '15694.35',
            operation: 'tranche',
            article: 'CGI art. 777, Tableau I',
            article_version: '2026-01-01',
            detail: 'Somme des quatre tranches du barème appliquées à 87 500 €.',
            url_source: null,
          },
        ],
      },
      {
        heritier_ref: 'bruno',
        lien_parente: 'enfant',
        part_brute: '187500',
        abattement_residuel: '100000',
        part_taxable: '87500',
        droits_dus: '15694.35',
        lignes: [
          {
            libelle: 'Abattement ligne directe',
            montant: '100000',
            operation: 'abattement',
            article: 'CGI art. 779, I',
            article_version: '2026-01-01',
            detail: 'Abattement de 100 000 € applicable entre parent et enfant.',
            url_source: null,
          },
          {
            libelle: 'Barème progressif (tranches art. 777)',
            montant: '15694.35',
            operation: 'tranche',
            article: 'CGI art. 777, Tableau I',
            article_version: '2026-01-01',
            detail: 'Somme des quatre tranches du barème appliquées à 87 500 €.',
            url_source: null,
          },
        ],
      },
    ],
    total: '31388.70',
    lignes: [],
  },
  avertissement: null,
};
