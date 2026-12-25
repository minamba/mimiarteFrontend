import { translate } from '../../i18n/I18nProvider';
import { tk } from '../../i18n/keys';

// Informations de l'entreprise reprises dans les pages légales (mentions légales, CGV, confidentialité, cookies).
// UN SEUL ENDROIT À REMPLIR : tant qu'une valeur vaut null, la page affiche « [… à compléter] » surligné.
// Ne rien inventer ici : chaque valeur doit être exacte (Kbis / avis de situation INSEE, contrat d'hébergement…).

export const LEGAL_UPDATED_AT = '2026-12-25';

export const LEGAL_INFO = {
  // --- Éditeur (entreprise individuelle : franchise en base de TVA, art. 293 B du CGI)
  brand: 'Mimiarte',
  tradeName: 'Mins Corp',
  siteName: 'MimiArte',
  ownerName: 'Minanba Camara',          // Prénom et nom de l'entrepreneur, ex. « Jean Dupont »
  // Valeurs traduites à l'affichage (pages légales dans les autres langues) : lues dans la langue courante.
  get legalForm() { return translate(tk('Entrepreneur individuel (micro-entreprise)')); },
  siret: '924 291 800 00010',              // 14 chiffres
  rcsOrRne: 'RNE, SIREN 924 291 800',           // ex. « Immatriculé au RNE » ou « RCS Paris 123 456 789 »
  address: '8 rue André Lalande, 91000 Évry-Courcouronnes, France',            // Adresse postale complète du siège
  email: 'support@mimiarte.com',   // boîte « Support » de la messagerie
  phone: null,              // facultatif (sinon laisser null : la ligne n'est pas affichée)
  publicationDirector: 'Minanba Camara', // en général l'entrepreneur lui-même
  vatNotice: tk('TVA non applicable, art. 293 B du CGI'),   // clé de traduction (panier, commande)

  // --- Hébergement du site (art. 6 III LCEN : nom, adresse, téléphone de l'hébergeur)
  host: {
    name: 'IONOS SARL',             // ex. « IONOS SE »
    address: 'SARL au capital de 100 000 €, 7 place de la Gare, BP 70109, 57200 Sarreguemines Cedex, France, RCS Sarreguemines B 431 303 775, www.ionos.fr',
    phone: '09 70 80 89 11',
  },

  // --- Médiateur de la consommation (obligatoire, art. L612-1 du Code de la consommation)
  mediator: {
    name: 'CM2C — Centre de Médiation de la Consommation de Conciliateurs de Justice',             // ex. « CM2C », « Médicys »… (adhésion à faire)
    address: '49 rue de Ponthieu, 75008 Paris, 01 89 47 00 14, litiges@cm2c.net',
    website: 'https://www.cm2c.net/declarer-un-litige.php',
  },

  // --- Délais affichés dans les CGV
  get productionDelay() { return translate(tk('2 à 5 jours ouvrés')); },   // à confirmer avec le fabricant
  get deliveryDelay() { return translate(tk('3 à 8 jours ouvrés')); },     // UE et Monaco (décision de Min's du 23/12/2026 12:38)
  get shippingCountries() { return translate(tk('France métropolitaine, Belgique, Luxembourg et Monaco')); },
};

// Libellés affichés quand une valeur manque.
export const MISSING_LABELS = {
  ownerName: 'nom de l’entrepreneur',
  siret: 'SIRET',
  rcsOrRne: 'immatriculation (RNE ou RCS)',
  address: 'adresse postale',
  publicationDirector: 'directeur de la publication',
  'host.name': 'nom de l’hébergeur',
  'host.address': 'adresse de l’hébergeur',
  'host.phone': 'téléphone de l’hébergeur',
  'mediator.name': 'nom du médiateur',
  'mediator.address': 'adresse du médiateur',
  'mediator.website': 'site du médiateur',
};

export const legalValue = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), LEGAL_INFO);

// Valeurs encore vides (affichées dans l'admin ou les tests pour ne rien oublier avant la mise en ligne).
export const missingLegalFields = () => Object.keys(MISSING_LABELS).filter((k) => !legalValue(k));
