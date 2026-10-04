import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AnnuaireStore } from '../../core/annuaire/annuaire.store';
import { Bascule } from '../../ui/bascule/bascule';
import { Bouton } from '../../ui/bouton/bouton';
import { Carte } from '../../ui/carte/carte';
import { Champ } from '../../ui/champ/champ';
import { Section } from '../../ui/section/section';
import { Segment } from '../../ui/segment/segment';
import { Vide } from '../../ui/vide/vide';
import { DemandeCalcul } from '../resultat/demande-calcul';
import { ArbreFamilial } from './arbre/arbre-familial';
import { BienForm, interpreterMontant } from './bien-form/bien-form';
import { CasStore } from './cas.store';
import { OptionConjoint, RegimeMatrimonial, SituationConjugale } from './cas.types';
import { EnfantForm } from './enfant-form/enfant-form';
import { EXEMPLES } from './fixtures/exemples';
import { PrenomPipe } from './prenom.pipe';
import { TransfertForm } from './transfert-form/transfert-form';

const OPTIONS_SITUATION = [
  { valeur: 'marie', libelle: 'Marié(e)' },
  { valeur: 'pacse', libelle: 'Pacsé(e)' },
  { valeur: 'aucun', libelle: 'Ni l’un ni l’autre' },
] as const;

const OPTIONS_REGIME = [
  { valeur: 'communaute_reduite_acquets', libelle: 'Communauté réduite aux acquêts' },
  { valeur: 'separation_de_biens', libelle: 'Séparation de biens' },
] as const;

const OPTIONS_757 = [
  { valeur: 'quart_pp', libelle: '¼ en pleine propriété' },
  { valeur: 'usufruit_total', libelle: 'L’usufruit de la totalité' },
  { valeur: 'non_exercee', libelle: 'Il n’a pas encore choisi' },
] as const;

/**
 * Le parcours de saisie d'un cas (F3), réorganisé autour de la famille et non du schéma de l'API.
 *
 * La version précédente transcrivait `SimulationRequest` champ par champ : on ajoutait des
 * « personnes », puis on construisait séparément des « liens familiaux » dans trois rubriques
 * FILIATION / CONJOINTS / PACS, chacune avec une paire de menus déroulants. Personne ne décrit une
 * famille comme ça. Le parcours suit désormais l'ordre dans lequel on la raconte : la personne
 * décédée, son conjoint, ses enfants, son patrimoine, ce qu'elle avait déjà transmis.
 *
 * Aucun terme de l'API n'affleure à l'écran : `as_of` s'appelle « date du décès » (c'est bien ce
 * qu'il désigne — il sélectionne la version du droit applicable, ADR-009), et aucune `ref` opaque
 * n'est jamais affichée (voir `PrenomPipe`).
 */
@Component({
  selector: 'dv-cas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ArbreFamilial,
    Bascule,
    BienForm,
    Bouton,
    Carte,
    Champ,
    EnfantForm,
    PrenomPipe,
    Section,
    Segment,
    TransfertForm,
    Vide,
  ],
  templateUrl: './cas.html',
})
export class Cas {
  protected readonly cas = inject(CasStore);
  private readonly annuaire = inject(AnnuaireStore);
  private readonly router = inject(Router);
  private readonly demandeCalcul = inject(DemandeCalcul);

  protected readonly optionsSituation = OPTIONS_SITUATION;
  protected readonly optionsRegime = OPTIONS_REGIME;
  protected readonly options757 = OPTIONS_757;
  protected readonly exemples = EXEMPLES;

  protected readonly exempleChoisi = signal('');

  constructor() {
    // Le défunt existe dès l'ouverture de l'écran : la première section demande son prénom, elle a
    // donc besoin d'une personne à nommer. Sans ça, il faudrait un bouton « créer le défunt »
    // avant de pouvoir écrire quoi que ce soit — une étape vide qui n'apprend rien à personne.
    this.cas.assurerDefunt();
  }

  protected readonly prenomDefunt = computed(() => {
    const ref = this.cas.defunt();
    return ref === null ? '' : (this.annuaire.prenoms()[ref] ?? '');
  });

  protected readonly prenomConjoint = computed(() => {
    const ref = this.cas.conjointRef();
    return ref === null ? '' : (this.annuaire.prenoms()[ref] ?? '');
  });

  /**
   * Ce qui empêche encore de calculer, en français et au pluriel près. Un bouton grisé sans
   * explication est une impasse : l'utilisateur voit qu'il ne peut pas avancer, jamais pourquoi.
   */
  protected readonly manques = computed(() => {
    const manques: string[] = [];
    if (!this.prenomDefunt().trim()) {
      manques.push('le prénom de la personne décédée');
    }
    if (!this.cas.asOf()) {
      manques.push('la date du décès');
    }
    const aConjoint = this.cas.conjointRef() !== null;
    if (!aConjoint && this.cas.enfantsDuFoyer().length === 0) {
      manques.push('au moins un héritier (un conjoint ou un enfant)');
    }
    if (
      this.cas.optionConjoint() === 'usufruit_total' &&
      this.cas.question757SePose() &&
      !this.cas.conjoint()?.date_naissance
    ) {
      manques.push("la date de naissance du conjoint, qui fixe la valeur de l'usufruit");
    }
    const naissance = this.cas.conjoint()?.date_naissance;
    if (naissance && this.cas.asOf() && naissance > this.cas.asOf()) {
      manques.push('une date de naissance du conjoint antérieure au décès');
    }
    if (
      this.cas.biens().some((b) => interpreterMontant(String(b.valeur_pleine_propriete)) === null)
    ) {
      manques.push('une valeur valide pour chaque bien (en euros, par exemple 350 000)');
    }
    return manques;
  });

  protected readonly peutCalculer = computed(() => this.manques().length === 0);

  protected nommerDefunt(prenom: string): void {
    const ref = this.cas.defunt();
    if (ref !== null) {
      this.nommer(ref, prenom);
    }
  }

  protected nommerConjoint(prenom: string): void {
    const ref = this.cas.conjointRef();
    if (ref !== null) {
      this.nommer(ref, prenom);
    }
  }

  private nommer(ref: string, prenom: string): void {
    const valeur = prenom.trim();
    if (valeur) {
      this.annuaire.nommer(ref, valeur);
    } else {
      this.annuaire.oublier(ref);
    }
  }

  protected definirNaissanceConjoint(date: string): void {
    const ref = this.cas.conjointRef();
    if (ref !== null) {
      this.cas.majPersonne(ref, { date_naissance: date || null });
    }
  }

  protected definirSituation(valeur: string): void {
    this.cas.definirSituationConjugale(valeur as SituationConjugale);
  }

  protected definirRegime(valeur: string): void {
    this.cas.definirRegimeMatrimonial(valeur as RegimeMatrimonial);
  }

  protected definirOption757(valeur: string): void {
    this.cas.definirOptionConjoint(valeur as OptionConjoint);
  }

  protected ajouterBien(): void {
    const proprietaire = this.cas.defunt();
    if (proprietaire !== null) {
      this.cas.ajouterBien(proprietaire);
    }
  }

  /**
   * Charge un des neuf cas de référence du backend dans le formulaire. Les fixtures portent des
   * `ref` déjà lisibles (`paul`, `claire`) mais aucun prénom au sens de l'annuaire : `EXEMPLES`
   * fournit les deux, et le store les pose ensemble pour que l'écran affiche des prénoms et non
   * des références.
   */
  protected chargerExemple(): void {
    const exemple = this.exemples.find((e) => e.id === this.exempleChoisi());
    if (exemple) {
      this.cas.chargerExemple(exemple.requete(), exemple.prenoms());
    }
  }

  protected calculer(): void {
    if (!this.peutCalculer()) {
      return;
    }
    this.demandeCalcul.demander();
    void this.router.navigate(['/resultat']);
  }
}
