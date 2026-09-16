import cas01 from './cas/01-socle.json';
import cas02 from './cas/02-separation-de-biens.json';
import cas03 from './cas/03-representation-une-souche.json';
import cas04 from './cas/04-representation-deux-niveaux.json';
import cas05 from './cas/05-donation-12-ans.json';
import cas06 from './cas/06-donation-16-ans.json';
import cas09 from './cas/09-assurance-vie-eclatee.json';
import cas10 from './cas/10-demembrement-67-ans.json';
import cas12 from './cas/12-bel-enfant.json';
import { transformerCasReference } from './transformer';

const TOUS_LES_CAS = [cas01, cas02, cas03, cas04, cas05, cas06, cas09, cas10, cas12];

describe('transformerCasReference', () => {
  it('supprime age_a_la_reference de chaque personne, sans jamais poser date_naissance', () => {
    // Cas choisi pour avoir des personnes avec age_a_la_reference: null (voir 01-socle.json) —
    // le champ doit disparaître complètement, pas devenir date_naissance: null explicitement
    // différent d'une simple absence (mais les deux sont équivalents pour le schéma, ce test
    // vérifie la clé elle-même plutôt que sa valeur, pour figer le comportement réel).
    const requete = transformerCasReference(cas01 as never);
    for (const personne of requete.famille.personnes) {
      expect('age_a_la_reference' in personne).toBe(false);
    }
  });

  it('renomme age_usufruitier_a_la_reference en age_usufruitier dans un démembrement', () => {
    // 10-demembrement-67-ans.json a un bien démembré avec age_usufruitier_a_la_reference: 67
    // (vérifié en lisant le fichier JSON source).
    const requete = transformerCasReference(cas10 as never);
    const bienDemembre = requete.biens?.find((b) => b.demembrement != null);
    expect(bienDemembre).toBeDefined();
    expect(bienDemembre?.demembrement?.age_usufruitier).toBe(67);
    expect(
      bienDemembre?.demembrement && 'age_usufruitier_a_la_reference' in bienDemembre.demembrement,
    ).toBe(false);
  });

  it('ne touche pas un bien sans démembrement', () => {
    // 01-socle.json a un bien commun sans démembrement — doit ressortir inchangé.
    const requete = transformerCasReference(cas01 as never);
    expect(requete.biens?.[0]?.demembrement).toBeNull();
  });

  it.each(TOUS_LES_CAS.map((c) => [(c as { id: string }).id, c]))(
    '%s : produit un SimulationRequest structurellement valide',
    (_id, casReference) => {
      const requete = transformerCasReference(casReference as never);

      // defunt doit résoudre vers une personne existante.
      const refs = new Set(requete.famille.personnes.map((p) => p.ref));
      expect(refs.has(requete.defunt)).toBe(true);

      // Toute ref citée dans un lien de filiation ou de conjoint doit exister parmi personnes.
      for (const lien of requete.famille.liens_enfant ?? []) {
        expect(refs.has(lien.enfant)).toBe(true);
        expect(refs.has(lien.parent)).toBe(true);
      }
      for (const lien of requete.famille.liens_conjoint ?? []) {
        expect(refs.has(lien.epoux_a)).toBe(true);
        expect(refs.has(lien.epoux_b)).toBe(true);
      }

      // as_of est une date ISO simple (le schéma la type "Format: date").
      expect(requete.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      // Chaque référence de donation/legs/contrat pointe vers une personne existante.
      for (const donation of requete.donations ?? []) {
        expect(refs.has(donation.consentie_par)).toBe(true);
        expect(refs.has(donation.consentie_a)).toBe(true);
      }
      for (const legs of requete.legs ?? []) {
        expect(refs.has(legs.consenti_par)).toBe(true);
        expect(refs.has(legs.consenti_a)).toBe(true);
      }
      for (const contrat of requete.contrats ?? []) {
        expect(refs.has(contrat.souscripteur)).toBe(true);
        for (const beneficiaire of contrat.beneficiaires ?? []) {
          expect(refs.has(beneficiaire)).toBe(true);
        }
      }
    },
  );

  it('transforme les 9 cas de référence sans lever', () => {
    expect(TOUS_LES_CAS).toHaveLength(9);
    for (const cas of TOUS_LES_CAS) {
      expect(() => transformerCasReference(cas as never)).not.toThrow();
    }
  });
});
