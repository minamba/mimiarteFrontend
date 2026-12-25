import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// The four legal pages (English). Each page: title, standfirst, sections (table-of-contents anchors).
// Company details come from lib/content/legal/legalInfo.js (<F k="…" />).

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// ------------------------------------------------------------------------------------------------ Legal notice
const mentions = {
  slug: 'mentions-legales',
  title: 'Legal notice',
  intro: 'Information about the publisher and the host of the website mimiarte.com, in accordance with Article 6 of French Law No. 2004-575 of 21 June 2004 on confidence in the digital economy.',
  sections: [
    {
      id: 'editeur', title: 'Website publisher',
      body: (
        <dl className="legal__card">
          <div><dt>Trading name</dt><dd>{I.tradeName}</dd></div>
          <div><dt>Website name</dt><dd>{I.siteName}</dd></div>
          <div><dt>Operator</dt><dd><F k="ownerName" />, {I.legalForm}</dd></div>
          <div><dt>SIRET</dt><dd><F k="siret" /></dd></div>
          <div><dt>Registration</dt><dd>Registered in the French National Business Register (RNE) under SIREN 924 291 800, since 20/11/2023</dd></div>
          <div><dt>Address</dt><dd><F k="address" /></dd></div>
          <div><dt>Email</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>Telephone</dt><dd>{I.phone}</dd></div>}
          <div><dt>VAT</dt><dd>{I.vatNotice}</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: 'Director of publication',
      body: <p><F k="publicationDirector" />.</p>,
    },
    {
      id: 'hebergeur', title: 'Hosting provider',
      body: (
        <dl className="legal__card">
          <div><dt>Company</dt><dd><F k="host.name" /></dd></div>
          <div><dt>Address</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>Telephone</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: 'Intellectual property',
      body: (
        <>
          <p>
            The works presented on the website, their titles, the texts, the {I.brand} logo, the visual identity and
            all content are the property of the publisher. The works are created by {I.brand} using digital creation
            tools, including artificial intelligence, and are then selected, reworked and prepared for printing.
          </p>
          <p>
            Any reproduction, representation, adaptation or distribution, in whole or in part, without prior written
            authorisation is prohibited (Articles L122-4 and L335-2 of the French Intellectual Property Code). The
            purchase of a print does not transfer any right to reproduce or exploit the work.
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: 'Consumer mediation',
      body: (
        <p>
          In the event of a dispute that has not been resolved with our customer service, you may refer the matter free
          of charge to the consumer mediator: <F k="mediator.name" />, <F k="mediator.address" />, <F k="mediator.website" />.
          The procedure is described in our <Link to="/legal/cgv#reclamations">general terms and conditions of sale</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: 'Personal data and cookies',
      body: (
        <p>
          The processing of your data is described in our <Link to="/legal/confidentialite">privacy
          policy</Link>, and the use of cookies in our <Link to="/legal/cookies">cookie policy</Link>.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Terms of sale
const cgv = {
  slug: 'cgv',
  title: 'General terms and conditions of sale',
  intro: `These terms and conditions govern sales of art prints and canvases concluded on the website mimiarte.com between ${I.brand} and any natural person acting as a consumer.`,
  sections: [
    {
      id: 'vendeur', title: '1. The seller',
      body: (
        <p>
          The website is published by <F k="ownerName" />, {I.legalForm}, under the trading name {I.tradeName}, SIRET <F k="siret" />,
          whose address is <F k="address" />. Contact: <Mail />. Full details are set out in
          the <Link to="/legal/mentions-legales">legal notice</Link>.
        </p>
      ),
    },
    {
      id: 'application', title: '2. Scope',
      body: (
        <p>
          These terms and conditions apply to every order placed on the website. By ticking the box
          “I accept the general terms and conditions of sale” before payment, the customer acknowledges having read and
          accepted them. The applicable terms are those in force on the date of the order; they may be downloaded or
          printed from this page.
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. The works',
      body: (
        <>
          <p>
            {I.brand} sells reproductions of original digital works, printed individually at the time of the
            order: “Framed art print” (matt art paper, wooden frame, protective acrylic glazing, optional mount
            depending on the size) and “Canvas” (stretched on a frame or framed). The works are created by {I.brand}
            using digital creation tools, including artificial intelligence.
          </p>
          <p>
            The essential characteristics (medium, size in centimetres, frame, mount) are stated on the page of each work
            and repeated in the basket. The colours displayed on screen may differ slightly from the print depending on
            your screen settings; room views are simulations.
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. Prices',
      body: (
        <p>
          Prices are stated in euros, inclusive of all taxes. {I.vatNotice}. Delivery is free to the countries
          served. The applicable price is the one displayed at the time the order is confirmed; it is recalculated and
          confirmed in the order summary before payment.
        </p>
      ),
    },
    {
      id: 'commande', title: '5. Orders',
      body: (
        <>
          <p>The customer may order with or without an account. The ordering process is as follows:</p>
          <ol>
            <li>choice of the work and its options, addition to the basket;</li>
            <li>review of the basket and the order summary;</li>
            <li>entry or confirmation of contact details (email, name, telephone number for the courier) and of the delivery address;</li>
            <li>acceptance of these general terms and conditions of sale;</li>
            <li>secure payment, which constitutes final confirmation of the order.</li>
          </ol>
          <p>
            Until payment, the customer may go back and correct their information. A confirmation email summarising
            the order and containing a tracking link is sent as soon as payment has been accepted. {I.brand} reserves
            the right to refuse an order in the event of a previous dispute or suspected fraud.
          </p>
          <p>
            For any order of €120 or more, the contract is retained for ten years and the customer may access it
            upon simple request (Article L213-1 of the French Consumer Code).
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. Payment',
      body: (
        <p>
          Payment is due upon ordering. It is made by bank card (Visa, Mastercard) or by digital wallet (Apple Pay,
          Google Pay) via the secure Stripe platform. Card details are entered directly with Stripe and never pass
          through {I.brand}. The order is confirmed only once payment has been accepted.
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. Production and delivery',
      body: (
        <>
          <p>
            Each work is printed and framed to order by our partner workshop located in the European Union, and is then
            shipped directly to the customer. Countries served, delivery costs and times by country: see the <Link to="/livraison">International delivery</Link> page.
          </p>
          <p>
            Indicative lead times: production {I.productionDelay}, then delivery {I.deliveryDelay} after shipment. In
            any event, delivery takes place no later than thirty days after the order (Article L216-1 of the French
            Consumer Code). Failing this, the customer may, after a formal notice that has remained without effect,
            terminate the contract and obtain a refund of the sums paid under the conditions of Articles L216-6 and L216-7.
          </p>
          <p>
            The delivery time of {I.deliveryDelay} applies to the European Union and Monaco. Outside the European Union, the delivery time is the one shown for the country on the <Link to="/livraison">International shipping</Link> page and repeated before payment. Any customs duties, import taxes and clearance fees of the destination country are payable by the recipient: they are included neither in the price nor in the shipping costs.
          </p>
          <p>
            The customer is informed by email when the order is shipped and receives a tracking number; progress can
            also be viewed on the order tracking page. The telephone number provided is used solely by the carrier.
          </p>
          <p>
            The risk of loss or damage passes to the customer when they take physical possession of the parcel
            (Article L216-4). We recommend checking the condition of the parcel in the presence of the courier and, in the
            event of damage, recording specific reservations with the carrier, then writing to us within 48 hours with
            photos: the work will be reprinted or refunded.
          </p>
          <p>
            Returns from abroad: the same procedure applies whatever the delivery country (photos within 48 hours, then reprint or refund). For a damaged parcel or a non-conforming work, the reprint or refund is made at no cost whatsoever to the customer, whatever the country (Article L217-11 of the French Consumer Code); if we ask for the work to be returned, we provide the label.
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. Right of withdrawal',
      body: (
        <p>
          In accordance with Article L221-28, 3° of the French Consumer Code, the right of withdrawal cannot be exercised
          for the supply of goods made to the consumer’s specifications or clearly personalised. As each work is
          produced individually, to order, according to the medium, size and finish chosen by the customer, the right of
          withdrawal does not apply. This exclusion does not affect the legal guarantees described below.
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. Legal guarantees',
      body: (
        <>
          <p>
            All products benefit from the legal guarantee of conformity (Articles L217-3 et seq. of the French Consumer
            Code) and the guarantee against latent defects (Articles 1641 to 1649 of the French Civil Code).
          </p>
          <div className="legal__box">
            <p>
              The consumer has a period of two years from delivery of the goods to obtain the implementation of the legal
              guarantee of conformity if a lack of conformity appears. During this period, the consumer is only required
              to establish the existence of the lack of conformity and not the date on which it appeared.
            </p>
            <p>
              The legal guarantee of conformity entails an obligation on the part of the professional, where applicable,
              to provide all updates necessary to maintain the conformity of the goods.
            </p>
            <p>
              The legal guarantee of conformity entitles the consumer to have the goods repaired or replaced within thirty
              days of their request, free of charge and without major inconvenience to them. If the goods are repaired
              under the legal guarantee of conformity, the consumer benefits from a six-month extension of the original
              guarantee.
            </p>
            <p>
              The consumer may obtain a reduction in the purchase price while keeping the goods, or terminate the contract
              and receive a full refund in return for the goods, if: the professional refuses to repair or replace the
              goods; the repair or replacement of the goods takes place after a period of thirty days; the repair or
              replacement of the goods causes major inconvenience to the consumer, in particular where the consumer
              definitively bears the costs of taking back or removing the non-conforming goods, or bears the costs of
              installing the repaired or replacement goods; the lack of conformity of the goods persists despite the
              seller’s unsuccessful attempt to bring them into conformity.
            </p>
            <p>
              The consumer is also entitled to a reduction in the price of the goods or to termination of the contract
              where the lack of conformity is so serious that it justifies an immediate price reduction or termination of
              the contract. In that case, the consumer is not required to request the repair or replacement of the goods
              first. The consumer is not entitled to termination of the sale if the lack of conformity is minor.
            </p>
            <p>
              Any period during which the goods are out of use for repair or replacement suspends the remaining period of
              the guarantee until the repaired goods are delivered.
            </p>
            <p>
              The rights mentioned above result from the application of Articles L217-1 to L217-32 of the French Consumer
              Code. A seller who in bad faith obstructs the implementation of the legal guarantee of conformity is liable
              to a civil fine of up to 300,000 euros, which may be increased to 10% of average annual turnover
              (Article L241-5 of the French Consumer Code).
            </p>
            <p>
              The consumer also benefits from the legal guarantee against latent defects pursuant to Articles 1641 to 1649
              of the French Civil Code, for a period of two years from the discovery of the defect. This guarantee
              entitles the consumer to a price reduction if the goods are kept or to a full refund in return for the
              goods.
            </p>
          </div>
          <p>To make a claim under a guarantee, write to us at <Mail />, stating the order number and attaching photos.</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. Intellectual property',
      body: (
        <p>
          The purchase of a print confers ownership of the object, not rights in the work. Any reproduction, digitisation
          or commercial exploitation of the work is prohibited without the written authorisation of {I.brand}.
        </p>
      ),
    },
    {
      id: 'avis', title: '11. Customer reviews',
      body: (
        <p>
          After delivery, the customer may publish a review of the works purchased. Only customers who have placed an
          order may submit a review; the verification and publication procedures are explained on
          the <Link to="/avis">Customer reviews</Link> page.
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. Personal data',
      body: (
        <p>
          The data required for the order is processed in accordance with our <Link to="/legal/confidentialite">privacy
          policy</Link>.
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. Customer service, complaints and mediation',
      body: (
        <>
          <p>For any question or complaint: <Mail />{I.phone ? <>, {I.phone}</> : null}, <F k="address" />.</p>
          <p>
            Where a written complaint has not received a satisfactory response, the customer may refer the matter free of
            charge to the consumer mediator within one year: <F k="mediator.name" />, <F k="mediator.address" />,{' '}
            <F k="mediator.website" /> (Articles L611-1 et seq. of the French Consumer Code).
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. Governing law',
      body: (
        <p>
          These terms and conditions are governed by French law. In the event of a dispute, and failing an amicable
          settlement, the competent courts are those designated by the ordinary rules of law; the consumer may bring
          proceedings before the court of the place where they resided at the time the contract was concluded or the
          harmful event occurred.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Privacy
const TREATMENTS = [
  ['Management of the customer account', 'Performance of the contract (account terms of use)', 'Life of the account, then 3 years after the last activity'],
  ['Orders, payment, delivery, after-sales service', 'Performance of the contract', 'Duration of the relationship, then 5 years (limitation period); invoices and accounting records: 10 years'],
  ['Emails about new works and offers', 'Consent (box ticked when signing up) or, for customers, legitimate interest in relation to similar works (Article L34-5 of the French Postal and Electronic Communications Code)', '3 years after the last contact, or until unsubscription'],
  ['Communications with customer service', 'Legitimate interest (responding to your requests)', '3 years after the last exchange'],
  ['Customer reviews', 'Consent given when submitting the review', 'Period of publication, up to 5 years'],
  ['In-house anonymous audience measurement', 'Legitimate interest (visitor statistics, without cookies)', 'Aggregated measurements kept for up to 25 months; the IP address is never recorded'],
  ['Google Analytics statistics', 'Consent (cookie banner)', 'Cookies: up to 13 months; data: up to 14 months'],
  ['Meta advertising (pixel)', 'Consent (cookie banner, “Advertising” box)', 'Cookies: up to 13 months'],
  ['Website security and fraud prevention', 'Legitimate interest', 'As long as necessary, up to 3 years for a blocking measure'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: 'Privacy policy',
  intro: `This policy explains what data ${I.brand} collects, why, how long it is kept and how to exercise your rights, in accordance with the General Data Protection Regulation (GDPR) and the French Data Protection Act (loi Informatique et Libertés).`,
  sections: [
    {
      id: 'responsable', title: 'Data controller',
      body: <p><F k="ownerName" />, operator of {I.brand}, <F k="address" />. Contact for any question about your data: <Mail />.</p>,
    },
    {
      id: 'donnees', title: 'Data collected',
      body: (
        <ul>
          <li><strong>Identity and contact details</strong>: surname, first name, email address, telephone number (used solely for delivery).</li>
          <li><strong>Delivery and billing</strong> addresses.</li>
          <li><strong>Orders</strong>: works, options, amounts, production and delivery status.</li>
          <li><strong>Payment</strong>: processed by Stripe; {I.brand} receives only confirmation of payment, never the card number.</li>
          <li><strong>Account</strong>: login credentials (encrypted password) or sign-in via Google, email preferences.</li>
          <li><strong>Reviews</strong> and messages sent to customer service.</li>
          <li><strong>Browsing</strong>: pages viewed, origin and country of visits, anonymously; and, only with your consent, Google Analytics.</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: 'Purposes, legal bases and retention periods',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Purpose</th><th scope="col">Legal basis</th><th scope="col">Retention</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: 'Recipients',
      body: (
        <>
          <p>Your data is never sold. It is shared only with the service providers that are necessary:</p>
          <ul>
            <li><strong>Stripe</strong> (payment);</li>
            <li><strong>our production workshop</strong>, located in the European Union, and its <strong>carriers</strong>: name, delivery address and telephone number;</li>
            <li><strong>the hosting provider</strong> of the website (<F k="host.name" />) and our email service provider;</li>
            <li><strong>Google</strong>, if you sign in with your Google account or accept Google Analytics.</li>
            <li><strong>Microsoft</strong>, if you accept Microsoft Clarity (browsing behaviour on pages; your personal data is masked).</li>
            <li><strong>Meta</strong> (Facebook, Instagram), if you accept advertising: pages viewed, artworks viewed, items added to the cart and purchases (artwork identifier, amount, order number), without your name, e-mail, phone number or address.</li>
            <li><strong>Telegram</strong>, the team’s internal messaging service: we receive order, review and account alerts there (name, email, country, order contents) so that we can reply to you and process your orders promptly.</li>
            <li><strong>IGN (Géoplateforme)</strong> and <strong>Geoapify</strong>: when you enter an address, the text you type and the selected country are sent to them by our server to suggest addresses (IGN for France, Geoapify for other countries). Nothing else is sent: neither your name nor your email.</li>
          </ul>
          <p>
            Some service providers (Stripe, Google) may process data outside the European Union, in particular in the
            United States. These transfers are governed by the EU–US Data Privacy Framework or by the European
            Commission’s standard contractual clauses.
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: 'Emails about new works and offers',
      body: (
        <p>
          Every promotional email contains a one-click unsubscribe link. You may also change this choice at any time
          in your customer area (“Preferences”) or by writing to us. Emails relating to your orders (confirmation,
          shipment, tracking) will still be sent, as they are necessary for the performance of the contract.
        </p>
      ),
    },
    {
      id: 'droits', title: 'Your rights',
      body: (
        <>
          <p>
            You have the right of access, rectification, erasure, restriction, objection and portability in respect of
            your data, as well as the right to withdraw your consent at any time and to set out instructions regarding
            the fate of your data after your death. Write to us at <Mail />; we will reply within one month. Proof of
            identity may be requested in the event of reasonable doubt.
          </p>
          <p>
            If you consider that your rights have not been respected, you may lodge a complaint with the CNIL
            (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>). You may also
            register free of charge on the Bloctel list to opt out of telemarketing calls.
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: 'Security',
      body: (
        <p>
          Communications with the website are encrypted (HTTPS), passwords are stored in encrypted form and access to
          data is restricted to those persons who need it. Payment is handled entirely by Stripe.
        </p>
      ),
    },
    {
      id: 'mineurs', title: 'Minors',
      body: <p>The website is intended for adults. Minors must obtain their parents’ consent before placing any order or creating an account.</p>,
    },
    {
      id: 'cookies', title: 'Cookies',
      body: <p>The use of cookies and browser storage is described in detail in our <Link to="/legal/cookies">cookie policy</Link>.</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Cookies
const STORAGE = [
  ['Basket', 'Keeps the works in your basket between visits', 'Browser local storage', 'Until the order is placed or the basket is emptied', 'Necessary'],
  ['Login session', 'Keeps you signed in to your account', 'Session storage and cookies of the sign-in service', 'End of the session, or duration chosen when signing in', 'Necessary'],
  ['Form security', 'Protects sign-in forms against fraudulent submissions', 'Cookie', 'End of the session', 'Necessary'],
  ['Cookie choices', 'Remembers your choice regarding Google Analytics', 'Browser local storage', '6 months', 'Necessary'],
  ['Display preferences', 'Exhibition sound, favourite works', 'Browser local storage', 'Until deleted', 'Necessary'],
  ['In-house audience measurement', 'Counts visits, pages viewed, origin and country, anonymously', 'No cookie', 'Aggregated measurements: 25 months', 'Exempt from consent'],
  ['Google Analytics (_ga, _ga_…)', 'Detailed visitor statistics', 'Cookies', 'Up to 13 months', 'With your consent'],
  ['Microsoft Clarity (_clck, _clsk…)', 'Browsing behaviour on pages (clicks, scrolling), to improve the site', 'Cookies', 'Up to 13 months', 'With your consent'],
  ['Meta Pixel (_fbp, _fbc)', 'Measuring how well our ads perform on Facebook and Instagram', 'Cookies', 'Up to 13 months', 'With your consent'],
];

const cookies = {
  slug: 'cookies',
  title: 'Cookie policy',
  intro: 'A cookie is a small file placed in your browser by a website. We use as few as possible: anything that is not essential for the website to function is enabled only with your consent.',
  sections: [
    {
      id: 'liste', title: 'Cookies and storage used',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Name</th><th scope="col">Purpose</th><th scope="col">Type</th><th scope="col">Duration</th><th scope="col">Consent</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: 'Cookieless audience measurement',
      body: (
        <p>
          To measure traffic to the website, we use an in-house tool that places no cookies and never records your IP
          address: only the country is inferred, after which the address is discarded. An anonymous identifier, renewed
          every day, makes it possible to count visits without being able to track you from one day to the next. In
          accordance with the CNIL’s recommendations, this measurement does not require your consent.
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          If you accept, Google Analytics places cookies in order to produce more detailed statistics (pages viewed,
          origin of visits). The IP address is anonymised. Without your consent, Google Analytics is never loaded. Your
          choice is kept for six months, after which you will be asked again.
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          If you accept it, Microsoft Clarity anonymously records how you browse the pages (clicks, scrolling) to help us make the site easier to use. Input fields and personal pages (account, order, tracking) are masked: nothing you type or see there is recorded. Without your consent, Clarity is never loaded.
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel (advertising)',
      body: (
        <p>
          If you tick “Advertising (Meta)”, the Meta (Facebook, Instagram) pixel is loaded to measure how well our ads perform and to be able to show you MimiArte artworks. It sets the _fbp and _fbc cookies, kept for up to 13 months. We never send it your name, e-mail, phone number or address: only pages viewed, artworks viewed, items added to the cart and purchases (artwork identifier, amount, order number). Without your consent, the pixel is never loaded; you can withdraw your consent at any time through “Manage cookies”.
        </p>
      ),
    },
    {
      id: 'tiers', title: 'Third-party services',
      body: (
        <p>
          Sign-in with Google and the Stripe payment page are provided by those companies, on their own websites,
          where they apply their own cookie policies.
        </p>
      ),
    },
    {
      id: 'choix', title: 'Changing your choice',
      body: (
        <>
          <p>You can accept or refuse Google Analytics at any time:</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>Manage cookies</button></p>
          <p>
            You can also delete the website’s cookies and storage in your browser settings; your basket and your login
            will then be erased.
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
