import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// Les quatre pages légales. Chaque page : titre, chapeau, sections (ancres du sommaire).
// Les informations de l'entreprise viennent de lib/content/legal/legalInfo.js (<F k="…" />).

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// ------------------------------------------------------------------------------------------------ Mentions légales
const mentions = {
  slug: 'mentions-legales',
  title: 'Mentions légales',
  intro: 'Informations sur l’éditeur et l’hébergeur du site mimiarte.com, conformément à l’article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique.',
  sections: [
    {
      id: 'editeur', title: 'Éditeur du site',
      body: (
        <dl className="legal__card">
          <div><dt>Nom commercial</dt><dd>{I.tradeName}</dd></div>
          <div><dt>Nom du site</dt><dd>{I.siteName}</dd></div>
          <div><dt>Exploitant</dt><dd><F k="ownerName" />, {I.legalForm}</dd></div>
          <div><dt>SIRET</dt><dd><F k="siret" /></dd></div>
          <div><dt>Immatriculation</dt><dd>Immatriculé au Registre national des entreprises (RNE) sous le SIREN 924 291 800, depuis le 20/11/2023</dd></div>
          <div><dt>Adresse</dt><dd><F k="address" /></dd></div>
          <div><dt>E-mail</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>Téléphone</dt><dd>{I.phone}</dd></div>}
          <div><dt>TVA</dt><dd>{I.vatNotice}</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: 'Directeur de la publication',
      body: <p><F k="publicationDirector" />.</p>,
    },
    {
      id: 'hebergeur', title: 'Hébergeur',
      body: (
        <dl className="legal__card">
          <div><dt>Société</dt><dd><F k="host.name" /></dd></div>
          <div><dt>Adresse</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>Téléphone</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: 'Propriété intellectuelle',
      body: (
        <>
          <p>
            Les œuvres présentées sur le site, leurs titres, les textes, le logo {I.brand}, la charte graphique et
            l’ensemble des contenus sont la propriété de l’éditeur. Les œuvres sont créées par {I.brand} à l’aide
            d’outils de création numérique, dont l’intelligence artificielle, puis sélectionnées, retravaillées et
            préparées pour l’impression.
          </p>
          <p>
            Toute reproduction, représentation, adaptation ou diffusion, totale ou partielle, sans autorisation écrite
            préalable est interdite (articles L122-4 et L335-2 du Code de la propriété intellectuelle). L’achat d’un
            tirage ne transfère aucun droit de reproduction ou d’exploitation de l’œuvre.
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: 'Médiation de la consommation',
      body: (
        <p>
          En cas de litige non résolu avec notre service client, vous pouvez recourir gratuitement au médiateur de la
          consommation : <F k="mediator.name" />, <F k="mediator.address" />, <F k="mediator.website" />.
          Les modalités sont détaillées dans nos <Link to="/legal/cgv#reclamations">conditions générales de vente</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: 'Données personnelles et cookies',
      body: (
        <p>
          Le traitement de vos données est décrit dans notre <Link to="/legal/confidentialite">politique de
          confidentialité</Link>, et l’usage des cookies dans notre <Link to="/legal/cookies">politique cookies</Link>.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ CGV
const cgv = {
  slug: 'cgv',
  title: 'Conditions générales de vente',
  intro: `Les présentes conditions régissent les ventes de tirages d’art et de toiles conclues sur le site mimiarte.com entre ${I.brand} et toute personne physique agissant comme consommateur.`,
  sections: [
    {
      id: 'vendeur', title: '1. Le vendeur',
      body: (
        <p>
          Le site est édité par <F k="ownerName" />, {I.legalForm}, sous le nom commercial {I.tradeName}, SIRET <F k="siret" />,
          dont l’adresse est <F k="address" />. Contact : <Mail />. Les informations complètes figurent dans
          les <Link to="/legal/mentions-legales">mentions légales</Link>.
        </p>
      ),
    },
    {
      id: 'application', title: '2. Champ d’application',
      body: (
        <p>
          Les présentes conditions s’appliquent à toute commande passée sur le site. En cochant la case
          « J’accepte les conditions générales de vente » avant le paiement, le client reconnaît les avoir lues et
          acceptées. Les conditions applicables sont celles en vigueur à la date de la commande ; elles peuvent être
          téléchargées ou imprimées depuis cette page.
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. Les œuvres',
      body: (
        <>
          <p>
            {I.brand} vend des reproductions d’œuvres numériques originales, imprimées à l’unité au moment de la
            commande : « Tirage d’art encadré » (papier beaux-arts mat, cadre en bois, plexiglas de protection, passe-partout
            en option selon le format) et « Toile » (tendue sur châssis ou encadrée). Les œuvres sont créées par {I.brand}
            à l’aide d’outils de création numérique, dont l’intelligence artificielle.
          </p>
          <p>
            Les caractéristiques essentielles (support, format en centimètres, cadre, passe-partout) sont indiquées sur la
            fiche de chaque œuvre et rappelées dans le panier. Les couleurs affichées à l’écran peuvent légèrement
            différer du tirage selon le réglage de votre écran ; les mises en situation sont des simulations.
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. Prix',
      body: (
        <p>
          Les prix sont indiqués en euros, toutes taxes comprises. {I.vatNotice}. La livraison est offerte vers les pays
          desservis. Le prix applicable est celui affiché au moment de la validation de la commande ; il est recalculé et
          confirmé dans le récapitulatif avant le paiement.
        </p>
      ),
    },
    {
      id: 'commande', title: '5. Commande',
      body: (
        <>
          <p>Le client peut commander avec ou sans compte. La commande se déroule ainsi :</p>
          <ol>
            <li>choix de l’œuvre et de ses options, ajout au panier ;</li>
            <li>vérification du panier et du récapitulatif ;</li>
            <li>saisie ou confirmation des coordonnées (e-mail, nom, téléphone pour le livreur) et de l’adresse de livraison ;</li>
            <li>acceptation des présentes conditions générales de vente ;</li>
            <li>paiement sécurisé, qui vaut validation définitive de la commande.</li>
          </ol>
          <p>
            Jusqu’au paiement, le client peut revenir en arrière et corriger ses informations. Un e-mail de confirmation
            récapitulant la commande et contenant un lien de suivi est envoyé dès le paiement accepté. {I.brand} se
            réserve le droit de refuser une commande en cas de litige antérieur ou de suspicion de fraude.
          </p>
          <p>
            Pour toute commande d’un montant égal ou supérieur à 120 €, le contrat est conservé pendant dix ans et le
            client peut y accéder sur simple demande (article L213-1 du Code de la consommation).
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. Paiement',
      body: (
        <p>
          Le paiement est exigible à la commande. Il s’effectue par carte bancaire (Visa, Mastercard) ou par
          portefeuille électronique (Apple Pay, Google Pay) via la plateforme sécurisée Stripe. Les données bancaires sont
          saisies directement chez Stripe et ne transitent jamais par {I.brand}. La commande n’est confirmée qu’après
          acceptation du paiement.
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. Fabrication et livraison',
      body: (
        <>
          <p>
            Chaque œuvre est imprimée et encadrée à la commande par notre atelier partenaire situé dans l’Union
            européenne, puis expédiée directement au client. Pays desservis, frais et délais de livraison par pays : voir la page <Link to="/livraison">Livraison internationale</Link>.
          </p>
          <p>
            Délais indicatifs : fabrication {I.productionDelay}, puis livraison {I.deliveryDelay} après expédition. En
            tout état de cause, la livraison intervient au plus tard trente jours après la commande (article L216-1 du Code
            de la consommation). À défaut, le client peut, après mise en demeure restée sans effet, résoudre le contrat et
            obtenir le remboursement des sommes versées dans les conditions des articles L216-6 et L216-7.
          </p>
          <p>
            Le délai de livraison de {I.deliveryDelay} vaut pour l’Union européenne et Monaco. Hors Union européenne, le délai est celui indiqué pour le pays sur la page <Link to="/livraison">Livraison internationale</Link> et rappelé avant le paiement. Les droits de douane, taxes d’importation et frais de dédouanement éventuels du pays de destination sont à la charge du destinataire : ils ne sont compris ni dans le prix ni dans les frais de livraison.
          </p>
          <p>
            Le client est informé par e-mail de l’expédition et reçoit un numéro de suivi ; l’avancement est également
            consultable sur la page de suivi de la commande. Le numéro de téléphone fourni sert uniquement au transporteur.
          </p>
          <p>
            Le risque de perte ou d’endommagement est transféré au client lorsqu’il prend physiquement possession du colis
            (article L216-4). Nous recommandons de vérifier l’état du colis en présence du livreur et, en cas de dommage,
            d’émettre des réserves précises auprès du transporteur, puis de nous écrire sous 48 heures avec des photos :
            l’œuvre sera réimprimée ou remboursée.
          </p>
          <p>
            Retours depuis l’étranger : la même procédure s’applique quel que soit le pays de livraison (photos sous 48 heures, puis réimpression ou remboursement). Pour un colis endommagé ou une œuvre non conforme, la réimpression ou le remboursement se fait sans aucun frais pour le client, quel que soit le pays (article L217-11 du Code de la consommation) ; si nous demandons le retour de l’œuvre, nous fournissons l’étiquette.
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. Droit de rétractation',
      body: (
        <p>
          Conformément à l’article L221-28, 3° du Code de la consommation, le droit de rétractation ne peut être exercé
          pour la fourniture de biens confectionnés selon les spécifications du consommateur ou nettement personnalisés.
          Chaque œuvre étant fabriquée à l’unité, à la commande, selon le support, le format et la finition choisis par le
          client, le droit de rétractation ne s’applique pas. Cette exclusion n’affecte pas les garanties légales
          décrites ci-dessous.
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. Garanties légales',
      body: (
        <>
          <p>
            Tous les produits bénéficient de la garantie légale de conformité (articles L217-3 et suivants du Code de la
            consommation) et de la garantie des vices cachés (articles 1641 à 1649 du Code civil).
          </p>
          <div className="legal__box">
            <p>
              Le consommateur dispose d’un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en
              œuvre de la garantie légale de conformité en cas d’apparition d’un défaut de conformité. Durant ce délai, le
              consommateur n’est tenu d’établir que l’existence du défaut de conformité et non la date d’apparition de
              celui-ci.
            </p>
            <p>
              La garantie légale de conformité emporte obligation pour le professionnel, le cas échéant, de fournir toutes
              les mises à jour nécessaires au maintien de la conformité du bien.
            </p>
            <p>
              La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans
              un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui. Si le bien est
              réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d’une extension de six
              mois de la garantie initiale.
            </p>
            <p>
              Le consommateur peut obtenir une réduction du prix d’achat en conservant le bien ou mettre fin au contrat en
              se faisant rembourser intégralement contre restitution du bien, si : le professionnel refuse de réparer ou
              de remplacer le bien ; la réparation ou le remplacement du bien intervient après un délai de trente jours ;
              la réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur, notamment
              lorsque celui-ci supporte définitivement les frais de reprise ou d’enlèvement du bien non conforme, ou s’il
              supporte les frais d’installation du bien réparé ou de remplacement ; la non-conformité du bien persiste en
              dépit de la tentative de mise en conformité du vendeur restée infructueuse.
            </p>
            <p>
              Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le
              défaut de conformité est si grave qu’il justifie que la réduction du prix ou la résolution du contrat soit
              immédiate. Le consommateur n’est alors pas tenu de demander la réparation ou le remplacement du bien au
              préalable. Le consommateur n’a pas droit à la résolution de la vente si le défaut de conformité est mineur.
            </p>
            <p>
              Toute période d’immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie
              qui restait à courir jusqu’à la délivrance du bien remis en état.
            </p>
            <p>
              Les droits mentionnés ci-dessus résultent de l’application des articles L217-1 à L217-32 du Code de la
              consommation. Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de
              conformité encourt une amende civile d’un montant maximal de 300 000 euros, qui peut être porté jusqu’à 10 %
              du chiffre d’affaires moyen annuel (article L241-5 du Code de la consommation).
            </p>
            <p>
              Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641
              à 1649 du Code civil, pendant une durée de deux ans à compter de la découverte du défaut. Cette garantie
              donne droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre
              restitution du bien.
            </p>
          </div>
          <p>Pour mettre en œuvre une garantie, écrivez-nous à <Mail /> en indiquant le numéro de commande et en joignant des photos.</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. Propriété intellectuelle',
      body: (
        <p>
          L’achat d’un tirage confère la propriété de l’objet, pas des droits sur l’œuvre. Toute reproduction, numérisation
          ou exploitation commerciale de l’œuvre est interdite sans autorisation écrite de {I.brand}.
        </p>
      ),
    },
    {
      id: 'avis', title: '11. Avis clients',
      body: (
        <p>
          Après livraison, le client peut publier un avis sur les œuvres achetées. Seuls les clients ayant commandé peuvent
          déposer un avis ; les modalités de contrôle et de publication sont expliquées sur la
          page <Link to="/avis">Avis clients</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. Données personnelles',
      body: (
        <p>
          Les données nécessaires à la commande sont traitées conformément à notre <Link to="/legal/confidentialite">politique
          de confidentialité</Link>.
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. Service client, réclamations et médiation',
      body: (
        <>
          <p>Pour toute question ou réclamation : <Mail />{I.phone ? <>, {I.phone}</> : null}, <F k="address" />.</p>
          <p>
            Après une réclamation écrite restée sans réponse satisfaisante, le client peut saisir gratuitement le médiateur
            de la consommation dans un délai d’un an : <F k="mediator.name" />, <F k="mediator.address" />,{' '}
            <F k="mediator.website" /> (articles L611-1 et suivants du Code de la consommation).
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. Droit applicable',
      body: (
        <p>
          Les présentes conditions sont soumises au droit français. En cas de litige, et à défaut de solution amiable, les
          tribunaux compétents sont ceux désignés par les règles de droit commun ; le consommateur peut saisir la
          juridiction du lieu où il demeurait au moment de la conclusion du contrat ou de la survenance du fait dommageable.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Confidentialité
const TREATMENTS = [
  ['Gestion du compte client', 'Exécution du contrat (conditions d’utilisation du compte)', 'Durée du compte, puis 3 ans après la dernière activité'],
  ['Commandes, paiement, livraison, service après-vente', 'Exécution du contrat', 'Durée de la relation, puis 5 ans (prescription) ; factures et pièces comptables : 10 ans'],
  ['E-mails de nouveautés et d’offres', 'Consentement (case à l’inscription) ou, pour les clients, intérêt légitime sur des œuvres similaires (article L34-5 du CPCE)', '3 ans après le dernier contact, ou jusqu’à la désinscription'],
  ['Échanges avec le service client', 'Intérêt légitime (répondre à vos demandes)', '3 ans après le dernier échange'],
  ['Avis clients', 'Consentement donné lors du dépôt de l’avis', 'Durée de publication, au plus 5 ans'],
  ['Mesure d’audience maison, anonyme', 'Intérêt légitime (statistiques de fréquentation, sans cookie)', 'Mesures agrégées conservées 25 mois au plus ; l’adresse IP n’est jamais enregistrée'],
  ['Statistiques Google Analytics', 'Consentement (bandeau cookies)', 'Cookies : 13 mois au plus ; données : 14 mois au plus'],
  ['Publicité Meta (pixel)', 'Consentement (bandeau cookies, case « Publicité »)', 'Cookies : 13 mois au plus'],
  ['Sécurité du site et prévention de la fraude', 'Intérêt légitime', 'Durée nécessaire, au plus 3 ans pour une mesure de blocage'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: 'Politique de confidentialité',
  intro: `Cette politique explique quelles données ${I.brand} collecte, pourquoi, combien de temps elles sont conservées et comment exercer vos droits, conformément au Règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés.`,
  sections: [
    {
      id: 'responsable', title: 'Responsable du traitement',
      body: <p><F k="ownerName" />, exploitant de {I.brand}, <F k="address" />. Contact pour toute question sur vos données : <Mail />.</p>,
    },
    {
      id: 'donnees', title: 'Données collectées',
      body: (
        <ul>
          <li><strong>Identité et contact</strong> : nom, prénom, adresse e-mail, téléphone (utilisé uniquement pour la livraison).</li>
          <li><strong>Adresses</strong> de livraison et de facturation.</li>
          <li><strong>Commandes</strong> : œuvres, options, montants, statut de fabrication et de livraison.</li>
          <li><strong>Paiement</strong> : traité par Stripe ; {I.brand} ne reçoit que la confirmation du paiement, jamais le numéro de carte.</li>
          <li><strong>Compte</strong> : identifiants de connexion (mot de passe chiffré) ou connexion via Google, préférences d’e-mails.</li>
          <li><strong>Avis</strong> et messages adressés au service client.</li>
          <li><strong>Navigation</strong> : pages vues, provenance et pays des visites, de façon anonyme ; et, avec votre accord seulement, Google Analytics.</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: 'Finalités, bases légales et durées de conservation',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Finalité</th><th scope="col">Base légale</th><th scope="col">Conservation</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: 'Destinataires',
      body: (
        <>
          <p>Vos données ne sont jamais vendues. Elles sont transmises uniquement aux prestataires nécessaires :</p>
          <ul>
            <li><strong>Stripe</strong> (paiement) ;</li>
            <li><strong>notre atelier de fabrication</strong>, situé dans l’Union européenne, et ses <strong>transporteurs</strong> : nom, adresse de livraison et téléphone ;</li>
            <li><strong>l’hébergeur</strong> du site (<F k="host.name" />) et notre prestataire de messagerie électronique ;</li>
            <li><strong>Google</strong>, si vous vous connectez avec votre compte Google ou acceptez Google Analytics.</li>
            <li><strong>Microsoft</strong>, si vous acceptez Microsoft Clarity (parcours sur les pages ; vos données personnelles sont masquées).</li>
            <li><strong>Meta</strong> (Facebook, Instagram), si vous acceptez la publicité : pages vues, œuvres consultées, ajouts au panier et achats (identifiant de l’œuvre, montant, numéro de commande), sans nom, e-mail, téléphone ni adresse.</li>
            <li><strong>Telegram</strong>, messagerie interne de l’équipe : nous y recevons les alertes de commandes, d’avis et de compte (nom, e-mail, pays, contenu de la commande) pour vous répondre et traiter vos commandes rapidement.</li>
            <li><strong>IGN (Géoplateforme)</strong> et <strong>Geoapify</strong> : quand vous saisissez une adresse, le texte tapé et le pays choisi leur sont transmis par notre serveur pour vous proposer des adresses (IGN pour la France, Geoapify pour les autres pays). Rien d’autre ne leur est envoyé : ni votre nom, ni votre e-mail.</li>
          </ul>
          <p>
            Certains prestataires (Stripe, Google) peuvent traiter des données hors de l’Union européenne, notamment aux
            États-Unis. Ces transferts sont encadrés par le cadre de protection des données UE–États-Unis ou par les clauses
            contractuelles types de la Commission européenne.
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: 'E-mails de nouveautés et d’offres',
      body: (
        <p>
          Chaque e-mail d’offre contient un lien de désinscription en un clic. Vous pouvez aussi modifier ce choix à tout
          moment dans votre espace client (« Préférences ») ou en nous écrivant. Les e-mails liés à vos commandes
          (confirmation, expédition, suivi) restent envoyés car ils sont nécessaires au contrat.
        </p>
      ),
    },
    {
      id: 'droits', title: 'Vos droits',
      body: (
        <>
          <p>
            Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité
            de vos données, ainsi que du droit de retirer votre consentement à tout moment et de définir des directives sur
            le sort de vos données après votre décès. Écrivez-nous à <Mail /> ; nous répondons sous un mois. Une preuve
            d’identité peut être demandée en cas de doute raisonnable.
          </p>
          <p>
            Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la CNIL
            (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>). Vous pouvez également
            vous inscrire gratuitement sur la liste d’opposition au démarchage téléphonique Bloctel.
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: 'Sécurité',
      body: (
        <p>
          Les échanges avec le site sont chiffrés (HTTPS), les mots de passe sont stockés sous forme chiffrée et l’accès
          aux données est limité aux seules personnes qui en ont besoin. Le paiement est entièrement traité par Stripe.
        </p>
      ),
    },
    {
      id: 'mineurs', title: 'Mineurs',
      body: <p>Le site s’adresse aux personnes majeures. Les mineurs doivent obtenir l’accord de leurs parents avant toute commande ou création de compte.</p>,
    },
    {
      id: 'cookies', title: 'Cookies',
      body: <p>L’usage des cookies et du stockage du navigateur est détaillé dans notre <Link to="/legal/cookies">politique cookies</Link>.</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Cookies
const STORAGE = [
  ['Panier', 'Garde les œuvres de votre panier entre deux visites', 'Stockage local du navigateur', 'Jusqu’à la commande ou au vidage du panier', 'Nécessaire'],
  ['Session de connexion', 'Vous garde connecté à votre compte', 'Stockage de session et cookies du service de connexion', 'Fin de la session, ou durée choisie à la connexion', 'Nécessaire'],
  ['Sécurité des formulaires', 'Protège les formulaires de connexion contre les envois frauduleux', 'Cookie', 'Fin de la session', 'Nécessaire'],
  ['Choix des cookies', 'Mémorise votre choix sur Google Analytics', 'Stockage local du navigateur', '6 mois', 'Nécessaire'],
  ['Préférences d’affichage', 'Son des expositions, œuvres favorites', 'Stockage local du navigateur', 'Jusqu’à leur suppression', 'Nécessaire'],
  ['Mesure d’audience maison', 'Compte les visites, pages vues, provenance et pays, de façon anonyme', 'Aucun cookie', 'Mesures agrégées : 25 mois', 'Exemptée de consentement'],
  ['Google Analytics (_ga, _ga_…)', 'Statistiques détaillées de fréquentation', 'Cookies', '13 mois au plus', 'Avec votre accord'],
  ['Microsoft Clarity (_clck, _clsk…)', 'Parcours sur les pages (clics, défilement), pour améliorer le site', 'Cookies', '13 mois au plus', 'Avec votre accord'],
  ['Meta Pixel (_fbp, _fbc)', 'Mesure de l’efficacité de nos publicités sur Facebook et Instagram', 'Cookies', '13 mois au plus', 'Avec votre accord'],
];

const cookies = {
  slug: 'cookies',
  title: 'Politique cookies',
  intro: 'Un cookie est un petit fichier déposé par un site dans votre navigateur. Nous en utilisons le moins possible : tout ce qui n’est pas indispensable au fonctionnement du site n’est activé qu’avec votre accord.',
  sections: [
    {
      id: 'liste', title: 'Cookies et stockage utilisés',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Nom</th><th scope="col">Rôle</th><th scope="col">Type</th><th scope="col">Durée</th><th scope="col">Consentement</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: 'Mesure d’audience sans cookie',
      body: (
        <p>
          Pour connaître la fréquentation du site, nous utilisons un outil maison qui ne dépose aucun cookie et n’enregistre
          jamais votre adresse IP : seul le pays est déduit, puis l’adresse est oubliée. Un identifiant anonyme, renouvelé
          chaque jour, permet de compter les visites sans pouvoir vous suivre d’un jour à l’autre. Conformément aux
          recommandations de la CNIL, cette mesure ne nécessite pas votre consentement.
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          Si vous l’acceptez, Google Analytics dépose des cookies pour produire des statistiques plus détaillées (pages
          consultées, provenance des visites). L’adresse IP est anonymisée. Sans votre accord, Google Analytics n’est jamais
          chargé. Votre choix est conservé six mois, puis vous est redemandé.
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          Si vous l’acceptez, Microsoft Clarity enregistre de façon anonyme votre parcours sur les pages (clics, défilement) pour nous aider à rendre le site plus simple. Les champs de saisie et les pages personnelles (compte, commande, suivi) sont masqués : rien de ce que vous y tapez ou y voyez n’est enregistré. Sans votre accord, Clarity n’est jamais chargé.
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel (publicité)',
      body: (
        <p>
          Si vous acceptez la case « Publicité (Meta) », le pixel de Meta (Facebook, Instagram) est chargé pour mesurer l’efficacité de nos publicités et pouvoir vous montrer des œuvres MimiArte. Il dépose les cookies _fbp et _fbc, conservés 13 mois au plus. Nous ne lui transmettons ni votre nom, ni votre e-mail, ni votre téléphone, ni votre adresse : seulement les pages vues, les œuvres consultées, les ajouts au panier et les achats (identifiant de l’œuvre, montant, numéro de commande). Sans votre accord, le pixel n’est jamais chargé ; vous pouvez retirer votre accord à tout moment par « Gérer les cookies ».
        </p>
      ),
    },
    {
      id: 'tiers', title: 'Services tiers',
      body: (
        <p>
          La connexion avec Google et la page de paiement Stripe sont fournies par ces sociétés, sur leurs propres sites :
          elles y appliquent leurs politiques de cookies.
        </p>
      ),
    },
    {
      id: 'choix', title: 'Modifier votre choix',
      body: (
        <>
          <p>Vous pouvez accepter ou refuser Google Analytics à tout moment :</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>Gérer les cookies</button></p>
          <p>
            Vous pouvez aussi supprimer les cookies et le stockage du site dans les réglages de votre navigateur ; votre
            panier et votre connexion seront alors effacés.
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
