import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// Die vier Rechtstexte (deutsche Fassung). Jede Seite: Titel, Einleitung, Abschnitte (Anker des Inhaltsverzeichnisses).
// Die Unternehmensangaben stammen aus lib/content/legal/legalInfo.js (<F k="…" />).

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// ------------------------------------------------------------------------------------------------ Impressum
const mentions = {
  slug: 'mentions-legales',
  title: 'Impressum',
  intro: 'Angaben zum Herausgeber und zum Hosting-Anbieter der Website mimiarte.com gemäß Artikel 6 des französischen Gesetzes Nr. 2004-575 vom 21. Juni 2004 über das Vertrauen in die digitale Wirtschaft (Loi pour la confiance dans l’économie numérique).',
  sections: [
    {
      id: 'editeur', title: 'Herausgeber der Website',
      body: (
        <dl className="legal__card">
          <div><dt>Handelsname</dt><dd>{I.tradeName}</dd></div>
          <div><dt>Name der Website</dt><dd>{I.siteName}</dd></div>
          <div><dt>Betreiber</dt><dd><F k="ownerName" />, {I.legalForm}</dd></div>
          <div><dt>SIRET</dt><dd><F k="siret" /></dd></div>
          <div><dt>Registereintragung</dt><dd>Eingetragen im französischen Nationalen Unternehmensregister (RNE) unter der SIREN-Nummer 924 291 800, seit dem 20/11/2023</dd></div>
          <div><dt>Anschrift</dt><dd><F k="address" /></dd></div>
          <div><dt>E-Mail</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>Telefon</dt><dd>{I.phone}</dd></div>}
          <div><dt>Umsatzsteuer</dt><dd>{I.vatNotice} (keine Umsatzsteuer ausgewiesen, Art. 293 B des französischen Steuergesetzbuchs (CGI))</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: 'Verantwortlich für den Inhalt',
      body: <p><F k="publicationDirector" />.</p>,
    },
    {
      id: 'hebergeur', title: 'Hosting-Anbieter',
      body: (
        <dl className="legal__card">
          <div><dt>Unternehmen</dt><dd><F k="host.name" /></dd></div>
          <div><dt>Anschrift</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>Telefon</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: 'Geistiges Eigentum',
      body: (
        <>
          <p>
            Die auf der Website gezeigten Werke, ihre Titel, die Texte, das Logo {I.brand}, das Corporate Design und
            sämtliche Inhalte sind Eigentum des Herausgebers. Die Werke werden von {I.brand} mithilfe digitaler
            Gestaltungswerkzeuge, darunter künstliche Intelligenz, geschaffen und anschließend ausgewählt, überarbeitet und
            für den Druck vorbereitet.
          </p>
          <p>
            Jede vollständige oder teilweise Vervielfältigung, Wiedergabe, Bearbeitung oder Verbreitung ohne vorherige
            schriftliche Genehmigung ist untersagt (Art. L122-4 und L335-2 des französischen Gesetzbuchs über das geistige
            Eigentum (Code de la propriété intellectuelle)). Der Kauf eines Drucks überträgt keinerlei Vervielfältigungs-
            oder Verwertungsrechte an dem Werk.
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: 'Verbraucherschlichtung',
      body: (
        <p>
          Bei einer mit unserem Kundenservice nicht beigelegten Streitigkeit können Sie kostenlos die
          Verbraucherschlichtungsstelle anrufen: <F k="mediator.name" />, <F k="mediator.address" />, <F k="mediator.website" />.
          Die Einzelheiten sind in unseren <Link to="/legal/cgv#reclamations">Allgemeinen Geschäftsbedingungen</Link> beschrieben.
        </p>
      ),
    },
    {
      id: 'donnees', title: 'Personenbezogene Daten und Cookies',
      body: (
        <p>
          Die Verarbeitung Ihrer Daten ist in unserer <Link to="/legal/confidentialite">Datenschutzerklärung</Link> beschrieben,
          die Verwendung von Cookies in unserer <Link to="/legal/cookies">Cookie-Richtlinie</Link>.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ AGB
const cgv = {
  slug: 'cgv',
  title: 'Allgemeine Geschäftsbedingungen',
  intro: `Diese Bedingungen regeln die Verkäufe von Kunstdrucken und Leinwänden, die über die Website mimiarte.com zwischen ${I.brand} und jeder natürlichen Person, die als Verbraucher handelt, abgeschlossen werden.`,
  sections: [
    {
      id: 'vendeur', title: '1. Der Verkäufer',
      body: (
        <p>
          Die Website wird herausgegeben von <F k="ownerName" />, {I.legalForm}, unter dem Handelsnamen {I.tradeName}, SIRET <F k="siret" />,
          Anschrift: <F k="address" />. Kontakt: <Mail />. Die vollständigen Angaben finden Sie
          im <Link to="/legal/mentions-legales">Impressum</Link>.
        </p>
      ),
    },
    {
      id: 'application', title: '2. Geltungsbereich',
      body: (
        <p>
          Diese Bedingungen gelten für jede auf der Website aufgegebene Bestellung. Durch Ankreuzen des Kästchens
          „Ich akzeptiere die Allgemeinen Geschäftsbedingungen“ vor der Zahlung bestätigt der Kunde, sie gelesen und
          akzeptiert zu haben. Maßgeblich sind die zum Zeitpunkt der Bestellung geltenden Bedingungen; sie können auf
          dieser Seite heruntergeladen oder ausgedruckt werden.
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. Die Werke',
      body: (
        <>
          <p>
            {I.brand} verkauft Reproduktionen originaler digitaler Werke, die zum Zeitpunkt der Bestellung als Einzelstück
            gedruckt werden: „Gerahmter Kunstdruck“ (mattes Künstlerpapier, Holzrahmen, Schutzglas aus Acryl,
            Passepartout je nach Format optional) und „Leinwand“ (auf Keilrahmen gespannt oder gerahmt). Die Werke werden
            von {I.brand} mithilfe digitaler Gestaltungswerkzeuge, darunter künstliche Intelligenz, geschaffen.
          </p>
          <p>
            Die wesentlichen Merkmale (Trägermaterial, Format in Zentimetern, Rahmen, Passepartout) sind auf der Seite
            jedes Werks angegeben und werden im Warenkorb wiederholt. Die auf dem Bildschirm angezeigten Farben können je
            nach Einstellung Ihres Bildschirms leicht vom Druck abweichen; die Raumansichten sind Simulationen.
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. Preise',
      body: (
        <p>
          Die Preise sind in Euro einschließlich aller Steuern angegeben. {I.vatNotice} (keine Umsatzsteuer ausgewiesen,
          Art. 293 B des französischen Steuergesetzbuchs (CGI)). Der Versand in die belieferten Länder ist kostenlos.
          Maßgeblich ist der zum Zeitpunkt der Bestätigung der Bestellung angezeigte Preis; er wird vor der Zahlung in
          der Übersicht neu berechnet und bestätigt.
        </p>
      ),
    },
    {
      id: 'commande', title: '5. Bestellung',
      body: (
        <>
          <p>Der Kunde kann mit oder ohne Kundenkonto bestellen. Die Bestellung läuft wie folgt ab:</p>
          <ol>
            <li>Auswahl des Werks und seiner Optionen, Hinzufügen zum Warenkorb;</li>
            <li>Überprüfung des Warenkorbs und der Übersicht;</li>
            <li>Eingabe oder Bestätigung der Kontaktdaten (E-Mail, Name, Telefonnummer für den Zusteller) und der Lieferadresse;</li>
            <li>Annahme dieser Allgemeinen Geschäftsbedingungen;</li>
            <li>sichere Zahlung, die als endgültige Bestätigung der Bestellung gilt.</li>
          </ol>
          <p>
            Bis zur Zahlung kann der Kunde zurückgehen und seine Angaben korrigieren. Sobald die Zahlung akzeptiert ist,
            wird eine Bestätigungs-E-Mail mit einer Zusammenfassung der Bestellung und einem Link zur Sendungsverfolgung
            versandt. {I.brand} behält sich das Recht vor, eine Bestellung bei einer früheren Streitigkeit oder bei
            Betrugsverdacht abzulehnen.
          </p>
          <p>
            Bei jeder Bestellung mit einem Betrag von 120 € oder mehr wird der Vertrag zehn Jahre lang aufbewahrt, und der
            Kunde kann auf einfache Anfrage darauf zugreifen (Art. L213-1 des französischen Verbrauchergesetzbuchs (Code de
            la consommation)).
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. Zahlung',
      body: (
        <p>
          Die Zahlung ist bei der Bestellung fällig. Sie erfolgt per Kreditkarte (Visa, Mastercard) oder über eine
          elektronische Geldbörse (Apple Pay, Google Pay) über die sichere Plattform Stripe. Die Bankdaten werden direkt
          bei Stripe eingegeben und laufen niemals über {I.brand}. Die Bestellung gilt erst nach Annahme der Zahlung als
          bestätigt.
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. Herstellung und Lieferung',
      body: (
        <>
          <p>
            Jedes Werk wird auf Bestellung von unserer Partnerwerkstatt in der Europäischen Union gedruckt und gerahmt und
            anschließend direkt an den Kunden versandt. Belieferte Länder, Versandkosten und Lieferzeiten je Land: siehe die Seite <Link to="/livraison">Internationaler Versand</Link>.
          </p>
          <p>
            Voraussichtliche Fristen: Herstellung {I.productionDelay}, danach Lieferung {I.deliveryDelay} nach dem Versand.
            In jedem Fall erfolgt die Lieferung spätestens dreißig Tage nach der Bestellung (Art. L216-1 des französischen
            Verbrauchergesetzbuchs (Code de la consommation)). Andernfalls kann der Kunde nach erfolgloser Mahnung vom
            Vertrag zurücktreten und die Erstattung der gezahlten Beträge unter den Voraussetzungen der Art. L216-6 und
            L216-7 verlangen.
          </p>
          <p>
            Die Lieferfrist von {I.deliveryDelay} gilt für die Europäische Union und Monaco. Außerhalb der Europäischen Union gilt die auf der Seite <Link to="/livraison">Internationaler Versand</Link> für das jeweilige Land angegebene Frist, die vor der Zahlung erneut angezeigt wird. Etwaige Zölle, Einfuhrsteuern und Verzollungsgebühren des Bestimmungslandes trägt der Empfänger; sie sind weder im Preis noch in den Versandkosten enthalten.
          </p>
          <p>
            Der Kunde wird per E-Mail über den Versand informiert und erhält eine Sendungsnummer; der Bearbeitungsstand kann
            außerdem auf der Seite zur Sendungsverfolgung der Bestellung eingesehen werden. Die angegebene Telefonnummer
            dient ausschließlich dem Transportunternehmen.
          </p>
          <p>
            Die Gefahr des Verlusts oder der Beschädigung geht auf den Kunden über, sobald er das Paket physisch in Besitz
            nimmt (Art. L216-4). Wir empfehlen, den Zustand des Pakets in Anwesenheit des Zustellers zu prüfen und im Falle
            einer Beschädigung gegenüber dem Transportunternehmen genaue Vorbehalte anzumelden und uns anschließend innerhalb
            von 48 Stunden mit Fotos zu schreiben: Das Werk wird dann neu gedruckt oder erstattet.
          </p>
          <p>
            Rücksendungen aus dem Ausland: Unabhängig vom Lieferland gilt dasselbe Verfahren (Fotos innerhalb von 48 Stunden, danach Neudruck oder Erstattung). Bei einem beschädigten Paket oder einem nicht vertragsgemäßen Werk erfolgen Neudruck oder Erstattung ohne jegliche Kosten für den Kunden, unabhängig vom Land (Art. L217-11 des französischen Verbrauchergesetzbuchs (Code de la consommation)); wenn wir die Rücksendung des Werks verlangen, stellen wir das Versandetikett zur Verfügung.
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. Widerrufsrecht',
      body: (
        <p>
          Gemäß Art. L221-28 Nr. 3 des französischen Verbrauchergesetzbuchs (Code de la consommation) kann das
          Widerrufsrecht nicht ausgeübt werden bei der Lieferung von Waren, die nach den Spezifikationen des Verbrauchers
          angefertigt oder eindeutig personalisiert sind. Da jedes Werk als Einzelstück auf Bestellung nach dem vom Kunden
          gewählten Trägermaterial, Format und Finish hergestellt wird, besteht kein Widerrufsrecht. Dieser Ausschluss
          berührt nicht die nachstehend beschriebenen gesetzlichen Gewährleistungsrechte.
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. Gesetzliche Gewährleistung',
      body: (
        <>
          <p>
            Für alle Produkte gelten die gesetzliche Konformitätsgewährleistung (Art. L217-3 ff. des französischen
            Verbrauchergesetzbuchs (Code de la consommation)) und die Gewährleistung für versteckte Mängel (Art. 1641 bis
            1649 des französischen Zivilgesetzbuchs (Code civil)).
          </p>
          <div className="legal__box">
            <p>
              Der Verbraucher verfügt über eine Frist von zwei Jahren ab Lieferung der Ware, um bei Auftreten einer
              Vertragswidrigkeit die gesetzliche Konformitätsgewährleistung geltend zu machen. Während dieser Frist muss der
              Verbraucher lediglich das Bestehen der Vertragswidrigkeit nachweisen, nicht jedoch den Zeitpunkt ihres
              Auftretens.
            </p>
            <p>
              Die gesetzliche Konformitätsgewährleistung verpflichtet den Unternehmer gegebenenfalls, alle Aktualisierungen
              bereitzustellen, die zur Erhaltung der Vertragsmäßigkeit der Ware erforderlich sind.
            </p>
            <p>
              Die gesetzliche Konformitätsgewährleistung gibt dem Verbraucher Anspruch auf Reparatur oder Ersatz der Ware
              innerhalb von dreißig Tagen nach seinem Verlangen, unentgeltlich und ohne erhebliche Unannehmlichkeiten für
              ihn. Wird die Ware im Rahmen der gesetzlichen Konformitätsgewährleistung repariert, verlängert sich die
              ursprüngliche Gewährleistung für den Verbraucher um sechs Monate.
            </p>
            <p>
              Der Verbraucher kann eine Minderung des Kaufpreises verlangen und die Ware behalten oder den Vertrag beenden
              und gegen Rückgabe der Ware die vollständige Erstattung verlangen, wenn: der Unternehmer die Reparatur oder
              den Ersatz der Ware verweigert; die Reparatur oder der Ersatz der Ware nach Ablauf einer Frist von dreißig
              Tagen erfolgt; die Reparatur oder der Ersatz der Ware für den Verbraucher eine erhebliche Unannehmlichkeit
              verursacht, insbesondere wenn er die Kosten für die Rücknahme oder Abholung der vertragswidrigen Ware
              endgültig trägt oder wenn er die Kosten für die Installation der reparierten Ware oder der Ersatzware trägt;
              die Vertragswidrigkeit der Ware trotz eines erfolglosen Versuchs des Verkäufers, den vertragsgemäßen Zustand
              herzustellen, fortbesteht.
            </p>
            <p>
              Der Verbraucher hat ferner Anspruch auf eine Minderung des Kaufpreises oder auf Vertragsauflösung, wenn die
              Vertragswidrigkeit so schwerwiegend ist, dass sie eine sofortige Preisminderung oder Vertragsauflösung
              rechtfertigt. Der Verbraucher muss in diesem Fall nicht zuvor die Reparatur oder den Ersatz der Ware
              verlangen. Der Verbraucher hat keinen Anspruch auf Auflösung des Kaufvertrags, wenn die Vertragswidrigkeit
              geringfügig ist.
            </p>
            <p>
              Jeder Zeitraum, in dem die Ware zum Zweck der Reparatur oder des Ersatzes nicht genutzt werden kann, hemmt
              die noch verbleibende Gewährleistungsfrist bis zur Übergabe der instand gesetzten Ware.
            </p>
            <p>
              Die vorstehend genannten Rechte ergeben sich aus der Anwendung der Art. L217-1 bis L217-32 des französischen
              Verbrauchergesetzbuchs (Code de la consommation). Ein Verkäufer, der die Geltendmachung der gesetzlichen
              Konformitätsgewährleistung böswillig behindert, kann mit einer zivilrechtlichen Geldbuße von bis zu
              300.000 Euro belegt werden, die auf bis zu 10 % des durchschnittlichen Jahresumsatzes erhöht werden kann
              (Art. L241-5 des französischen Verbrauchergesetzbuchs (Code de la consommation)).
            </p>
            <p>
              Der Verbraucher genießt außerdem die gesetzliche Gewährleistung für versteckte Mängel nach Art. 1641 bis 1649
              des französischen Zivilgesetzbuchs (Code civil) während eines Zeitraums von zwei Jahren ab Entdeckung des
              Mangels. Diese Gewährleistung gibt Anspruch auf eine Preisminderung, wenn die Ware behalten wird, oder auf
              vollständige Erstattung gegen Rückgabe der Ware.
            </p>
          </div>
          <p>Um eine Gewährleistung geltend zu machen, schreiben Sie uns an <Mail /> unter Angabe der Bestellnummer und mit beigefügten Fotos.</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. Geistiges Eigentum',
      body: (
        <p>
          Der Kauf eines Drucks verschafft das Eigentum an dem Gegenstand, nicht jedoch Rechte an dem Werk. Jede
          Vervielfältigung, Digitalisierung oder gewerbliche Verwertung des Werks ist ohne schriftliche Genehmigung
          von {I.brand} untersagt.
        </p>
      ),
    },
    {
      id: 'avis', title: '11. Kundenbewertungen',
      body: (
        <p>
          Nach der Lieferung kann der Kunde eine Bewertung zu den gekauften Werken veröffentlichen. Nur Kunden, die bestellt
          haben, können eine Bewertung abgeben; die Einzelheiten der Prüfung und Veröffentlichung werden auf der
          Seite <Link to="/avis">Kundenbewertungen</Link> erläutert.
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. Personenbezogene Daten',
      body: (
        <p>
          Die für die Bestellung erforderlichen Daten werden gemäß unserer <Link to="/legal/confidentialite">Datenschutzerklärung</Link> verarbeitet.
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. Kundenservice, Beschwerden und Schlichtung',
      body: (
        <>
          <p>Für alle Fragen oder Beschwerden: <Mail />{I.phone ? <>, {I.phone}</> : null}, <F k="address" />.</p>
          <p>
            Bleibt eine schriftliche Beschwerde ohne zufriedenstellende Antwort, kann der Kunde innerhalb eines Jahres
            kostenlos die Verbraucherschlichtungsstelle anrufen: <F k="mediator.name" />, <F k="mediator.address" />,{' '}
            <F k="mediator.website" /> (Art. L611-1 ff. des französischen Verbrauchergesetzbuchs (Code de la consommation)).
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. Anwendbares Recht',
      body: (
        <p>
          Diese Bedingungen unterliegen französischem Recht. Im Streitfall und mangels einer gütlichen Einigung sind die
          nach den allgemeinen Rechtsvorschriften bestimmten Gerichte zuständig; der Verbraucher kann das Gericht des Ortes
          anrufen, an dem er zum Zeitpunkt des Vertragsschlusses oder des Eintritts des schädigenden Ereignisses wohnte.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Datenschutzerklärung
const TREATMENTS = [
  ['Verwaltung des Kundenkontos', 'Vertragserfüllung (Nutzungsbedingungen des Kontos)', 'Bestehen des Kontos, danach 3 Jahre nach der letzten Aktivität'],
  ['Bestellungen, Zahlung, Lieferung, Kundendienst', 'Vertragserfüllung', 'Dauer der Geschäftsbeziehung, danach 5 Jahre (Verjährung); Rechnungen und Buchungsbelege: 10 Jahre'],
  ['E-Mails zu Neuheiten und Angeboten', 'Einwilligung (Kästchen bei der Registrierung) oder, bei Kunden, berechtigtes Interesse für ähnliche Werke (Art. L34-5 des französischen Gesetzbuchs über Post und elektronische Kommunikation (CPCE))', '3 Jahre nach dem letzten Kontakt oder bis zur Abmeldung'],
  ['Austausch mit dem Kundenservice', 'Berechtigtes Interesse (Beantwortung Ihrer Anfragen)', '3 Jahre nach dem letzten Austausch'],
  ['Kundenbewertungen', 'Bei Abgabe der Bewertung erteilte Einwilligung', 'Dauer der Veröffentlichung, höchstens 5 Jahre'],
  ['Eigene, anonyme Reichweitenmessung', 'Berechtigtes Interesse (Besucherstatistiken, ohne Cookie)', 'Aggregierte Messwerte werden höchstens 25 Monate gespeichert; die IP-Adresse wird niemals gespeichert'],
  ['Google-Analytics-Statistiken', 'Einwilligung (Cookie-Banner)', 'Cookies: höchstens 13 Monate; Daten: höchstens 14 Monate'],
  ['Werbung über Meta (Pixel)', 'Einwilligung (Cookie-Banner, Feld „Werbung“)', 'Cookies: höchstens 13 Monate'],
  ['Sicherheit der Website und Betrugsprävention', 'Berechtigtes Interesse', 'Erforderliche Dauer, höchstens 3 Jahre für eine Sperrmaßnahme'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: 'Datenschutzerklärung',
  intro: `Diese Erklärung legt dar, welche Daten ${I.brand} erhebt, zu welchem Zweck, wie lange sie gespeichert werden und wie Sie Ihre Rechte ausüben können, gemäß der Datenschutz-Grundverordnung (DSGVO) und dem französischen Datenschutzgesetz (Loi Informatique et Libertés).`,
  sections: [
    {
      id: 'responsable', title: 'Verantwortlicher',
      body: <p><F k="ownerName" />, Betreiber von {I.brand}, <F k="address" />. Kontakt für alle Fragen zu Ihren Daten: <Mail />.</p>,
    },
    {
      id: 'donnees', title: 'Erhobene Daten',
      body: (
        <ul>
          <li><strong>Identität und Kontakt</strong>: Name, Vorname, E-Mail-Adresse, Telefonnummer (ausschließlich für die Lieferung verwendet).</li>
          <li><strong>Liefer- und Rechnungsadressen</strong>.</li>
          <li><strong>Bestellungen</strong>: Werke, Optionen, Beträge, Herstellungs- und Lieferstatus.</li>
          <li><strong>Zahlung</strong>: wird von Stripe abgewickelt; {I.brand} erhält nur die Zahlungsbestätigung, niemals die Kartennummer.</li>
          <li><strong>Konto</strong>: Anmeldedaten (verschlüsseltes Passwort) oder Anmeldung über Google, E-Mail-Einstellungen.</li>
          <li><strong>Bewertungen</strong> und an den Kundenservice gerichtete Nachrichten.</li>
          <li><strong>Nutzung der Website</strong>: aufgerufene Seiten, Herkunft und Land der Besuche, in anonymer Form; und, nur mit Ihrer Einwilligung, Google Analytics.</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: 'Zwecke, Rechtsgrundlagen und Speicherdauer',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Zweck</th><th scope="col">Rechtsgrundlage</th><th scope="col">Speicherdauer</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: 'Empfänger',
      body: (
        <>
          <p>Ihre Daten werden niemals verkauft. Sie werden ausschließlich an die erforderlichen Dienstleister übermittelt:</p>
          <ul>
            <li><strong>Stripe</strong> (Zahlung);</li>
            <li><strong>unsere Fertigungswerkstatt</strong> in der Europäischen Union und deren <strong>Transportunternehmen</strong>: Name, Lieferadresse und Telefonnummer;</li>
            <li><strong>den Hosting-Anbieter</strong> der Website (<F k="host.name" />) und unseren E-Mail-Dienstleister;</li>
            <li><strong>Google</strong>, wenn Sie sich mit Ihrem Google-Konto anmelden oder Google Analytics akzeptieren.</li>
            <li><strong>Microsoft</strong>, wenn Sie Microsoft Clarity akzeptieren (Navigation auf den Seiten; Ihre personenbezogenen Daten werden maskiert).</li>
            <li><strong>Meta</strong> (Facebook, Instagram), wenn Sie Werbung akzeptieren: aufgerufene Seiten, angesehene Werke, Warenkorb-Hinzufügungen und Käufe (Kennung des Werks, Betrag, Bestellnummer), ohne Namen, E-Mail-Adresse, Telefonnummer oder Anschrift.</li>
            <li><strong>Telegram</strong>, interner Nachrichtendienst des Teams: Dort erhalten wir die Benachrichtigungen zu Bestellungen, Bewertungen und Konten (Name, E-Mail, Land, Inhalt der Bestellung), um Ihnen zu antworten und Ihre Bestellungen schnell zu bearbeiten.</li>
            <li><strong>IGN (Géoplateforme)</strong> und <strong>Geoapify</strong>: Wenn Sie eine Adresse eingeben, übermittelt unser Server den eingegebenen Text und das gewählte Land, um Ihnen Adressen vorzuschlagen (IGN für Frankreich, Geoapify für andere Länder). Sonst wird nichts übermittelt, weder Ihr Name noch Ihre E-Mail-Adresse.</li>
          </ul>
          <p>
            Einige Dienstleister (Stripe, Google) können Daten außerhalb der Europäischen Union verarbeiten, insbesondere in
            den Vereinigten Staaten. Diese Übermittlungen erfolgen auf Grundlage des EU-US-Datenschutzrahmens (Data Privacy
            Framework) oder der Standardvertragsklauseln der Europäischen Kommission.
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: 'E-Mails zu Neuheiten und Angeboten',
      body: (
        <p>
          Jede Angebots-E-Mail enthält einen Link zur Abmeldung mit einem Klick. Sie können diese Wahl außerdem jederzeit in
          Ihrem Kundenbereich („Einstellungen“) ändern oder uns schreiben. Die E-Mails zu Ihren Bestellungen (Bestätigung,
          Versand, Sendungsverfolgung) werden weiterhin versandt, da sie für die Vertragserfüllung erforderlich sind.
        </p>
      ),
    },
    {
      id: 'droits', title: 'Ihre Rechte',
      body: (
        <>
          <p>
            Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Widerspruch und
            Datenübertragbarkeit sowie das Recht, Ihre Einwilligung jederzeit zu widerrufen und Verfügungen über den Umgang
            mit Ihren Daten nach Ihrem Tod festzulegen. Schreiben Sie uns an <Mail />; wir antworten innerhalb eines Monats.
            Bei begründeten Zweifeln kann ein Identitätsnachweis verlangt werden.
          </p>
          <p>
            Wenn Sie der Ansicht sind, dass Ihre Rechte nicht gewahrt werden, können Sie eine Beschwerde bei der CNIL
            (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>) einreichen. Sie können sich
            außerdem kostenlos in die Sperrliste gegen Telefonwerbung Bloctel eintragen.
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: 'Sicherheit',
      body: (
        <p>
          Die Kommunikation mit der Website ist verschlüsselt (HTTPS), Passwörter werden verschlüsselt gespeichert, und der
          Zugriff auf die Daten ist auf die Personen beschränkt, die ihn benötigen. Die Zahlung wird vollständig von Stripe
          abgewickelt.
        </p>
      ),
    },
    {
      id: 'mineurs', title: 'Minderjährige',
      body: <p>Die Website richtet sich an volljährige Personen. Minderjährige müssen vor jeder Bestellung oder Kontoerstellung die Zustimmung ihrer Eltern einholen.</p>,
    },
    {
      id: 'cookies', title: 'Cookies',
      body: <p>Die Verwendung von Cookies und des Browserspeichers ist in unserer <Link to="/legal/cookies">Cookie-Richtlinie</Link> beschrieben.</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Cookie-Richtlinie
const STORAGE = [
  ['Warenkorb', 'Speichert die Werke in Ihrem Warenkorb zwischen zwei Besuchen', 'Lokaler Browserspeicher', 'Bis zur Bestellung oder zum Leeren des Warenkorbs', 'Erforderlich'],
  ['Anmeldesitzung', 'Hält Sie in Ihrem Konto angemeldet', 'Sitzungsspeicher und Cookies des Anmeldedienstes', 'Ende der Sitzung oder bei der Anmeldung gewählte Dauer', 'Erforderlich'],
  ['Sicherheit der Formulare', 'Schützt die Anmeldeformulare vor betrügerischen Übermittlungen', 'Cookie', 'Ende der Sitzung', 'Erforderlich'],
  ['Cookie-Auswahl', 'Speichert Ihre Wahl zu Google Analytics', 'Lokaler Browserspeicher', '6 Monate', 'Erforderlich'],
  ['Anzeigeeinstellungen', 'Ton der Ausstellungen, Lieblingswerke', 'Lokaler Browserspeicher', 'Bis zu ihrer Löschung', 'Erforderlich'],
  ['Eigene Reichweitenmessung', 'Zählt Besuche, aufgerufene Seiten, Herkunft und Land in anonymer Form', 'Kein Cookie', 'Aggregierte Messwerte: 25 Monate', 'Von der Einwilligung befreit'],
  ['Google Analytics (_ga, _ga_…)', 'Detaillierte Besucherstatistiken', 'Cookies', 'Höchstens 13 Monate', 'Mit Ihrer Einwilligung'],
  ['Microsoft Clarity (_clck, _clsk…)', 'Navigation auf den Seiten (Klicks, Scrollen), um die Website zu verbessern', 'Cookies', 'Höchstens 13 Monate', 'Mit Ihrer Einwilligung'],
  ['Meta Pixel (_fbp, _fbc)', 'Messung der Wirksamkeit unserer Werbung auf Facebook und Instagram', 'Cookies', 'Höchstens 13 Monate', 'Mit Ihrer Einwilligung'],
];

const cookies = {
  slug: 'cookies',
  title: 'Cookie-Richtlinie',
  intro: 'Ein Cookie ist eine kleine Datei, die eine Website in Ihrem Browser ablegt. Wir verwenden so wenige wie möglich: Alles, was für den Betrieb der Website nicht unbedingt erforderlich ist, wird nur mit Ihrer Einwilligung aktiviert.',
  sections: [
    {
      id: 'liste', title: 'Verwendete Cookies und Speicher',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Name</th><th scope="col">Zweck</th><th scope="col">Art</th><th scope="col">Dauer</th><th scope="col">Einwilligung</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: 'Reichweitenmessung ohne Cookie',
      body: (
        <p>
          Um die Besucherzahlen der Website zu ermitteln, verwenden wir ein eigenes Werkzeug, das keine Cookies ablegt und
          Ihre IP-Adresse niemals speichert: Es wird lediglich das Land abgeleitet, danach wird die Adresse verworfen. Eine
          anonyme Kennung, die täglich erneuert wird, ermöglicht das Zählen der Besuche, ohne dass Sie von einem Tag zum
          nächsten verfolgt werden können. Gemäß den Empfehlungen der CNIL erfordert diese Messung keine Einwilligung.
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          Wenn Sie zustimmen, legt Google Analytics Cookies ab, um detailliertere Statistiken zu erstellen (aufgerufene
          Seiten, Herkunft der Besuche). Die IP-Adresse wird anonymisiert. Ohne Ihre Einwilligung wird Google Analytics
          niemals geladen. Ihre Wahl wird sechs Monate gespeichert; danach werden Sie erneut gefragt.
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          Wenn Sie zustimmen, zeichnet Microsoft Clarity anonym auf, wie Sie sich auf den Seiten bewegen (Klicks, Scrollen), damit wir die Website einfacher gestalten können. Eingabefelder und persönliche Seiten (Konto, Bestellung, Sendungsverfolgung) werden maskiert: Nichts, was Sie dort eingeben oder sehen, wird aufgezeichnet. Ohne Ihre Einwilligung wird Clarity nie geladen.
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel (Werbung)',
      body: (
        <p>
          Wenn Sie „Werbung (Meta)“ aktivieren, wird das Pixel von Meta (Facebook, Instagram) geladen, um die Wirksamkeit unserer Werbung zu messen und Ihnen Werke von MimiArte zeigen zu können. Es setzt die Cookies _fbp und _fbc, die höchstens 13 Monate gespeichert werden. Wir übermitteln ihm weder Ihren Namen noch Ihre E-Mail-Adresse, Telefonnummer oder Anschrift: nur aufgerufene Seiten, angesehene Werke, Warenkorb-Hinzufügungen und Käufe (Kennung des Werks, Betrag, Bestellnummer). Ohne Ihre Einwilligung wird das Pixel nie geladen; Sie können Ihre Einwilligung jederzeit über „Cookies verwalten“ widerrufen.
        </p>
      ),
    },
    {
      id: 'tiers', title: 'Dienste Dritter',
      body: (
        <p>
          Die Anmeldung mit Google und die Zahlungsseite von Stripe werden von diesen Unternehmen auf ihren eigenen Websites
          bereitgestellt: Dort gelten ihre eigenen Cookie-Richtlinien.
        </p>
      ),
    },
    {
      id: 'choix', title: 'Ihre Wahl ändern',
      body: (
        <>
          <p>Sie können Google Analytics jederzeit akzeptieren oder ablehnen:</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>Cookies verwalten</button></p>
          <p>
            Sie können die Cookies und den Speicher der Website auch in den Einstellungen Ihres Browsers löschen; Ihr
            Warenkorb und Ihre Anmeldung werden dann gelöscht.
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
