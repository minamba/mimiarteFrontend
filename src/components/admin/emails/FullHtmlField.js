import { useRef } from 'react';
import { FULL_HTML_MAX, FULL_HTML_PLACEHOLDER, insertAt } from './emailRules';

/**
 * LE MODE « HTML COMPLET » — repris de School IA (Diffusion.js, MessageParent.js, LegendeVariables.js).
 * Demande du propriétaire : « c'est un agent (IA) qui va créer les mails et les templates : il faut qu'il puisse les
 * écrire en HTML. Quand je clique sur HTML, il y a un nouveau champ de saisie qui accepte le HTML. »
 *
 * La case au-dessus du champ ; cochée, le champ « HTML du courriel » (police à chasse fixe, grand) remplace le message
 * texte. LE TEXTE ET LE HTML SONT GARDÉS TOUS LES DEUX (écart voulu avec School IA, où un seul champ changeait de
 * nature) : décocher retrouve le texte, recocher retrouve le HTML. La case dit lequel part.
 *
 * Sous le champ : ce que le serveur fait du HTML, et les variables en pastilles (cliquer en insère une au curseur) —
 * la liste qu'un agent qui écrit le courriel doit connaître.
 *
 * <mode> : « diffusion » (le lien de désinscription dépend de la case « Offre »), « automatique » (de la nature du
 * courriel), « messagerie » (jamais : un message personnel n'est pas une offre).
 */
const FullHtmlField = ({
  id, checked, onToggle, html, onHtmlChange, variables = [], mode = 'diffusion', commercial = false, disabled = false, problem = null,
}) => {
  const ref = useRef(null);

  const insert = (text) => {
    const el = ref.current;
    const value = html ?? '';
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = insertAt(value, start, end, text);
    onHtmlChange(next.value);
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(next.caret, next.caret); } });
  };

  const unsubscribeAllowed = mode !== 'messagerie' && commercial;
  const length = (html ?? '').length;

  return (
    <>
      <div className="fullhtml">
        <label className="fullhtml__check">
          <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} />
          <span>HTML complet</span>
        </label>
        <span className="field__hint">
          Pour un courriel déjà mis en page&nbsp;: collez son HTML entier (du <code>&lt;!DOCTYPE html&gt;</code> au{' '}
          <code>&lt;/html&gt;</code>), il part tel quel, sans le gabarit du site. Les variables marchent aussi dedans.
        </span>
      </div>

      {checked && (
        <div className="field">
          <label className="field__label" htmlFor={id}>HTML du courriel</label>
          <textarea
            id={id}
            ref={ref}
            className="fullhtml__code"
            rows={20}
            spellCheck={false}
            autoComplete="off"
            disabled={disabled}
            value={html ?? ''}
            onChange={(e) => onHtmlChange(e.target.value)}
            placeholder={FULL_HTML_PLACEHOLDER}
          />
          <span className="field__hint">
            Le HTML part tel quel, une fois nettoyé&nbsp;: «&nbsp;Voir l’aperçu&nbsp;» le montre comme le client le recevra.
            Le serveur retire ce qui pourrait s’exécuter (balises <strong>script</strong>, cadres, SVG, attributs
            <strong> on…</strong>, adresses <strong>javascript:</strong> — seules <strong>https</strong>, <strong>http</strong>,
            <strong> mailto</strong>, <strong>tel</strong>, <strong>sms</strong>, <strong>cid</strong> et, pour une image,
            <strong> data:image</strong> restent) et les commentaires, sauf ceux d’Outlook. Pas de titre, pas de signature
            ni de gabarit ajoutés&nbsp;: la maquette porte les siens. La version texte du courriel est écrite depuis le HTML.
            {' '}Images&nbsp;: par leur adresse <strong>https://…</strong>&nbsp;; les logos du site par
            <strong> cid:mimiarte-logo</strong> (clair, pour un fond sombre) ou <strong>cid:mimiarte-logo-sombre</strong>.
            {' '}Une variable dans un attribut donne la valeur seule&nbsp;: <code>{'<a href="{{lien_desinscription}}">'}</code>.
            {mode === 'messagerie' && <> Si la maquette ne dit pas «&nbsp;Vous recevez ce message…&nbsp;», la mention de la boîte est ajoutée en bas.</>}
            {mode !== 'messagerie' && (unsubscribeAllowed
              ? <> Courriel commercial&nbsp;: <strong>{'{{lien_desinscription}}'}</strong> est OBLIGATOIRE dans la maquette (il devient le lien de désinscription de chaque client)&nbsp;; sans lui, rien ne part.</>
              : <> Information de service&nbsp;: pas de <strong>{'{{lien_desinscription}}'}</strong>&nbsp;; la mention «&nbsp;Vous recevez ce message…&nbsp;» est ajoutée en bas si la maquette ne la porte pas.</>)}
            {' '}<span className={length > FULL_HTML_MAX ? 'fullhtml__count is-over' : 'fullhtml__count'}>
              {length.toLocaleString('fr-FR')} / {FULL_HTML_MAX.toLocaleString('fr-FR')} caractères
            </span>
          </span>
          {problem && <p className="alert alert--warn" role="alert">{problem}</p>}
        </div>
      )}

      {checked && variables.length > 0 && (
        <div className="fullhtml__vars">
          {/* School IA, LegendeVariables : il n'y a rien à remplir, l'écran doit le dire. */}
          <span className="fullhtml__vars-title">
            <strong>Remplies automatiquement à l’envoi</strong>, pour chaque destinataire — rien à saisir. Laissez-les telles
            quelles dans l’objet ou le HTML ; cliquez pour en insérer une :
          </span>
          <ul className="fullhtml__vars-list">
            {variables.map((v) => {
              const off = v.key === 'lien_desinscription' && !unsubscribeAllowed;
              return (
                <li key={v.key}>
                  <button type="button" className="fullhtml__pill" disabled={disabled || off}
                    onClick={() => insert(`{{${v.key}}}`)} aria-label={`Insérer {{${v.key}}} : ${v.label}`}>
                    {`{{${v.key}}}`}
                  </button>
                  <span className="fullhtml__vars-label">{v.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
};

export default FullHtmlField;
