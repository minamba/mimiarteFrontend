import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// Le quattro pagine legali (versione italiana). Ogni pagina: titolo, introduzione, sezioni (ancore del sommario).
// Le informazioni dell'impresa provengono da lib/content/legal/legalInfo.js (<F k="…" />).

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// ------------------------------------------------------------------------------------------------ Note legali
const mentions = {
  slug: 'mentions-legales',
  title: 'Note legali',
  intro: 'Informazioni sull’editore e sul fornitore di hosting del sito mimiarte.com, ai sensi dell’articolo 6 della legge francese n. 2004-575 del 21 giugno 2004 per la fiducia nell’economia digitale.',
  sections: [
    {
      id: 'editeur', title: 'Editore del sito',
      body: (
        <dl className="legal__card">
          <div><dt>Nome commerciale</dt><dd>{I.tradeName}</dd></div>
          <div><dt>Nome del sito</dt><dd>{I.siteName}</dd></div>
          <div><dt>Titolare</dt><dd><F k="ownerName" />, {I.legalForm}</dd></div>
          <div><dt>SIRET</dt><dd><F k="siret" /></dd></div>
          <div><dt>Iscrizione</dt><dd>Iscritto al Registro nazionale delle imprese francese (RNE) con il numero SIREN 924 291 800, dal 20/11/2023</dd></div>
          <div><dt>Indirizzo</dt><dd><F k="address" /></dd></div>
          <div><dt>E-mail</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>Telefono</dt><dd>{I.phone}</dd></div>}
          <div><dt>IVA</dt><dd>{I.vatNotice} (IVA non applicabile, art. 293 B del Codice generale delle imposte francese)</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: 'Direttore della pubblicazione',
      body: <p><F k="publicationDirector" />.</p>,
    },
    {
      id: 'hebergeur', title: 'Fornitore di hosting',
      body: (
        <dl className="legal__card">
          <div><dt>Società</dt><dd><F k="host.name" /></dd></div>
          <div><dt>Indirizzo</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>Telefono</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: 'Proprietà intellettuale',
      body: (
        <>
          <p>
            Le opere presentate sul sito, i loro titoli, i testi, il logo {I.brand}, l’identità grafica e
            l’insieme dei contenuti sono di proprietà dell’editore. Le opere sono create da {I.brand} con l’ausilio
            di strumenti di creazione digitale, tra cui l’intelligenza artificiale, quindi selezionate, rielaborate e
            preparate per la stampa.
          </p>
          <p>
            Qualsiasi riproduzione, rappresentazione, adattamento o diffusione, totale o parziale, senza previa
            autorizzazione scritta è vietata (articoli L122-4 e L335-2 del Codice della proprietà intellettuale francese).
            L’acquisto di una stampa non trasferisce alcun diritto di riproduzione o di sfruttamento dell’opera.
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: 'Mediazione dei consumatori',
      body: (
        <p>
          In caso di controversia non risolta con il nostro servizio clienti, potete ricorrere gratuitamente al mediatore
          dei consumatori: <F k="mediator.name" />, <F k="mediator.address" />, <F k="mediator.website" />.
          Le modalità sono illustrate nelle nostre <Link to="/legal/cgv#reclamations">condizioni generali di vendita</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: 'Dati personali e cookie',
      body: (
        <p>
          Il trattamento dei vostri dati è descritto nella nostra <Link to="/legal/confidentialite">informativa sulla
          privacy</Link>, e l’uso dei cookie nella nostra <Link to="/legal/cookies">cookie policy</Link>.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Condizioni generali di vendita
const cgv = {
  slug: 'cgv',
  title: 'Condizioni generali di vendita',
  intro: `Le presenti condizioni disciplinano le vendite di stampe d’arte e di tele concluse sul sito mimiarte.com tra ${I.brand} e qualsiasi persona fisica che agisca in qualità di consumatore.`,
  sections: [
    {
      id: 'vendeur', title: '1. Il venditore',
      body: (
        <p>
          Il sito è edito da <F k="ownerName" />, {I.legalForm}, con il nome commerciale {I.tradeName}, SIRET <F k="siret" />,
          con sede in <F k="address" />. Contatto: <Mail />. Le informazioni complete figurano
          nelle <Link to="/legal/mentions-legales">note legali</Link>.
        </p>
      ),
    },
    {
      id: 'application', title: '2. Ambito di applicazione',
      body: (
        <p>
          Le presenti condizioni si applicano a ogni ordine effettuato sul sito. Spuntando la casella
          «Accetto le condizioni generali di vendita» prima del pagamento, il cliente dichiara di averle lette e
          accettate. Le condizioni applicabili sono quelle in vigore alla data dell’ordine; possono essere
          scaricate o stampate da questa pagina.
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. Le opere',
      body: (
        <>
          <p>
            {I.brand} vende riproduzioni di opere digitali originali, stampate singolarmente al momento
            dell’ordine: «Stampa d’arte incorniciata» (carta per belle arti opaca, cornice in legno, plexiglas di protezione,
            passe-partout opzionale a seconda del formato) e «Tela» (montata su telaio o incorniciata). Le opere sono
            create da {I.brand} con l’ausilio di strumenti di creazione digitale, tra cui l’intelligenza artificiale.
          </p>
          <p>
            Le caratteristiche essenziali (supporto, formato in centimetri, cornice, passe-partout) sono indicate nella
            scheda di ciascuna opera e richiamate nel carrello. I colori visualizzati sullo schermo possono differire
            leggermente dalla stampa a seconda delle impostazioni del vostro schermo; le ambientazioni sono simulazioni.
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. Prezzi',
      body: (
        <p>
          I prezzi sono indicati in euro, comprensivi di tutte le imposte. {I.vatNotice} (IVA non applicabile, art. 293 B
          del Codice generale delle imposte francese). La consegna è gratuita verso i paesi serviti. Il prezzo applicabile
          è quello visualizzato al momento della convalida dell’ordine; viene ricalcolato e confermato nel riepilogo prima
          del pagamento.
        </p>
      ),
    },
    {
      id: 'commande', title: '5. Ordine',
      body: (
        <>
          <p>Il cliente può ordinare con o senza account. L’ordine si svolge come segue:</p>
          <ol>
            <li>scelta dell’opera e delle relative opzioni, aggiunta al carrello;</li>
            <li>verifica del carrello e del riepilogo;</li>
            <li>inserimento o conferma dei dati di contatto (e-mail, nome, telefono per il corriere) e dell’indirizzo di consegna;</li>
            <li>accettazione delle presenti condizioni generali di vendita;</li>
            <li>pagamento sicuro, che costituisce convalida definitiva dell’ordine.</li>
          </ol>
          <p>
            Fino al pagamento, il cliente può tornare indietro e correggere le proprie informazioni. Un’e-mail di conferma
            che riepiloga l’ordine e contiene un link di tracciamento viene inviata non appena il pagamento è accettato.
            {' '}{I.brand} si riserva il diritto di rifiutare un ordine in caso di controversia precedente o di sospetto di frode.
          </p>
          <p>
            Per ogni ordine di importo pari o superiore a 120 €, il contratto è conservato per dieci anni e il
            cliente può accedervi su semplice richiesta (articolo L213-1 del Codice del consumo francese).
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. Pagamento',
      body: (
        <p>
          Il pagamento è dovuto al momento dell’ordine. Si effettua con carta bancaria (Visa, Mastercard) o tramite
          portafoglio elettronico (Apple Pay, Google Pay) attraverso la piattaforma sicura Stripe. I dati bancari sono
          inseriti direttamente presso Stripe e non transitano mai da {I.brand}. L’ordine è confermato solo dopo
          l’accettazione del pagamento.
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. Produzione e consegna',
      body: (
        <>
          <p>
            Ogni opera è stampata e incorniciata su ordinazione dal nostro laboratorio partner situato nell’Unione
            europea, quindi spedita direttamente al cliente. Paesi serviti, costi e tempi di spedizione per paese: vedere la pagina <Link to="/livraison">Consegna internazionale</Link>.
          </p>
          <p>
            Tempi indicativi: produzione {I.productionDelay}, quindi consegna {I.deliveryDelay} dopo la spedizione. In
            ogni caso, la consegna avviene al più tardi trenta giorni dopo l’ordine (articolo L216-1 del Codice del consumo
            francese). In mancanza, il cliente può, dopo una diffida rimasta senza effetto, risolvere il contratto e
            ottenere il rimborso delle somme versate alle condizioni degli articoli L216-6 e L216-7.
          </p>
          <p>
            Il termine di consegna di {I.deliveryDelay} vale per l’Unione europea e il Principato di Monaco. Fuori dall’Unione europea, il termine è quello indicato per il paese nella pagina <Link to="/livraison">Spedizione internazionale</Link> e ricordato prima del pagamento. Eventuali dazi doganali, imposte di importazione e spese di sdoganamento del paese di destinazione sono a carico del destinatario: non sono compresi né nel prezzo né nelle spese di spedizione.
          </p>
          <p>
            Il cliente è informato via e-mail della spedizione e riceve un numero di tracciamento; lo stato di avanzamento è
            consultabile anche nella pagina di tracciamento dell’ordine. Il numero di telefono fornito serve unicamente al
            corriere.
          </p>
          <p>
            Il rischio di perdita o di danneggiamento è trasferito al cliente nel momento in cui entra fisicamente in possesso
            del pacco (articolo L216-4). Raccomandiamo di verificare lo stato del pacco in presenza del corriere e, in caso di
            danno, di formulare riserve precise presso il vettore, quindi di scriverci entro 48 ore allegando delle foto:
            l’opera sarà ristampata o rimborsata.
          </p>
          <p>
            Resi dall’estero: si applica la stessa procedura qualunque sia il paese di consegna (foto entro 48 ore, poi ristampa o rimborso). In caso di pacco danneggiato o di opera non conforme, la ristampa o il rimborso avviene senza alcuna spesa per il cliente, qualunque sia il paese (articolo L217-11 del Codice del consumo francese); se chiediamo la restituzione dell’opera, forniamo l’etichetta.
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. Diritto di recesso',
      body: (
        <p>
          Ai sensi dell’articolo L221-28, 3° del Codice del consumo francese, il diritto di recesso non può essere esercitato
          per la fornitura di beni confezionati su misura secondo le specifiche del consumatore o chiaramente personalizzati.
          Poiché ogni opera è realizzata singolarmente, su ordinazione, secondo il supporto, il formato e la finitura scelti
          dal cliente, il diritto di recesso non si applica. Tale esclusione non pregiudica le garanzie legali
          descritte di seguito.
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. Garanzie legali',
      body: (
        <>
          <p>
            Tutti i prodotti beneficiano della garanzia legale di conformità (articoli L217-3 e seguenti del Codice del
            consumo francese) e della garanzia per vizi occulti (articoli da 1641 a 1649 del Codice civile francese).
          </p>
          <div className="legal__box">
            <p>
              Il consumatore dispone di un termine di due anni a decorrere dalla consegna del bene per ottenere
              l’attuazione della garanzia legale di conformità in caso di manifestazione di un difetto di conformità.
              Durante tale termine, il consumatore è tenuto a dimostrare soltanto l’esistenza del difetto di conformità e
              non la data in cui esso si è manifestato.
            </p>
            <p>
              La garanzia legale di conformità comporta per il professionista l’obbligo, se del caso, di fornire tutti gli
              aggiornamenti necessari al mantenimento della conformità del bene.
            </p>
            <p>
              La garanzia legale di conformità dà al consumatore diritto alla riparazione o alla sostituzione del bene entro
              trenta giorni dalla sua richiesta, senza spese e senza notevoli inconvenienti per lui. Se il bene è riparato
              nell’ambito della garanzia legale di conformità, il consumatore beneficia di un’estensione di sei mesi della
              garanzia iniziale.
            </p>
            <p>
              Il consumatore può ottenere una riduzione del prezzo d’acquisto conservando il bene oppure porre fine al
              contratto ottenendo il rimborso integrale dietro restituzione del bene, se: il professionista rifiuta di
              riparare o di sostituire il bene; la riparazione o la sostituzione del bene avviene oltre un termine di trenta
              giorni; la riparazione o la sostituzione del bene causa un notevole inconveniente al consumatore, in
              particolare quando questi sostiene definitivamente le spese di ritiro o di rimozione del bene non conforme,
              oppure sostiene le spese di installazione del bene riparato o sostitutivo; il difetto di conformità del bene
              persiste nonostante il tentativo di ripristino della conformità da parte del venditore rimasto infruttuoso.
            </p>
            <p>
              Il consumatore ha altresì diritto a una riduzione del prezzo del bene o alla risoluzione del contratto quando
              il difetto di conformità è così grave da giustificare che la riduzione del prezzo o la risoluzione del
              contratto siano immediate. Il consumatore non è allora tenuto a chiedere preventivamente la riparazione o la
              sostituzione del bene. Il consumatore non ha diritto alla risoluzione della vendita se il difetto di
              conformità è di lieve entità.
            </p>
            <p>
              Qualsiasi periodo di immobilizzazione del bene ai fini della sua riparazione o sostituzione sospende la
              garanzia che restava da decorrere fino alla consegna del bene ripristinato.
            </p>
            <p>
              I diritti sopra menzionati derivano dall’applicazione degli articoli da L217-1 a L217-32 del Codice del
              consumo francese. Il venditore che ostacola in malafede l’attuazione della garanzia legale di conformità è
              passibile di una sanzione civile di importo massimo di 300 000 euro, che può essere elevata fino al 10 %
              del fatturato medio annuo (articolo L241-5 del Codice del consumo francese).
            </p>
            <p>
              Il consumatore beneficia inoltre della garanzia legale per vizi occulti in applicazione degli articoli da 1641
              a 1649 del Codice civile francese, per una durata di due anni a decorrere dalla scoperta del difetto. Tale
              garanzia dà diritto a una riduzione del prezzo se il bene è conservato o a un rimborso integrale dietro
              restituzione del bene.
            </p>
          </div>
          <p>Per far valere una garanzia, scriveteci a <Mail /> indicando il numero d’ordine e allegando delle foto.</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. Proprietà intellettuale',
      body: (
        <p>
          L’acquisto di una stampa conferisce la proprietà dell’oggetto, non diritti sull’opera. Qualsiasi riproduzione,
          digitalizzazione o sfruttamento commerciale dell’opera è vietato senza autorizzazione scritta di {I.brand}.
        </p>
      ),
    },
    {
      id: 'avis', title: '11. Recensioni dei clienti',
      body: (
        <p>
          Dopo la consegna, il cliente può pubblicare una recensione sulle opere acquistate. Solo i clienti che hanno
          effettuato un ordine possono lasciare una recensione; le modalità di controllo e di pubblicazione sono spiegate
          nella pagina <Link to="/avis">Recensioni dei clienti</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. Dati personali',
      body: (
        <p>
          I dati necessari all’ordine sono trattati in conformità alla nostra <Link to="/legal/confidentialite">informativa
          sulla privacy</Link>.
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. Servizio clienti, reclami e mediazione',
      body: (
        <>
          <p>Per qualsiasi domanda o reclamo: <Mail />{I.phone ? <>, {I.phone}</> : null}, <F k="address" />.</p>
          <p>
            Dopo un reclamo scritto rimasto senza risposta soddisfacente, il cliente può rivolgersi gratuitamente al
            mediatore dei consumatori entro un anno: <F k="mediator.name" />, <F k="mediator.address" />,{' '}
            <F k="mediator.website" /> (articoli L611-1 e seguenti del Codice del consumo francese).
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. Legge applicabile',
      body: (
        <p>
          Le presenti condizioni sono soggette al diritto francese. In caso di controversia, e in mancanza di una soluzione
          amichevole, i tribunali competenti sono quelli designati dalle norme di diritto comune; il consumatore può adire
          il giudice del luogo in cui risiedeva al momento della conclusione del contratto o del verificarsi del fatto
          dannoso.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Informativa sulla privacy
const TREATMENTS = [
  ['Gestione dell’account cliente', 'Esecuzione del contratto (condizioni di utilizzo dell’account)', 'Durata dell’account, poi 3 anni dopo l’ultima attività'],
  ['Ordini, pagamento, consegna, assistenza post-vendita', 'Esecuzione del contratto', 'Durata del rapporto, poi 5 anni (prescrizione); fatture e documenti contabili: 10 anni'],
  ['E-mail su novità e offerte', 'Consenso (casella al momento dell’iscrizione) o, per i clienti, legittimo interesse per opere simili (articolo L34-5 del Codice francese delle poste e delle comunicazioni elettroniche, CPCE)', '3 anni dopo l’ultimo contatto, o fino alla disiscrizione'],
  ['Comunicazioni con il servizio clienti', 'Legittimo interesse (rispondere alle vostre richieste)', '3 anni dopo l’ultimo scambio'],
  ['Recensioni dei clienti', 'Consenso prestato al momento della pubblicazione della recensione', 'Durata della pubblicazione, al massimo 5 anni'],
  ['Misurazione interna dell’audience, anonima', 'Legittimo interesse (statistiche di frequentazione, senza cookie)', 'Dati aggregati conservati al massimo 25 mesi; l’indirizzo IP non viene mai registrato'],
  ['Statistiche Google Analytics', 'Consenso (banner dei cookie)', 'Cookie: al massimo 13 mesi; dati: al massimo 14 mesi'],
  ['Pubblicità Meta (pixel)', 'Consenso (banner dei cookie, casella «Pubblicità»)', 'Cookie: al massimo 13 mesi'],
  ['Sicurezza del sito e prevenzione delle frodi', 'Legittimo interesse', 'Durata necessaria, al massimo 3 anni per una misura di blocco'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: 'Informativa sulla privacy',
  intro: `La presente informativa spiega quali dati ${I.brand} raccoglie, perché, per quanto tempo sono conservati e come esercitare i vostri diritti, in conformità al Regolamento generale sulla protezione dei dati (RGPD) e alla legge francese «Informatique et Libertés».`,
  sections: [
    {
      id: 'responsable', title: 'Titolare del trattamento',
      body: <p><F k="ownerName" />, titolare di {I.brand}, <F k="address" />. Contatto per qualsiasi domanda sui vostri dati: <Mail />.</p>,
    },
    {
      id: 'donnees', title: 'Dati raccolti',
      body: (
        <ul>
          <li><strong>Identità e contatto</strong>: cognome, nome, indirizzo e-mail, telefono (utilizzato unicamente per la consegna).</li>
          <li><strong>Indirizzi</strong> di consegna e di fatturazione.</li>
          <li><strong>Ordini</strong>: opere, opzioni, importi, stato di produzione e di consegna.</li>
          <li><strong>Pagamento</strong>: gestito da Stripe; {I.brand} riceve solo la conferma del pagamento, mai il numero della carta.</li>
          <li><strong>Account</strong>: credenziali di accesso (password cifrata) o accesso tramite Google, preferenze relative alle e-mail.</li>
          <li><strong>Recensioni</strong> e messaggi inviati al servizio clienti.</li>
          <li><strong>Navigazione</strong>: pagine visitate, provenienza e paese delle visite, in forma anonima; e, solo con il vostro consenso, Google Analytics.</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: 'Finalità, basi giuridiche e periodi di conservazione',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Finalità</th><th scope="col">Base giuridica</th><th scope="col">Conservazione</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: 'Destinatari',
      body: (
        <>
          <p>I vostri dati non vengono mai venduti. Sono trasmessi unicamente ai fornitori necessari:</p>
          <ul>
            <li><strong>Stripe</strong> (pagamento);</li>
            <li><strong>il nostro laboratorio di produzione</strong>, situato nell’Unione europea, e i suoi <strong>vettori</strong>: nome, indirizzo di consegna e telefono;</li>
            <li><strong>il fornitore di hosting</strong> del sito (<F k="host.name" />) e il nostro fornitore di posta elettronica;</li>
            <li><strong>Google</strong>, se accedete con il vostro account Google o accettate Google Analytics.</li>
            <li><strong>Microsoft</strong>, se accettate Microsoft Clarity (percorso sulle pagine; i vostri dati personali sono mascherati).</li>
            <li><strong>Meta</strong> (Facebook, Instagram), se accettate la pubblicità: pagine viste, opere consultate, aggiunte al carrello e acquisti (identificativo dell’opera, importo, numero d’ordine), senza nome, e-mail, telefono o indirizzo.</li>
            <li><strong>Telegram</strong>, messaggistica interna del team: vi riceviamo gli avvisi relativi a ordini, recensioni e account (nome, e-mail, paese, contenuto dell’ordine) per rispondervi ed evadere rapidamente i vostri ordini.</li>
            <li><strong>IGN (Géoplateforme)</strong> e <strong>Geoapify</strong>: quando inserisci un indirizzo, il nostro server trasmette loro il testo digitato e il paese scelto per suggerirti degli indirizzi (IGN per la Francia, Geoapify per gli altri paesi). Non viene inviato nient’altro: né il tuo nome né la tua e-mail.</li>
          </ul>
          <p>
            Alcuni fornitori (Stripe, Google) possono trattare dati al di fuori dell’Unione europea, in particolare negli
            Stati Uniti. Tali trasferimenti sono disciplinati dal quadro per la protezione dei dati UE–USA o dalle clausole
            contrattuali tipo della Commissione europea.
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: 'E-mail su novità e offerte',
      body: (
        <p>
          Ogni e-mail promozionale contiene un link per annullare l’iscrizione con un clic. Potete inoltre modificare questa
          scelta in qualsiasi momento nella vostra area clienti («Preferenze») o scrivendoci. Le e-mail relative ai vostri
          ordini (conferma, spedizione, tracciamento) continuano a essere inviate perché necessarie al contratto.
        </p>
      ),
    },
    {
      id: 'droits', title: 'I vostri diritti',
      body: (
        <>
          <p>
            Disponete di un diritto di accesso, rettifica, cancellazione, limitazione, opposizione e portabilità dei vostri
            dati, nonché del diritto di revocare il consenso in qualsiasi momento e di definire direttive sulla sorte dei
            vostri dati dopo il vostro decesso. Scriveteci a <Mail />; rispondiamo entro un mese. In caso di ragionevole
            dubbio può essere richiesta una prova d’identità.
          </p>
          <p>
            Se ritenete che i vostri diritti non siano rispettati, potete presentare un reclamo alla CNIL
            (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>). Potete inoltre
            iscrivervi gratuitamente alla lista di opposizione al telemarketing Bloctel.
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: 'Sicurezza',
      body: (
        <p>
          Le comunicazioni con il sito sono cifrate (HTTPS), le password sono conservate in forma cifrata e l’accesso
          ai dati è limitato alle sole persone che ne hanno bisogno. Il pagamento è interamente gestito da Stripe.
        </p>
      ),
    },
    {
      id: 'mineurs', title: 'Minori',
      body: <p>Il sito si rivolge a persone maggiorenni. I minori devono ottenere il consenso dei genitori prima di effettuare un ordine o creare un account.</p>,
    },
    {
      id: 'cookies', title: 'Cookie',
      body: <p>L’uso dei cookie e della memoria del browser è descritto in dettaglio nella nostra <Link to="/legal/cookies">cookie policy</Link>.</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Cookie policy
const STORAGE = [
  ['Carrello', 'Conserva le opere nel vostro carrello tra una visita e l’altra', 'Memoria locale del browser', 'Fino all’ordine o allo svuotamento del carrello', 'Necessario'],
  ['Sessione di accesso', 'Vi mantiene collegati al vostro account', 'Memoria di sessione e cookie del servizio di accesso', 'Fine della sessione, o durata scelta al momento dell’accesso', 'Necessario'],
  ['Sicurezza dei moduli', 'Protegge i moduli di accesso dagli invii fraudolenti', 'Cookie', 'Fine della sessione', 'Necessario'],
  ['Scelta dei cookie', 'Memorizza la vostra scelta su Google Analytics', 'Memoria locale del browser', '6 mesi', 'Necessario'],
  ['Preferenze di visualizzazione', 'Audio delle mostre, opere preferite', 'Memoria locale del browser', 'Fino alla loro eliminazione', 'Necessario'],
  ['Misurazione interna dell’audience', 'Conta le visite, le pagine visitate, la provenienza e il paese, in forma anonima', 'Nessun cookie', 'Dati aggregati: 25 mesi', 'Esente da consenso'],
  ['Google Analytics (_ga, _ga_…)', 'Statistiche dettagliate di frequentazione', 'Cookie', 'Al massimo 13 mesi', 'Con il vostro consenso'],
  ['Microsoft Clarity (_clck, _clsk…)', 'Percorso sulle pagine (clic, scorrimento), per migliorare il sito', 'Cookie', 'Al massimo 13 mesi', 'Con il vostro consenso'],
  ['Meta Pixel (_fbp, _fbc)', 'Misura dell’efficacia delle nostre pubblicità su Facebook e Instagram', 'Cookie', 'Al massimo 13 mesi', 'Con il vostro consenso'],
];

const cookies = {
  slug: 'cookies',
  title: 'Cookie policy',
  intro: 'Un cookie è un piccolo file depositato da un sito nel vostro browser. Ne utilizziamo il meno possibile: tutto ciò che non è indispensabile al funzionamento del sito viene attivato solo con il vostro consenso.',
  sections: [
    {
      id: 'liste', title: 'Cookie e memorizzazione utilizzati',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Nome</th><th scope="col">Funzione</th><th scope="col">Tipo</th><th scope="col">Durata</th><th scope="col">Consenso</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: 'Misurazione dell’audience senza cookie',
      body: (
        <p>
          Per conoscere la frequentazione del sito utilizziamo uno strumento interno che non deposita alcun cookie e non
          registra mai il vostro indirizzo IP: se ne deduce solo il paese, dopodiché l’indirizzo viene dimenticato. Un
          identificativo anonimo, rinnovato ogni giorno, consente di contare le visite senza potervi seguire da un giorno
          all’altro. In conformità alle raccomandazioni della CNIL, questa misurazione non richiede il vostro consenso.
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          Se lo accettate, Google Analytics deposita dei cookie per produrre statistiche più dettagliate (pagine
          consultate, provenienza delle visite). L’indirizzo IP è anonimizzato. Senza il vostro consenso, Google Analytics
          non viene mai caricato. La vostra scelta è conservata per sei mesi, dopodiché vi viene richiesta nuovamente.
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          Se lo accettate, Microsoft Clarity registra in forma anonima il vostro percorso sulle pagine (clic, scorrimento) per aiutarci a rendere il sito più semplice. I campi di inserimento e le pagine personali (account, ordine, tracciamento) sono mascherati: nulla di ciò che digitate o vedete viene registrato. Senza il vostro consenso, Clarity non viene mai caricato.
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel (pubblicità)',
      body: (
        <p>
          Se attivate «Pubblicità (Meta)», viene caricato il pixel di Meta (Facebook, Instagram) per misurare l’efficacia delle nostre pubblicità e potervi mostrare opere MimiArte. Deposita i cookie _fbp e _fbc, conservati al massimo 13 mesi. Non gli trasmettiamo mai il vostro nome, l’e-mail, il telefono o l’indirizzo: solo le pagine viste, le opere consultate, le aggiunte al carrello e gli acquisti (identificativo dell’opera, importo, numero d’ordine). Senza il vostro consenso, il pixel non viene mai caricato; potete revocare il consenso in qualsiasi momento tramite «Gestisci i cookie».
        </p>
      ),
    },
    {
      id: 'tiers', title: 'Servizi di terze parti',
      body: (
        <p>
          L’accesso con Google e la pagina di pagamento Stripe sono forniti da tali società, sui loro siti: vi applicano
          le proprie politiche sui cookie.
        </p>
      ),
    },
    {
      id: 'choix', title: 'Modificare la vostra scelta',
      body: (
        <>
          <p>Potete accettare o rifiutare Google Analytics in qualsiasi momento:</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>Gestisci i cookie</button></p>
          <p>
            Potete anche eliminare i cookie e i dati memorizzati dal sito nelle impostazioni del vostro browser; il vostro
            carrello e il vostro accesso verranno in tal caso cancellati.
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
