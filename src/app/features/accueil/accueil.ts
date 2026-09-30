import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { depuisApi } from '../../domain/montant';
import { BadgeArticle } from '../../ui/badge-article/badge-article';
import { Bouton } from '../../ui/bouton/bouton';
import { MontantPipe } from '../../ui/montant.pipe';
import { CasStore } from '../cas/cas.store';
import { EXEMPLES } from '../cas/fixtures/exemples';
import { DemandeCalcul } from '../resultat/demande-calcul';

interface ExempleVitrine {
  readonly id: string;
  readonly titre: string;
  readonly description: string;
}

interface LigneApercu {
  readonly libelle: string;
  readonly article: string;
  readonly montant: string;
}

/**
 * La page d'accueil : ce que fait Dévolu, en une phrase, et une démonstration en un clic.
 *
 * Il n'y en avait pas — `/` redirigeait vers le formulaire de saisie, et la première chose qu'on
 * voyait du produit était un champ « Prénom » vide. Or ce qui distingue ce simulateur ne se devine
 * pas depuis un formulaire : c'est que chaque montant du résultat se justifie, article à
 * l'appui. L'aperçu de preuve ci-dessous le montre avant même qu'on ait saisi quoi que ce soit.
 *
 * Les exemples chargent un cas de référence **et** lancent le calcul : c'est une action
 * explicite de l'utilisateur (un clic sur « Voir le résultat »), donc compatible avec la règle de
 * `Resultat`, qui ne calcule jamais sur simple arrivée sur la page — voir `DemandeCalcul`.
 */
@Component({
  selector: 'dv-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeArticle, Bouton, MontantPipe, RouterLink],
  templateUrl: './accueil.html',
})
export class Accueil {
  private readonly cas = inject(CasStore);
  private readonly demandeCalcul = inject(DemandeCalcul);
  private readonly router = inject(Router);

  protected readonly depuisApi = depuisApi;

  /** Le calcul des droits d'Alice dans le cas de référence 01 (conjoint et deux enfants communs,
   * bien commun d'1 000 000 €) — valeurs vérifiées à la main contre le CGI et testées côté backend,
   * reproduites telles quelles plutôt qu'inventées pour l'illustration. */
  protected readonly apercu: readonly LigneApercu[] = [
    { libelle: 'Part reçue par Alice', article: 'C. civ. art. 757', montant: '187500' },
    { libelle: 'Abattement en ligne directe', article: 'CGI art. 779, I', montant: '-100000' },
    { libelle: 'Tranche jusqu’à 8 072 € à 5 %', article: 'CGI art. 777', montant: '403.60' },
    { libelle: 'Tranche jusqu’à 12 109 € à 10 %', article: 'CGI art. 777', montant: '403.70' },
    { libelle: 'Tranche jusqu’à 15 932 € à 15 %', article: 'CGI art. 777', montant: '573.45' },
    { libelle: 'Tranche au-delà, à 20 %', article: 'CGI art. 777', montant: '14313.60' },
  ];

  protected readonly exemples: readonly ExempleVitrine[] = [
    {
      id: '01',
      titre: 'Un conjoint, deux enfants',
      description:
        'La situation la plus courante : le conjoint est exonéré, les enfants se partagent le reste.',
    },
    {
      id: '04',
      titre: 'Représentation sur deux générations',
      description:
        'Un fils et un petit-fils décédés avant le défunt : les arrière-petits-enfants héritent à leur place.',
    },
    {
      id: '12',
      titre: 'Un bel-enfant légataire',
      description:
        'L’enfant du conjoint n’hérite de rien par la loi : seul un legs peut lui transmettre, taxé à 60 %.',
    },
    {
      id: '09',
      titre: 'Une assurance-vie',
      description:
        'Des primes versées avant et après 70 ans ne suivent pas les mêmes règles fiscales.',
    },
  ];

  protected voirExemple(id: string): void {
    const exemple = EXEMPLES.find((e) => e.id === id);
    if (!exemple) {
      return;
    }
    this.cas.chargerExemple(exemple.requete(), exemple.prenoms());
    this.demandeCalcul.demander();
    void this.router.navigate(['/resultat']);
  }
}
