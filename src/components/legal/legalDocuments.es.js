import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// Las cuatro páginas legales (traducción al español). Cada página: título, entradilla, secciones (anclas del índice).
// La información de la empresa procede de lib/content/legal/legalInfo.js (<F k="…" />).

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// Glosa en español de la mención de IVA (que se conserva en francés).
const VAT_ES = 'IVA no aplicable, art. 293 B del Código General de Impuestos francés';

// ------------------------------------------------------------------------------------------------ Aviso legal
const mentions = {
  slug: 'mentions-legales',
  title: 'Aviso legal',
  intro: 'Información sobre el editor y el proveedor de alojamiento del sitio mimiarte.com, de conformidad con el artículo 6 de la Ley francesa n.º 2004-575, de 21 de junio de 2004, para la confianza en la economía digital.',
  sections: [
    {
      id: 'editeur', title: 'Editor del sitio',
      body: (
        <dl className="legal__card">
          <div><dt>Nombre comercial</dt><dd>{I.tradeName}</dd></div>
          <div><dt>Nombre del sitio</dt><dd>{I.siteName}</dd></div>
          <div><dt>Titular de la explotación</dt><dd><F k="ownerName" />, {I.legalForm}</dd></div>
          <div><dt>SIRET</dt><dd><F k="siret" /></dd></div>
          <div><dt>Inscripción registral</dt><dd>Inscrito en el Registro Nacional de Empresas francés (RNE) con el número SIREN 924 291 800, desde el 20/11/2023</dd></div>
          <div><dt>Dirección</dt><dd><F k="address" /></dd></div>
          <div><dt>Correo electrónico</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>Teléfono</dt><dd>{I.phone}</dd></div>}
          <div><dt>IVA</dt><dd>{I.vatNotice} ({VAT_ES})</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: 'Director de la publicación',
      body: <p><F k="publicationDirector" />.</p>,
    },
    {
      id: 'hebergeur', title: 'Proveedor de alojamiento',
      body: (
        <dl className="legal__card">
          <div><dt>Sociedad</dt><dd><F k="host.name" /></dd></div>
          <div><dt>Dirección</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>Teléfono</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: 'Propiedad intelectual',
      body: (
        <>
          <p>
            Las obras presentadas en el sitio, sus títulos, los textos, el logotipo {I.brand}, la identidad gráfica y
            la totalidad de los contenidos son propiedad del editor. Las obras son creadas por {I.brand} con ayuda de
            herramientas de creación digital, entre ellas la inteligencia artificial, y posteriormente seleccionadas,
            retocadas y preparadas para su impresión.
          </p>
          <p>
            Queda prohibida toda reproducción, representación, adaptación o difusión, total o parcial, sin autorización
            previa y por escrito (artículos L122-4 y L335-2 del Código de la Propiedad Intelectual francés). La compra de
            una impresión no transfiere ningún derecho de reproducción ni de explotación de la obra.
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: 'Mediación de consumo',
      body: (
        <p>
          En caso de litigio no resuelto con nuestro servicio de atención al cliente, puede recurrir gratuitamente al
          mediador de consumo: <F k="mediator.name" />, <F k="mediator.address" />, <F k="mediator.website" />.
          Las condiciones se detallan en nuestras <Link to="/legal/cgv#reclamations">condiciones generales de venta</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: 'Datos personales y cookies',
      body: (
        <p>
          El tratamiento de sus datos se describe en nuestra <Link to="/legal/confidentialite">política de
          privacidad</Link>, y el uso de cookies en nuestra <Link to="/legal/cookies">política de cookies</Link>.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Condiciones generales de venta
const cgv = {
  slug: 'cgv',
  title: 'Condiciones generales de venta',
  intro: `Las presentes condiciones rigen las ventas de impresiones artísticas y lienzos celebradas en el sitio mimiarte.com entre ${I.brand} y toda persona física que actúe como consumidor.`,
  sections: [
    {
      id: 'vendeur', title: '1. El vendedor',
      body: (
        <p>
          El sitio es editado por <F k="ownerName" />, {I.legalForm}, con el nombre comercial {I.tradeName}, SIRET <F k="siret" />,
          con domicilio en <F k="address" />. Contacto: <Mail />. La información completa figura en
          el <Link to="/legal/mentions-legales">aviso legal</Link>.
        </p>
      ),
    },
    {
      id: 'application', title: '2. Ámbito de aplicación',
      body: (
        <p>
          Las presentes condiciones se aplican a todo pedido realizado en el sitio. Al marcar la casilla
          «Acepto las condiciones generales de venta» antes del pago, el cliente reconoce haberlas leído y
          aceptado. Las condiciones aplicables son las vigentes en la fecha del pedido; pueden descargarse o
          imprimirse desde esta página.
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. Las obras',
      body: (
        <>
          <p>
            {I.brand} vende reproducciones de obras digitales originales, impresas por unidad en el momento del
            pedido: «Impresión artística enmarcada» (papel de bellas artes mate, marco de madera, metacrilato de protección,
            paspartú opcional según el formato) y «Lienzo» (tensado sobre bastidor o enmarcado). Las obras son creadas
            por {I.brand} con ayuda de herramientas de creación digital, entre ellas la inteligencia artificial.
          </p>
          <p>
            Las características esenciales (soporte, formato en centímetros, marco, paspartú) se indican en la ficha
            de cada obra y se recuerdan en la cesta. Los colores mostrados en pantalla pueden diferir ligeramente de la
            impresión en función de la configuración de su pantalla; las ambientaciones son simulaciones.
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. Precio',
      body: (
        <p>
          Los precios se indican en euros, con todos los impuestos incluidos. {I.vatNotice} ({VAT_ES}). El envío es
          gratuito a los países atendidos. El precio aplicable es el mostrado en el momento de la validación del pedido;
          se recalcula y se confirma en el resumen antes del pago.
        </p>
      ),
    },
    {
      id: 'commande', title: '5. Pedido',
      body: (
        <>
          <p>El cliente puede realizar el pedido con o sin cuenta. El pedido se desarrolla del siguiente modo:</p>
          <ol>
            <li>elección de la obra y de sus opciones, y adición a la cesta;</li>
            <li>verificación de la cesta y del resumen;</li>
            <li>introducción o confirmación de los datos de contacto (correo electrónico, nombre, teléfono para el repartidor) y de la dirección de entrega;</li>
            <li>aceptación de las presentes condiciones generales de venta;</li>
            <li>pago seguro, que constituye la validación definitiva del pedido.</li>
          </ol>
          <p>
            Hasta el pago, el cliente puede volver atrás y corregir sus datos. En cuanto se acepta el pago, se envía un
            correo electrónico de confirmación que resume el pedido y contiene un enlace de seguimiento. {I.brand} se
            reserva el derecho de rechazar un pedido en caso de litigio anterior o de sospecha de fraude.
          </p>
          <p>
            Para todo pedido por un importe igual o superior a 120 €, el contrato se conserva durante diez años y el
            cliente puede acceder a él previa simple solicitud (artículo L213-1 del Código de Consumo francés).
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. Pago',
      body: (
        <p>
          El pago es exigible en el momento del pedido. Se efectúa con tarjeta bancaria (Visa, Mastercard) o mediante
          monedero electrónico (Apple Pay, Google Pay) a través de la plataforma segura Stripe. Los datos bancarios se
          introducen directamente en Stripe y nunca transitan por {I.brand}. El pedido solo se confirma tras la
          aceptación del pago.
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. Fabricación y entrega',
      body: (
        <>
          <p>
            Cada obra es impresa y enmarcada bajo pedido por nuestro taller asociado, situado en la Unión Europea, y
            enviada directamente al cliente. Países atendidos, gastos y plazos de envío por país: consulte la página <Link to="/livraison">Envío internacional</Link>.
          </p>
          <p>
            Plazos orientativos: fabricación {I.productionDelay}, y posteriormente entrega {I.deliveryDelay} tras el
            envío. En cualquier caso, la entrega se produce a más tardar treinta días después del pedido (artículo L216-1
            del Código de Consumo francés). En su defecto, el cliente puede, tras un requerimiento que no haya surtido
            efecto, resolver el contrato y obtener el reembolso de las cantidades abonadas en las condiciones de los
            artículos L216-6 y L216-7.
          </p>
          <p>
            El plazo de entrega de {I.deliveryDelay} se aplica a la Unión Europea y a Mónaco. Fuera de la Unión Europea, el plazo es el indicado para el país en la página <Link to="/livraison">Envío internacional</Link> y se recuerda antes del pago. Los posibles derechos de aduana, impuestos de importación y gastos de despacho del país de destino corren a cargo del destinatario: no están incluidos ni en el precio ni en los gastos de envío.
          </p>
          <p>
            El cliente es informado por correo electrónico del envío y recibe un número de seguimiento; el estado del
            pedido también puede consultarse en la página de seguimiento del pedido. El número de teléfono facilitado
            sirve únicamente al transportista.
          </p>
          <p>
            El riesgo de pérdida o deterioro se transmite al cliente cuando este toma posesión física del paquete
            (artículo L216-4). Recomendamos comprobar el estado del paquete en presencia del repartidor y, en caso de
            daños, formular reservas precisas ante el transportista y escribirnos a continuación en un plazo de 48 horas
            adjuntando fotografías: la obra será reimpresa o reembolsada.
          </p>
          <p>
            Devoluciones desde el extranjero: se aplica el mismo procedimiento sea cual sea el país de entrega (fotos en un plazo de 48 horas y, después, reimpresión o reembolso). En caso de paquete dañado o de obra no conforme, la reimpresión o el reembolso se realiza sin ningún gasto para el cliente, sea cual sea el país (artículo L217-11 del Código de Consumo francés); si solicitamos la devolución de la obra, facilitamos la etiqueta.
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. Derecho de desistimiento',
      body: (
        <p>
          De conformidad con el artículo L221-28, 3.º del Código de Consumo francés, el derecho de desistimiento no puede
          ejercerse respecto del suministro de bienes confeccionados conforme a las especificaciones del consumidor o
          claramente personalizados. Dado que cada obra se fabrica por unidad, bajo pedido, según el soporte, el formato
          y el acabado elegidos por el cliente, el derecho de desistimiento no es aplicable. Esta exclusión no afecta a
          las garantías legales descritas a continuación.
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. Garantías legales',
      body: (
        <>
          <p>
            Todos los productos se benefician de la garantía legal de conformidad (artículos L217-3 y siguientes del
            Código de Consumo francés) y de la garantía por vicios ocultos (artículos 1641 a 1649 del Código Civil
            francés).
          </p>
          <div className="legal__box">
            <p>
              El consumidor dispone de un plazo de dos años a contar desde la entrega del bien para obtener la aplicación
              de la garantía legal de conformidad en caso de aparición de una falta de conformidad. Durante dicho plazo,
              el consumidor solo está obligado a acreditar la existencia de la falta de conformidad y no la fecha de su
              aparición.
            </p>
            <p>
              La garantía legal de conformidad conlleva la obligación para el profesional, en su caso, de proporcionar
              todas las actualizaciones necesarias para mantener la conformidad del bien.
            </p>
            <p>
              La garantía legal de conformidad da derecho al consumidor a la reparación o la sustitución del bien en un
              plazo de treinta días a partir de su solicitud, sin coste alguno y sin mayores inconvenientes para él. Si el
              bien se repara en el marco de la garantía legal de conformidad, el consumidor se beneficia de una ampliación
              de seis meses de la garantía inicial.
            </p>
            <p>
              El consumidor puede obtener una reducción del precio de compra conservando el bien o poner fin al contrato
              obteniendo el reembolso íntegro a cambio de la devolución del bien, si: el profesional se niega a reparar o
              a sustituir el bien; la reparación o la sustitución del bien se produce tras un plazo de treinta días; la
              reparación o la sustitución del bien ocasiona un inconveniente mayor para el consumidor, en particular
              cuando este soporta definitivamente los gastos de recogida o retirada del bien no conforme, o si soporta los
              gastos de instalación del bien reparado o sustituido; la falta de conformidad del bien persiste a pesar del
              intento infructuoso del vendedor de ponerlo en conformidad.
            </p>
            <p>
              El consumidor también tiene derecho a una reducción del precio del bien o a la resolución del contrato
              cuando la falta de conformidad es tan grave que justifica que la reducción del precio o la resolución del
              contrato sea inmediata. En tal caso, el consumidor no está obligado a solicitar previamente la reparación o
              la sustitución del bien. El consumidor no tiene derecho a la resolución de la venta si la falta de
              conformidad es de escasa importancia.
            </p>
            <p>
              Todo periodo de inmovilización del bien con vistas a su reparación o sustitución suspende la garantía que
              quedaba por transcurrir hasta la entrega del bien reacondicionado.
            </p>
            <p>
              Los derechos mencionados anteriormente resultan de la aplicación de los artículos L217-1 a L217-32 del
              Código de Consumo francés. El vendedor que obstaculice de mala fe la aplicación de la garantía legal de
              conformidad se expone a una multa civil de un importe máximo de 300 000 euros, que puede elevarse hasta el
              10 % del volumen de negocios medio anual (artículo L241-5 del Código de Consumo francés).
            </p>
            <p>
              El consumidor se beneficia asimismo de la garantía legal por vicios ocultos en aplicación de los artículos
              1641 a 1649 del Código Civil francés, durante un periodo de dos años a contar desde el descubrimiento del
              defecto. Esta garantía da derecho a una reducción del precio si se conserva el bien o a un reembolso íntegro
              a cambio de la devolución del bien.
            </p>
          </div>
          <p>Para hacer valer una garantía, escríbanos a <Mail /> indicando el número de pedido y adjuntando fotografías.</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. Propiedad intelectual',
      body: (
        <p>
          La compra de una impresión confiere la propiedad del objeto, no derechos sobre la obra. Queda prohibida toda
          reproducción, digitalización o explotación comercial de la obra sin autorización escrita de {I.brand}.
        </p>
      ),
    },
    {
      id: 'avis', title: '11. Opiniones de clientes',
      body: (
        <p>
          Tras la entrega, el cliente puede publicar una opinión sobre las obras adquiridas. Solo los clientes que hayan
          realizado un pedido pueden dejar una opinión; las modalidades de control y de publicación se explican en la
          página <Link to="/avis">Opiniones de clientes</Link>.
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. Datos personales',
      body: (
        <p>
          Los datos necesarios para el pedido se tratan de conformidad con nuestra <Link to="/legal/confidentialite">política
          de privacidad</Link>.
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. Atención al cliente, reclamaciones y mediación',
      body: (
        <>
          <p>Para cualquier pregunta o reclamación: <Mail />{I.phone ? <>, {I.phone}</> : null}, <F k="address" />.</p>
          <p>
            Tras una reclamación escrita que no haya obtenido una respuesta satisfactoria, el cliente puede acudir
            gratuitamente al mediador de consumo en el plazo de un año: <F k="mediator.name" />, <F k="mediator.address" />,{' '}
            <F k="mediator.website" /> (artículos L611-1 y siguientes del Código de Consumo francés).
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. Legislación aplicable',
      body: (
        <p>
          Las presentes condiciones se rigen por el Derecho francés. En caso de litigio, y a falta de solución amistosa,
          los tribunales competentes son los designados por las normas de Derecho común; el consumidor puede acudir al
          órgano jurisdiccional del lugar en el que residía en el momento de la celebración del contrato o de la
          producción del hecho dañoso.
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Política de privacidad
const TREATMENTS = [
  ['Gestión de la cuenta de cliente', 'Ejecución del contrato (condiciones de uso de la cuenta)', 'Duración de la cuenta y, posteriormente, 3 años desde la última actividad'],
  ['Pedidos, pago, entrega, servicio posventa', 'Ejecución del contrato', 'Duración de la relación y, posteriormente, 5 años (prescripción); facturas y justificantes contables: 10 años'],
  ['Correos electrónicos de novedades y ofertas', 'Consentimiento (casilla al registrarse) o, para los clientes, interés legítimo sobre obras similares (artículo L34-5 del Código francés de Correos y Comunicaciones Electrónicas, CPCE)', '3 años desde el último contacto, o hasta la baja'],
  ['Comunicaciones con el servicio de atención al cliente', 'Interés legítimo (responder a sus solicitudes)', '3 años desde la última comunicación'],
  ['Opiniones de clientes', 'Consentimiento otorgado al publicar la opinión', 'Duración de la publicación, como máximo 5 años'],
  ['Medición de audiencia propia, anónima', 'Interés legítimo (estadísticas de visitas, sin cookies)', 'Mediciones agregadas conservadas 25 meses como máximo; la dirección IP nunca se registra'],
  ['Estadísticas de Google Analytics', 'Consentimiento (banner de cookies)', 'Cookies: 13 meses como máximo; datos: 14 meses como máximo'],
  ['Publicidad de Meta (píxel)', 'Consentimiento (banner de cookies, casilla «Publicidad»)', 'Cookies: 13 meses como máximo'],
  ['Seguridad del sitio y prevención del fraude', 'Interés legítimo', 'El tiempo necesario, como máximo 3 años para una medida de bloqueo'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: 'Política de privacidad',
  intro: `Esta política explica qué datos recoge ${I.brand}, con qué fin, durante cuánto tiempo se conservan y cómo ejercer sus derechos, de conformidad con el Reglamento General de Protección de Datos (RGPD) y la Ley francesa de Informática y Libertades.`,
  sections: [
    {
      id: 'responsable', title: 'Responsable del tratamiento',
      body: <p><F k="ownerName" />, titular de la explotación de {I.brand}, <F k="address" />. Contacto para cualquier pregunta sobre sus datos: <Mail />.</p>,
    },
    {
      id: 'donnees', title: 'Datos recogidos',
      body: (
        <ul>
          <li><strong>Identidad y contacto</strong>: apellidos, nombre, dirección de correo electrónico, teléfono (utilizado únicamente para la entrega).</li>
          <li><strong>Direcciones</strong> de entrega y de facturación.</li>
          <li><strong>Pedidos</strong>: obras, opciones, importes, estado de fabricación y de entrega.</li>
          <li><strong>Pago</strong>: tratado por Stripe; {I.brand} solo recibe la confirmación del pago, nunca el número de la tarjeta.</li>
          <li><strong>Cuenta</strong>: credenciales de acceso (contraseña cifrada) o inicio de sesión mediante Google, preferencias de correo electrónico.</li>
          <li><strong>Opiniones</strong> y mensajes dirigidos al servicio de atención al cliente.</li>
          <li><strong>Navegación</strong>: páginas vistas, procedencia y país de las visitas, de forma anónima; y, únicamente con su consentimiento, Google Analytics.</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: 'Finalidades, bases jurídicas y plazos de conservación',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Finalidad</th><th scope="col">Base jurídica</th><th scope="col">Conservación</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: 'Destinatarios',
      body: (
        <>
          <p>Sus datos nunca se venden. Se comunican únicamente a los proveedores necesarios:</p>
          <ul>
            <li><strong>Stripe</strong> (pago);</li>
            <li><strong>nuestro taller de fabricación</strong>, situado en la Unión Europea, y sus <strong>transportistas</strong>: nombre, dirección de entrega y teléfono;</li>
            <li><strong>el proveedor de alojamiento</strong> del sitio (<F k="host.name" />) y nuestro proveedor de servicios de correo electrónico;</li>
            <li><strong>Google</strong>, si inicia sesión con su cuenta de Google o acepta Google Analytics.</li>
            <li><strong>Microsoft</strong>, si acepta Microsoft Clarity (recorrido por las páginas; sus datos personales se ocultan).</li>
            <li><strong>Meta</strong> (Facebook, Instagram), si acepta la publicidad: páginas vistas, obras consultadas, añadidos al carrito y compras (identificador de la obra, importe, número de pedido), sin nombre, e-mail, teléfono ni dirección.</li>
            <li><strong>Telegram</strong>, mensajería interna del equipo: en ella recibimos las alertas de pedidos, opiniones y cuentas (nombre, correo electrónico, país, contenido del pedido) para responderle y tramitar sus pedidos con rapidez.</li>
            <li><strong>IGN (Géoplateforme)</strong> y <strong>Geoapify</strong>: cuando introduce una dirección, nuestro servidor les transmite el texto escrito y el país elegido para sugerirle direcciones (IGN para Francia, Geoapify para los demás países). No se envía nada más: ni su nombre ni su correo electrónico.</li>
          </ul>
          <p>
            Algunos proveedores (Stripe, Google) pueden tratar datos fuera de la Unión Europea, en particular en Estados
            Unidos. Estas transferencias se rigen por el Marco de Privacidad de Datos UE-EE. UU. o por las cláusulas
            contractuales tipo de la Comisión Europea.
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: 'Correos electrónicos de novedades y ofertas',
      body: (
        <p>
          Cada correo electrónico de ofertas contiene un enlace para darse de baja con un solo clic. También puede
          modificar esta elección en cualquier momento en su área de cliente («Preferencias») o escribiéndonos. Los
          correos electrónicos relacionados con sus pedidos (confirmación, envío, seguimiento) se siguen enviando, ya que
          son necesarios para el contrato.
        </p>
      ),
    },
    {
      id: 'droits', title: 'Sus derechos',
      body: (
        <>
          <p>
            Usted dispone de los derechos de acceso, rectificación, supresión, limitación, oposición y portabilidad de sus
            datos, así como del derecho a retirar su consentimiento en cualquier momento y a establecer directrices sobre
            el destino de sus datos tras su fallecimiento. Escríbanos a <Mail />; respondemos en el plazo de un mes. Podrá
            solicitarse una prueba de identidad en caso de duda razonable.
          </p>
          <p>
            Si considera que sus derechos no se respetan, puede presentar una reclamación ante la CNIL
            (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>). También puede
            inscribirse gratuitamente en la lista de oposición a la prospección telefónica Bloctel.
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: 'Seguridad',
      body: (
        <p>
          Las comunicaciones con el sitio están cifradas (HTTPS), las contraseñas se almacenan de forma cifrada y el
          acceso a los datos se limita exclusivamente a las personas que lo necesitan. El pago es tratado íntegramente
          por Stripe.
        </p>
      ),
    },
    {
      id: 'mineurs', title: 'Menores',
      body: <p>El sitio está dirigido a personas mayores de edad. Los menores deben obtener el consentimiento de sus padres antes de realizar cualquier pedido o crear una cuenta.</p>,
    },
    {
      id: 'cookies', title: 'Cookies',
      body: <p>El uso de cookies y del almacenamiento del navegador se detalla en nuestra <Link to="/legal/cookies">política de cookies</Link>.</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Política de cookies
const STORAGE = [
  ['Cesta', 'Conserva las obras de su cesta entre dos visitas', 'Almacenamiento local del navegador', 'Hasta el pedido o el vaciado de la cesta', 'Necesario'],
  ['Sesión de inicio de sesión', 'Mantiene abierta la sesión de su cuenta', 'Almacenamiento de sesión y cookies del servicio de inicio de sesión', 'Fin de la sesión, o duración elegida al iniciar sesión', 'Necesario'],
  ['Seguridad de los formularios', 'Protege los formularios de inicio de sesión contra envíos fraudulentos', 'Cookie', 'Fin de la sesión', 'Necesario'],
  ['Elección de cookies', 'Recuerda su elección sobre Google Analytics', 'Almacenamiento local del navegador', '6 meses', 'Necesario'],
  ['Preferencias de visualización', 'Sonido de las exposiciones, obras favoritas', 'Almacenamiento local del navegador', 'Hasta su eliminación', 'Necesario'],
  ['Medición de audiencia propia', 'Cuenta las visitas, páginas vistas, procedencia y país, de forma anónima', 'Ninguna cookie', 'Mediciones agregadas: 25 meses', 'Exenta de consentimiento'],
  ['Google Analytics (_ga, _ga_…)', 'Estadísticas detalladas de visitas', 'Cookies', '13 meses como máximo', 'Con su consentimiento'],
  ['Microsoft Clarity (_clck, _clsk…)', 'Recorrido por las páginas (clics, desplazamiento), para mejorar el sitio', 'Cookies', '13 meses como máximo', 'Con su consentimiento'],
  ['Meta Pixel (_fbp, _fbc)', 'Medición de la eficacia de nuestros anuncios en Facebook e Instagram', 'Cookies', '13 meses como máximo', 'Con su consentimiento'],
];

const cookies = {
  slug: 'cookies',
  title: 'Política de cookies',
  intro: 'Una cookie es un pequeño archivo que un sitio web deposita en su navegador. Utilizamos el menor número posible: todo lo que no es indispensable para el funcionamiento del sitio solo se activa con su consentimiento.',
  sections: [
    {
      id: 'liste', title: 'Cookies y almacenamiento utilizados',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">Nombre</th><th scope="col">Función</th><th scope="col">Tipo</th><th scope="col">Duración</th><th scope="col">Consentimiento</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: 'Medición de audiencia sin cookies',
      body: (
        <p>
          Para conocer las visitas al sitio, utilizamos una herramienta propia que no deposita ninguna cookie y nunca
          registra su dirección IP: solo se deduce el país y, a continuación, la dirección se olvida. Un identificador
          anónimo, renovado cada día, permite contar las visitas sin poder seguirle de un día a otro. De conformidad con
          las recomendaciones de la CNIL, esta medición no requiere su consentimiento.
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          Si usted lo acepta, Google Analytics deposita cookies para elaborar estadísticas más detalladas (páginas
          consultadas, procedencia de las visitas). La dirección IP se anonimiza. Sin su consentimiento, Google Analytics
          nunca se carga. Su elección se conserva durante seis meses y, transcurrido ese plazo, se le vuelve a solicitar.
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          Si lo acepta, Microsoft Clarity registra de forma anónima su recorrido por las páginas (clics, desplazamiento) para ayudarnos a que el sitio sea más sencillo. Los campos de texto y las páginas personales (cuenta, pedido, seguimiento) se ocultan: no se registra nada de lo que escribe o ve en ellas. Sin su consentimiento, Clarity nunca se carga.
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel (publicidad)',
      body: (
        <p>
          Si activa «Publicidad (Meta)», se carga el píxel de Meta (Facebook, Instagram) para medir la eficacia de nuestros anuncios y poder mostrarle obras de MimiArte. Deposita las cookies _fbp y _fbc, conservadas 13 meses como máximo. Nunca le transmitimos su nombre, su e-mail, su teléfono ni su dirección: solo las páginas vistas, las obras consultadas, los añadidos al carrito y las compras (identificador de la obra, importe, número de pedido). Sin su consentimiento, el píxel nunca se carga; puede retirar su consentimiento en cualquier momento mediante «Gestionar las cookies».
        </p>
      ),
    },
    {
      id: 'tiers', title: 'Servicios de terceros',
      body: (
        <p>
          El inicio de sesión con Google y la página de pago de Stripe son proporcionados por dichas empresas, en sus
          propios sitios: en ellos aplican sus propias políticas de cookies.
        </p>
      ),
    },
    {
      id: 'choix', title: 'Modificar su elección',
      body: (
        <>
          <p>Puede aceptar o rechazar Google Analytics en cualquier momento:</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>Gestionar las cookies</button></p>
          <p>
            También puede eliminar las cookies y el almacenamiento del sitio en la configuración de su navegador; en ese
            caso, se borrarán su cesta y su sesión.
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
